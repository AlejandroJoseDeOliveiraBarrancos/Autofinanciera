using Autofinanciera.Service.Data;
using Autofinanciera.Service.Dtos;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Autofinanciera.Service.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(AppDbContext db) : ControllerBase
{
    /// <summary>Stub login: any valid cédula signs in the seeded test user.</summary>
    [HttpPost("login")]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request)
    {
        var user = await db.Users.AsNoTracking().FirstAsync(u => u.Id == 1);
        return Ok(new LoginResponse(user.Id, user.NationalId, user.Name, "test-token"));
    }
}
