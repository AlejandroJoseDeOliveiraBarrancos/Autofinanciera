using Autofinanciera.Service.Domain;

namespace Autofinanciera.Service.Data;

/// <summary>
/// Generates sample PQRS so the list/filter views have something to show.
/// Enabled with the Seed__SamplePqrs=N setting (set in the dev compose override).
/// </summary>
public static class DevDataSeeder
{
    private static readonly string[] Descripciones =
    [
        "Me cobraron dos veces la cuota del mes y solicito la devolución del valor.",
        "Solicito el certificado de paz y salvo de mi crédito de vehículo.",
        "El asesor no respondió mis llamadas durante la última semana.",
        "Quisiera conocer las condiciones para el abono extraordinario a capital.",
        "Felicito a la oficina por la atención rápida en el desembolso.",
        "Sugiero habilitar el pago de cuotas por la app móvil.",
        "No me llegó el extracto del crédito en los últimos dos meses.",
        "Reporto una posible suplantación en una solicitud a mi nombre.",
    ];

    public static void Seed(AppDbContext db, int count, DateTime now)
    {
        if (count <= 0 || db.Pqrs.Any()) return;

        var rnd = new Random(42);
        var types = Enum.GetValues<PqrsType>();
        string[] cedulas = ["1234567890", "80123456", "52987654", "1010202030", "79555111"];

        for (var i = 0; i < count; i++)
        {
            var radicada = now.AddDays(-rnd.Next(0, 90)).AddMinutes(-rnd.Next(0, 1440));
            var pqrs = Pqrs.Radicar(
                types[rnd.Next(types.Length)],
                Descripciones[rnd.Next(Descripciones.Length)],
                cedulas[rnd.Next(cedulas.Length)],
                $"CR-{rnd.Next(1000, 1100)}",
                "seed",
                radicada);

            var steps = rnd.Next(0, 4);
            var at = radicada;
            for (var s = 0; s < steps; s++)
            {
                at = at.AddDays(rnd.Next(1, 13)); // some steps are slow, so a few answers land after the deadline
                if (at > now) break;
                pqrs.TransitionTo(PqrsStateMachine.NextStatus(pqrs.Status)!.Value, "seed", at);
            }
            db.Pqrs.Add(pqrs);
        }
        db.SaveChanges();
    }
}
