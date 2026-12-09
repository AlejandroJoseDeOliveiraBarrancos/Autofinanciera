using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Autofinanciera.Service.Domain;
using Autofinanciera.Service.Dtos;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Autofinanciera.Service.Tests;

public class PqrsStatsTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Aggregates_are_scoped_to_the_cedula_and_consistent()
    {
        // A cédula no other test uses, so the shared in-memory DB doesn't leak rows in.
        var cedula = Random.Shared.NextInt64(1_000_000, 9_999_999).ToString();
        string? first = null;
        foreach (var tipo in new[] { "Reclamo", "Reclamo", "Queja" })
        {
            var r = await _client.PostAsJsonAsync("/api/pqrs",
                new { tipo, descripcion = "Descripción suficientemente larga para la prueba.", cedula, credito = "CR-1" }, Json);
            r.EnsureSuccessStatusCode();
            first ??= (await r.Content.ReadFromJsonAsync<PqrsResponse>(Json))!.Radicado;
        }
        await _client.PostAsJsonAsync($"/api/pqrs/{first}/transitions", new { toStatus = "EnGestion" }, Json);
        await _client.PostAsJsonAsync($"/api/pqrs/{first}/transitions", new { toStatus = "Respondida" }, Json);

        var s = (await _client.GetFromJsonAsync<PqrsStats>($"/api/pqrs/stats?cedula={cedula}", Json))!;

        Assert.Equal(3, s.Total);
        Assert.Equal(2, s.Pendientes);
        Assert.Equal(1, s.Respondidas);
        Assert.Equal(1, s.RespondidasATiempo);
        Assert.Equal(s.Total, s.PorEstado.Sum(x => x.Count));
        Assert.Equal(Enum.GetValues<PqrsStatus>(), s.PorEstado.Select(x => x.Status));
        Assert.Equal(new[] { PqrsType.Reclamo, PqrsType.Queja }, s.PorTipo.Select(x => x.Tipo));
        Assert.Equal(3, s.PorMes[^1].Count);
        Assert.Equal(2, s.Proximas.Count);
        Assert.All(s.Proximas, p => Assert.InRange(p.DiasHabilesRestantes, 9, 15));
    }

    [Fact]
    public async Task Invalid_cedula_returns_400() =>
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.GetAsync("/api/pqrs/stats?cedula=abc")).StatusCode);

    [Fact]
    public void Business_days_between_counts_weekdays_and_sign()
    {
        var mon = new DateTime(2026, 12, 7);
        Assert.Equal(5, BusinessCalendar.BusinessDaysBetween(mon, mon.AddDays(7)));
        Assert.Equal(-5, BusinessCalendar.BusinessDaysBetween(mon.AddDays(7), mon));
    }
}
