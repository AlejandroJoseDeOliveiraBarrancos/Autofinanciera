using Autofinanciera.Service.Domain;

namespace Autofinanciera.Service.Tests;

public class PqrsStateMachineTests
{
    private static readonly DateTime Monday = new(2026, 12, 7, 10, 0, 0, DateTimeKind.Utc);

    private static Pqrs NewPqrs(PqrsType tipo = PqrsType.Reclamo) =>
        Pqrs.Radicar(tipo, "Me cobraron dos veces la cuota de diciembre.", "1234567890", "cr-0001", "tester", Monday);

    [Theory]
    [InlineData(PqrsStatus.Radicada, PqrsStatus.EnGestion)]
    [InlineData(PqrsStatus.EnGestion, PqrsStatus.Respondida)]
    [InlineData(PqrsStatus.Respondida, PqrsStatus.Cerrada)]
    public void Allows_only_the_next_step(PqrsStatus from, PqrsStatus to) =>
        Assert.True(PqrsStateMachine.CanTransition(from, to));

    public static TheoryData<PqrsStatus, PqrsStatus> InvalidTransitions()
    {
        var data = new TheoryData<PqrsStatus, PqrsStatus>();
        foreach (var from in Enum.GetValues<PqrsStatus>())
        foreach (var to in Enum.GetValues<PqrsStatus>())
            if ((int)to != (int)from + 1) data.Add(from, to);
        return data;
    }

    [Theory]
    [MemberData(nameof(InvalidTransitions))]
    public void Rejects_skips_backwards_self_and_from_terminal(PqrsStatus from, PqrsStatus to) =>
        Assert.False(PqrsStateMachine.CanTransition(from, to));

    [Fact]
    public void Cerrada_is_terminal() =>
        Assert.True(PqrsStateMachine.IsTerminal(PqrsStatus.Cerrada));

    [Fact]
    public void New_pqrs_starts_radicada_with_history()
    {
        var pqrs = NewPqrs();
        Assert.Equal(PqrsStatus.Radicada, pqrs.Status);
        Assert.StartsWith("PQRS-20261207-", pqrs.Radicado);
        Assert.Equal("CR-0001", pqrs.Credito);
        var entry = Assert.Single(pqrs.History);
        Assert.Null(entry.FromStatus);
        Assert.Equal(PqrsStatus.Radicada, entry.ToStatus);
    }

    [Fact]
    public void Full_lifecycle_records_every_transition()
    {
        var pqrs = NewPqrs();
        pqrs.TransitionTo(PqrsStatus.EnGestion, "agent", Monday.AddHours(1));
        pqrs.TransitionTo(PqrsStatus.Respondida, "agent", Monday.AddHours(2));
        pqrs.TransitionTo(PqrsStatus.Cerrada, "agent", Monday.AddHours(3));

        Assert.Equal(PqrsStatus.Cerrada, pqrs.Status);
        Assert.Equal(4, pqrs.History.Count);
    }

    [Fact]
    public void Skipping_a_state_throws_and_leaves_pqrs_unchanged()
    {
        var pqrs = NewPqrs();
        var ex = Assert.Throws<InvalidTransitionException>(() => pqrs.TransitionTo(PqrsStatus.Cerrada, "agent", Monday));
        Assert.Equal(PqrsStatus.Radicada, ex.From);
        Assert.Equal(PqrsStatus.Radicada, pqrs.Status);
        Assert.Single(pqrs.History);
    }
}
