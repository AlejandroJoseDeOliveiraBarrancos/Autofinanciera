namespace Autofinanciera.Service.Domain;

public enum PqrsStatus
{
    Radicada = 1,
    EnGestion = 2,
    Respondida = 3,
    Cerrada = 4,
}

/// <summary>
/// Linear state machine: Radicada → EnGestion → Respondida → Cerrada.
/// No skipping, no going back, Cerrada is terminal.
/// </summary>
public static class PqrsStateMachine
{
    private static readonly IReadOnlyDictionary<PqrsStatus, PqrsStatus> Next = new Dictionary<PqrsStatus, PqrsStatus>
    {
        [PqrsStatus.Radicada] = PqrsStatus.EnGestion,
        [PqrsStatus.EnGestion] = PqrsStatus.Respondida,
        [PqrsStatus.Respondida] = PqrsStatus.Cerrada,
    };

    public static bool CanTransition(PqrsStatus from, PqrsStatus to) =>
        Next.TryGetValue(from, out var next) && next == to;

    public static PqrsStatus? NextStatus(PqrsStatus from) =>
        Next.TryGetValue(from, out var next) ? next : null;

    public static bool IsTerminal(PqrsStatus status) => !Next.ContainsKey(status);
}
