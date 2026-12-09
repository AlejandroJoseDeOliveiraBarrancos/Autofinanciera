namespace Autofinanciera.Service.Domain;

/// <summary>
/// Standard PQRS types (PQRSDF). Response deadlines are in business days and follow
/// Ley 1755 de 2015 art. 14 (petición 15, documentos/información 10, consulta 30) and the
/// consumer statute (Ley 1480 de 2011) for quejas y reclamos (15). Autofinanciera is supervised by
/// the Superintendencia de Sociedades. Pending legal validation: see docs/PRD/003-security-and-privacy.md.
/// </summary>
public enum PqrsType
{
    Peticion = 1,
    Queja = 2,
    Reclamo = 3,
    Sugerencia = 4,
    Denuncia = 5,
    Felicitacion = 6,
    SolicitudInformacion = 7,
    Consulta = 8,
}

public record PqrsTypeInfo(PqrsType Type, string Label, string Description, int DeadlineBusinessDays);

public static class PqrsTypeCatalog
{
    public static readonly IReadOnlyList<PqrsTypeInfo> All =
    [
        new(PqrsType.Peticion, "Petición", "Solicitud respetuosa de una actuación o servicio.", 15),
        new(PqrsType.Queja, "Queja", "Inconformidad con la atención o conducta de un colaborador.", 15),
        new(PqrsType.Reclamo, "Reclamo", "Inconformidad con un producto o servicio (p. ej. un crédito).", 15),
        new(PqrsType.Sugerencia, "Sugerencia", "Propuesta para mejorar un proceso o servicio.", 15),
        new(PqrsType.Denuncia, "Denuncia", "Reporte de una posible irregularidad o fraude.", 15),
        new(PqrsType.Felicitacion, "Felicitación", "Reconocimiento a un servicio o colaborador.", 15),
        new(PqrsType.SolicitudInformacion, "Solicitud de información", "Solicitud de documentos o información.", 10),
        new(PqrsType.Consulta, "Consulta", "Consulta sobre materias a cargo de la entidad.", 30),
    ];

    public static PqrsTypeInfo Get(PqrsType type) =>
        All.FirstOrDefault(t => t.Type == type) ?? throw new DomainException($"Tipo de PQRS desconocido: {type}.");
}
