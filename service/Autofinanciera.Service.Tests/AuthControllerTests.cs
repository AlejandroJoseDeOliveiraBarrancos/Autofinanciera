using System.Net;
using System.Net.Http.Json;
using Autofinanciera.Service.Dtos;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Autofinanciera.Service.Tests;

public class AuthControllerTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Theory]
    [InlineData("1234567890")]
    [InlineData("99")]
    public async Task Login_any_valid_cedula_returns_test_user(string nationalId)
    {
        var response = await _client.PostAsJsonAsync("/api/auth/login", new { nationalId });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<LoginResponse>();
        Assert.Equal("Test User", body!.Name);
    }

    [Theory]
    [InlineData("")]
    [InlineData("12AB")]
    public async Task Login_invalid_cedula_returns_400(string nationalId)
    {
        var response = await _client.PostAsJsonAsync("/api/auth/login", new { nationalId });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
