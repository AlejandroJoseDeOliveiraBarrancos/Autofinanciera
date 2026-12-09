using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Autofinanciera.Service.Domain;
using Autofinanciera.Service.Dtos;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Autofinanciera.Service.Tests;

public class PqrsApiTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };
    private readonly HttpClient _client = factory.CreateClient();

    private Task<HttpResponseMessage> Create(object body) => _client.PostAsJsonAsync("/api/pqrs", body, Json);

    [Fact]
    public async Task Create_then_advance_through_state_machine()
    {
        var created = await Create(new { tipo = "Reclamo", descripcion = "Me cobraron dos veces la cuota.", cedula = "1234567890", credito = "CR-1001" });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var pqrs = (await created.Content.ReadFromJsonAsync<PqrsResponse>(Json))!;
        Assert.Equal(PqrsStatus.Radicada, pqrs.Status);
        Assert.Equal(PqrsStatus.EnGestion, pqrs.SiguienteEstado);

        var skip = await _client.PostAsJsonAsync($"/api/pqrs/{pqrs.Radicado}/transitions", new { toStatus = "Cerrada" }, Json);
        Assert.Equal(HttpStatusCode.Conflict, skip.StatusCode);

        var ok = await _client.PostAsJsonAsync($"/api/pqrs/{pqrs.Radicado}/transitions", new { toStatus = "EnGestion" }, Json);
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);

        var history = await _client.GetFromJsonAsync<List<PqrsHistoryResponse>>($"/api/pqrs/{pqrs.Radicado}/history", Json);
        Assert.Equal(2, history!.Count);
    }

    [Fact]
    public async Task Invalid_dto_returns_400_with_field_errors()
    {
        var response = await Create(new { tipo = "Reclamo", descripcion = "corta", cedula = "abc", credito = "" });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("Descripcion", body);
        Assert.Contains("Cedula", body);
        Assert.Contains("Credito", body);
    }

    [Fact]
    public async Task Unknown_tipo_returns_400()
    {
        var response = await Create(new { tipo = "Inventado", descripcion = "Descripción suficientemente larga.", cedula = "1234567890", credito = "CR1" });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Types_endpoint_lists_catalog()
    {
        var types = await _client.GetFromJsonAsync<List<PqrsTypeInfo>>("/api/pqrs/types", Json);
        Assert.Equal(PqrsTypeCatalog.All.Count, types!.Count);
    }
}
