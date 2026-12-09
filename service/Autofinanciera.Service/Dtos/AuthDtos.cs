using System.ComponentModel.DataAnnotations;

namespace Autofinanciera.Service.Dtos;

public class LoginRequest
{
    [Required(ErrorMessage = "La cédula es obligatoria.")]
    // Stub login: any number is accepted (the test user is always returned).
    [RegularExpression(@"^\d{1,20}$", ErrorMessage = "Ingrese solo números.")]
    public string NationalId { get; set; } = "";
}

public record LoginResponse(int Id, string NationalId, string Name, string Token);
