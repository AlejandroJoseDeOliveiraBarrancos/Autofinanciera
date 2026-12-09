namespace Autofinanciera.Service.Domain;

/// <summary>Raised when a business rule is violated. Mapped to HTTP 422 by the API.</summary>
public class DomainException(string message) : Exception(message);

public class InvalidTransitionException(PqrsStatus from, PqrsStatus to)
    : DomainException($"Transición inválida: {from} → {to}.")
{
    public PqrsStatus From { get; } = from;
    public PqrsStatus To { get; } = to;
}
