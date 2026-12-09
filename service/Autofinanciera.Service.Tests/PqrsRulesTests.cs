using Autofinanciera.Service.Domain;

namespace Autofinanciera.Service.Tests;

public class PqrsRulesTests
{
    private static readonly DateTime Monday = new(2026, 12, 7, 10, 0, 0, DateTimeKind.Utc);
    private const string ValidDescription = "Descripción suficientemente larga para pasar.";

    [Theory]
    [InlineData(PqrsType.Reclamo, 15, "2026-12-28")]
    [InlineData(PqrsType.SolicitudInformacion, 10, "2026-12-21")]
    [InlineData(PqrsType.Consulta, 30, "2027-01-18")]
    public void Vence_is_precalculated_in_business_days_from_type(PqrsType tipo, int days, string expected)
    {
        Assert.Equal(days, PqrsTypeCatalog.Get(tipo).DeadlineBusinessDays);
        var pqrs = Pqrs.Radicar(tipo, ValidDescription, "1234567890", "CR1234", "t", Monday);
        Assert.Equal(DateOnly.Parse(expected), DateOnly.FromDateTime(pqrs.Vence));
    }

    [Fact]
    public void Business_days_skip_weekends()
    {
        var friday = new DateTime(2026, 12, 11);
        Assert.Equal(new DateTime(2026, 12, 14), BusinessCalendar.AddBusinessDays(friday, 1));
    }

    [Theory]
    [InlineData("corta", "1234567890", "CR1234")]   // description too short
    [InlineData(ValidDescription, "12AB", "CR1234")] // cedula not numeric
    [InlineData(ValidDescription, "12345", "CR1234")] // cedula too short
    [InlineData(ValidDescription, "1234567890", "C@1")] // invalid credito
    public void Invalid_input_is_rejected_by_domain(string descripcion, string cedula, string credito) =>
        Assert.Throws<DomainException>(() => Pqrs.Radicar(PqrsType.Peticion, descripcion, cedula, credito, "t", Monday));

    [Fact]
    public void Overdue_only_while_pending()
    {
        var pqrs = Pqrs.Radicar(PqrsType.Peticion, ValidDescription, "1234567890", "CR1234", "t", Monday);
        var later = pqrs.Vence.AddDays(1);
        Assert.True(pqrs.IsOverdue(later));

        pqrs.TransitionTo(PqrsStatus.EnGestion, "t", Monday);
        pqrs.TransitionTo(PqrsStatus.Respondida, "t", Monday);
        Assert.False(pqrs.IsOverdue(later));
    }
}
