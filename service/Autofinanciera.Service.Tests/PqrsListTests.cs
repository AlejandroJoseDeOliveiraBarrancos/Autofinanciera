using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Autofinanciera.Service.Domain;
using Autofinanciera.Service.Dtos;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Autofinanciera.Service.Tests;

public class PqrsListTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };
    private readonly HttpClient _client = factory.CreateClient();

    // Unique crédito prefix per test so tests sharing the in-memory DB don't see each other's rows.
    private static string UniqueCredito() => "T" + Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();

    private async Task<PqrsResponse> Create(string credito, string tipo = "Reclamo", string cedula = "1234567890")
    {
        var r = await _client.PostAsJsonAsync("/api/pqrs",
            new { tipo, descripcion = new string('x', 150), cedula, credito }, Json);
        r.EnsureSuccessStatusCode();
        return (await r.Content.ReadFromJsonAsync<PqrsResponse>(Json))!;
    }

    private async Task<PagedResult<PqrsListItem>> List(string query) =>
        (await _client.GetFromJsonAsync<PagedResult<PqrsListItem>>($"/api/pqrs?{query}", Json))!;

    [Fact]
    public async Task Paginates_and_reports_total()
    {
        var credito = UniqueCredito();
        for (var i = 0; i < 5; i++) await Create(credito);

        var page1 = await List($"credito={credito}&pageSize=2&page=1");
        var page3 = await List($"credito={credito}&pageSize=2&page=3");

        Assert.Equal(5, page1.Total);
        Assert.Equal(2, page1.Items.Count);
        Assert.Single(page3.Items);
        Assert.Empty(page1.Items.Select(x => x.Radicado).Intersect(page3.Items.Select(x => x.Radicado)));
    }

    [Fact]
    public async Task Filters_by_tipo_status_and_radicado()
    {
        var credito = UniqueCredito();
        var queja = await Create(credito, "Queja");
        await Create(credito, "Reclamo");
        await _client.PostAsJsonAsync($"/api/pqrs/{queja.Radicado}/transitions", new { toStatus = "EnGestion" }, Json);

        Assert.Equal(1, (await List($"credito={credito}&tipo=Queja")).Total);
        Assert.Equal(1, (await List($"credito={credito}&status=Radicada")).Total);
        var byRadicado = await List($"radicado={queja.Radicado[^6..].ToLowerInvariant()}");
        Assert.Equal(queja.Radicado, Assert.Single(byRadicado.Items).Radicado);
    }

    [Fact]
    public async Task Returns_truncated_resumen_not_full_description()
    {
        var credito = UniqueCredito();
        await Create(credito);
        var item = Assert.Single((await List($"credito={credito}")).Items);
        Assert.Equal(121, item.Resumen.Length); // 120 chars + ellipsis
    }

    [Fact]
    public async Task Date_range_excludes_outside_rows()
    {
        var credito = UniqueCredito();
        await Create(credito);
        var tomorrow = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1).ToString("yyyy-MM-dd");
        Assert.Equal(0, (await List($"credito={credito}&desde={tomorrow}")).Total);
        Assert.Equal(1, (await List($"credito={credito}&hasta={tomorrow}")).Total);
    }

    [Theory]
    [InlineData("pageSize=500")]
    [InlineData("page=0")]
    [InlineData("desde=2026-12-10&hasta=2026-12-01")]
    [InlineData("status=Inventado")]
    [InlineData("cedula=abc")]
    public async Task Invalid_query_returns_400(string query)
    {
        var response = await _client.GetAsync($"/api/pqrs?{query}");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public void Overdue_rule_matches_pending_states_only()
    {
        var past = DateTime.UtcNow.AddDays(-1);
        Assert.True(Pqrs.IsOverdueAt(PqrsStatus.EnGestion, past, DateTime.UtcNow));
        Assert.False(Pqrs.IsOverdueAt(PqrsStatus.Respondida, past, DateTime.UtcNow));
    }
}
