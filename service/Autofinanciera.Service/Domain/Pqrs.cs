using System.Text.RegularExpressions;

namespace Autofinanciera.Service.Domain;

public partial class Pqrs
{
    public const int DescriptionMinLength = 20;
    public const int DescriptionMaxLength = 2000;
    public const string CedulaPattern = @"^\d{6,10}$";
    public const string CreditoPattern = @"^[A-Za-z0-9-]{4,20}$";

    private readonly List<PqrsHistory> _history = [];

    public int Id { get; private set; }
    /// <summary>Public case number, e.g. PQRS-20261209-4F2A9C.</summary>
    public string Radicado { get; private set; } = "";
    public PqrsType Tipo { get; private set; }
    public DateTime Radicada { get; private set; }
    public string Descripcion { get; private set; } = "";
    public string Cedula { get; private set; } = "";
    public string Credito { get; private set; } = "";
    public PqrsStatus Status { get; private set; }
    public DateTime Vence { get; private set; }
    public DateTime UpdatedAt { get; private set; }
    public IReadOnlyCollection<PqrsHistory> History => _history;

    private Pqrs() { } // EF Core

    public static Pqrs Radicar(PqrsType tipo, string descripcion, string cedula, string credito, string radicadoPor, DateTime now)
    {
        if (!Enum.IsDefined(tipo)) throw new DomainException("Tipo de PQRS inválido.");

        descripcion = (descripcion ?? "").Trim();
        if (descripcion.Length is < DescriptionMinLength or > DescriptionMaxLength)
            throw new DomainException($"La descripción debe tener entre {DescriptionMinLength} y {DescriptionMaxLength} caracteres.");

        cedula = (cedula ?? "").Trim();
        if (!CedulaRegex().IsMatch(cedula))
            throw new DomainException("La cédula debe tener entre 6 y 10 dígitos.");

        credito = (credito ?? "").Trim().ToUpperInvariant();
        if (!CreditoRegex().IsMatch(credito))
            throw new DomainException("El número de crédito debe tener entre 4 y 20 caracteres alfanuméricos.");

        var pqrs = new Pqrs
        {
            Radicado = $"PQRS-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
            Tipo = tipo,
            Radicada = now,
            Descripcion = descripcion,
            Cedula = cedula,
            Credito = credito,
            Status = PqrsStatus.Radicada,
            Vence = BusinessCalendar.AddBusinessDays(now, PqrsTypeCatalog.Get(tipo).DeadlineBusinessDays),
            UpdatedAt = now,
        };
        pqrs._history.Add(new PqrsHistory(null, PqrsStatus.Radicada, radicadoPor, now, "PQRS radicada"));
        return pqrs;
    }

    public void TransitionTo(PqrsStatus to, string changedBy, DateTime now, string? comment = null)
    {
        if (!PqrsStateMachine.CanTransition(Status, to))
            throw new InvalidTransitionException(Status, to);

        _history.Add(new PqrsHistory(Status, to, changedBy, now, comment));
        Status = to;
        UpdatedAt = now;
    }

    /// <summary>States in which the entity still owes a response; only these can be overdue.</summary>
    public static readonly PqrsStatus[] PendingStatuses = [PqrsStatus.Radicada, PqrsStatus.EnGestion];

    public bool IsOverdue(DateTime now) => IsOverdueAt(Status, Vence, now);

    public static bool IsOverdueAt(PqrsStatus status, DateTime vence, DateTime now) =>
        PendingStatuses.Contains(status) && now > vence;

    [GeneratedRegex(CedulaPattern)] private static partial Regex CedulaRegex();
    [GeneratedRegex(CreditoPattern)] private static partial Regex CreditoRegex();
}

public class PqrsHistory
{
    public int Id { get; private set; }
    public int PqrsId { get; private set; }
    public PqrsStatus? FromStatus { get; private set; }
    public PqrsStatus ToStatus { get; private set; }
    public string ChangedBy { get; private set; } = "";
    public DateTime ChangedAt { get; private set; }
    public string? Comment { get; private set; }

    private PqrsHistory() { } // EF Core

    internal PqrsHistory(PqrsStatus? from, PqrsStatus to, string changedBy, DateTime changedAt, string? comment)
    {
        FromStatus = from;
        ToStatus = to;
        ChangedBy = changedBy;
        ChangedAt = changedAt;
        Comment = comment;
    }
}
