using System.ComponentModel.DataAnnotations;
using Autofinanciera.Service.Domain;

namespace Autofinanciera.Service.Dtos;

public class CreatePqrsRequest
{
    [Required(ErrorMessage = "El tipo es obligatorio.")]
    [EnumDataType(typeof(PqrsType), ErrorMessage = "Tipo de PQRS inválido.")]
    public PqrsType? Tipo { get; set; }

    [Required(ErrorMessage = "La descripción es obligatoria.")]
    [StringLength(Pqrs.DescriptionMaxLength, MinimumLength = Pqrs.DescriptionMinLength,
        ErrorMessage = "La descripción debe tener entre {2} y {1} caracteres.")]
    public string Descripcion { get; set; } = "";

    [Required(ErrorMessage = "La cédula es obligatoria.")]
    [RegularExpression(Pqrs.CedulaPattern, ErrorMessage = "La cédula debe tener entre 6 y 10 dígitos.")]
    public string Cedula { get; set; } = "";

    [Required(ErrorMessage = "El crédito es obligatorio.")]
    [RegularExpression(Pqrs.CreditoPattern, ErrorMessage = "El crédito debe tener entre 4 y 20 caracteres alfanuméricos.")]
    public string Credito { get; set; } = "";
}

public class TransitionRequest
{
    [Required(ErrorMessage = "El estado destino es obligatorio.")]
    [EnumDataType(typeof(PqrsStatus), ErrorMessage = "Estado inválido.")]
    public PqrsStatus? ToStatus { get; set; }

    [StringLength(500)]
    public string? Comment { get; set; }
}

public record PqrsResponse(
    string Radicado, PqrsType Tipo, DateTime Radicada, string Descripcion, string Cedula, string Credito,
    PqrsStatus Status, DateTime Vence, bool Vencida, PqrsStatus? SiguienteEstado)
{
    public static PqrsResponse From(Pqrs p, DateTime now) => new(
        p.Radicado, p.Tipo, p.Radicada, p.Descripcion, p.Cedula, p.Credito,
        p.Status, p.Vence, p.IsOverdue(now), PqrsStateMachine.NextStatus(p.Status));
}

public record PqrsHistoryResponse(PqrsStatus? FromStatus, PqrsStatus ToStatus, string ChangedBy, DateTime ChangedAt, string? Comment);

public enum PqrsSort { Radicada, Vence }
public enum SortDirection { Desc, Asc }

/// <summary>List filters, bound from the query string and validated like any DTO.</summary>
public class PqrsQuery : IValidatableObject
{
    public const int MaxPageSize = 100;

    [StringLength(32)]
    [RegularExpression(@"^[A-Za-z0-9-]*$", ErrorMessage = "El radicado solo admite letras, números y guion.")]
    public string? Radicado { get; set; }

    [RegularExpression(@"^\d{1,10}$", ErrorMessage = "La cédula solo admite dígitos (máx. 10).")]
    public string? Cedula { get; set; }

    [RegularExpression(@"^[A-Za-z0-9-]{1,20}$", ErrorMessage = "El crédito solo admite letras, números y guion (máx. 20).")]
    public string? Credito { get; set; }

    [EnumDataType(typeof(PqrsType), ErrorMessage = "Tipo inválido.")]
    public PqrsType? Tipo { get; set; }

    [EnumDataType(typeof(PqrsStatus), ErrorMessage = "Estado inválido.")]
    public PqrsStatus? Status { get; set; }

    /// <summary>Only pending PQRS past their due date.</summary>
    public bool? Vencidas { get; set; }

    /// <summary>Radicada on or after this date (inclusive).</summary>
    public DateOnly? Desde { get; set; }

    /// <summary>Radicada on or before this date (inclusive).</summary>
    public DateOnly? Hasta { get; set; }

    public PqrsSort Sort { get; set; } = PqrsSort.Radicada;
    public SortDirection Dir { get; set; } = SortDirection.Desc;

    [Range(1, int.MaxValue, ErrorMessage = "La página debe ser mayor o igual a 1.")]
    public int Page { get; set; } = 1;

    [Range(1, MaxPageSize, ErrorMessage = "El tamaño de página debe estar entre 1 y 100.")]
    public int PageSize { get; set; } = 20;

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Desde is not null && Hasta is not null && Hasta < Desde)
            yield return new ValidationResult("La fecha 'hasta' no puede ser anterior a 'desde'.", [nameof(Hasta)]);
    }
}

public record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

/// <summary>Lightweight row for the list view: no full description, no history.</summary>
public record PqrsListItem(
    string Radicado, PqrsType Tipo, DateTime Radicada, string Resumen, string Cedula, string Credito,
    PqrsStatus Status, DateTime Vence, bool Vencida);

/// <summary>Scope for the dashboard aggregates.</summary>
public class PqrsStatsQuery
{
    [RegularExpression(@"^\d{1,10}$", ErrorMessage = "La cédula solo admite dígitos (máx. 10).")]
    public string? Cedula { get; set; }

    /// <summary>Only PQRS radicadas on or after this date. Null = all time.</summary>
    public DateOnly? Desde { get; set; }
}

public record StatusCount(PqrsStatus Status, int Count);
public record TipoCount(PqrsType Tipo, int Count);
public record MonthCount(string Mes, int Count);
public record ProximaAVencer(string Radicado, PqrsType Tipo, PqrsStatus Status, DateTime Radicada, DateTime Vence,
    int DiasHabilesRestantes, int DiasHabilesPlazo, bool Vencida);

public record PqrsStats(
    int Total,
    int Pendientes,
    int Vencidas,
    int PorVencer,
    int Respondidas,
    int RespondidasATiempo,
    IReadOnlyList<StatusCount> PorEstado,
    IReadOnlyList<TipoCount> PorTipo,
    IReadOnlyList<MonthCount> PorMes,
    IReadOnlyList<ProximaAVencer> Proximas);
