using Autofinanciera.Service.Data;
using Autofinanciera.Service.Domain;
using Autofinanciera.Service.Dtos;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Autofinanciera.Service.Controllers;

[ApiController]
[Route("api/pqrs")]
public class PqrsController(AppDbContext db, TimeProvider clock) : ControllerBase
{
    // Until real auth exists every action is attributed to the test user.
    private const string CurrentUser = "Test User";

    private const int ResumenLength = 120;

    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    [HttpGet("types")]
    public IEnumerable<PqrsTypeInfo> Types() => PqrsTypeCatalog.All;

    /// <summary>
    /// Server-side filtered, sorted and paginated list. Projects only the list columns
    /// (description truncated) so payloads stay small regardless of table size.
    /// </summary>
    [HttpGet]
    public async Task<PagedResult<PqrsListItem>> List([FromQuery] PqrsQuery f, CancellationToken ct)
    {
        var now = Now;
        var q = db.Pqrs.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(f.Radicado))
        {
            var radicado = f.Radicado.Trim().ToUpperInvariant();
            q = q.Where(p => p.Radicado.Contains(radicado));
        }
        if (!string.IsNullOrWhiteSpace(f.Cedula)) q = q.Where(p => p.Cedula.StartsWith(f.Cedula));
        if (!string.IsNullOrWhiteSpace(f.Credito))
        {
            var credito = f.Credito.Trim().ToUpperInvariant();
            q = q.Where(p => p.Credito.StartsWith(credito));
        }
        if (f.Tipo is { } tipo) q = q.Where(p => p.Tipo == tipo);
        if (f.Status is { } status) q = q.Where(p => p.Status == status);
        if (f.Vencidas == true)
        {
            var pending = Domain.Pqrs.PendingStatuses;
            q = q.Where(p => pending.Contains(p.Status) && p.Vence < now);
        }
        if (f.Desde is { } desde)
        {
            var from = desde.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            q = q.Where(p => p.Radicada >= from);
        }
        if (f.Hasta is { } hasta)
        {
            var to = hasta.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            q = q.Where(p => p.Radicada < to);
        }

        var total = await q.CountAsync(ct);

        q = (f.Sort, f.Dir) switch
        {
            (PqrsSort.Vence, SortDirection.Asc) => q.OrderBy(p => p.Vence).ThenBy(p => p.Id),
            (PqrsSort.Vence, _) => q.OrderByDescending(p => p.Vence).ThenByDescending(p => p.Id),
            (_, SortDirection.Asc) => q.OrderBy(p => p.Radicada).ThenBy(p => p.Id),
            _ => q.OrderByDescending(p => p.Radicada).ThenByDescending(p => p.Id),
        };

        var rows = await q
            .Skip((f.Page - 1) * f.PageSize)
            .Take(f.PageSize)
            .Select(p => new
            {
                p.Radicado, p.Tipo, p.Radicada, p.Cedula, p.Credito, p.Status, p.Vence,
                Resumen = p.Descripcion.Length > ResumenLength ? p.Descripcion.Substring(0, ResumenLength) + "…" : p.Descripcion,
            })
            .ToListAsync(ct);

        var items = rows.Select(r => new PqrsListItem(
            r.Radicado, r.Tipo, r.Radicada, r.Resumen, r.Cedula, r.Credito, r.Status, r.Vence,
            Domain.Pqrs.IsOverdueAt(r.Status, r.Vence, now))).ToList();

        return new PagedResult<PqrsListItem>(items, total, f.Page, f.PageSize);
    }

    /// <summary>
    /// Dashboard aggregates. Every number is computed by the database (counts/group-bys);
    /// only the 5 pending PQRS closest to (but not past) their deadline are materialised.
    /// </summary>
    [HttpGet("stats")]
    public async Task<PqrsStats> Stats([FromQuery] PqrsStatsQuery f, CancellationToken ct)
    {
        const int PorVencerDias = 3;
        const int MaxMeses = 12;
        var now = Now;
        var pending = Domain.Pqrs.PendingStatuses;
        var answered = new[] { PqrsStatus.Respondida, PqrsStatus.Cerrada };

        var q = db.Pqrs.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(f.Cedula)) q = q.Where(p => p.Cedula == f.Cedula);
        if (f.Desde is { } desde)
        {
            var from = desde.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            q = q.Where(p => p.Radicada >= from);
        }

        var soon = BusinessCalendar.AddBusinessDays(now, PorVencerDias);

        var total = await q.CountAsync(ct);
        var pendientes = await q.CountAsync(p => pending.Contains(p.Status), ct);
        var vencidas = await q.CountAsync(p => pending.Contains(p.Status) && p.Vence < now, ct);
        var porVencer = await q.CountAsync(p => pending.Contains(p.Status) && p.Vence >= now && p.Vence <= soon, ct);
        var respondidas = await q.CountAsync(p => answered.Contains(p.Status), ct);
        var aTiempo = await q.CountAsync(p => answered.Contains(p.Status)
            && p.History.Any(h => h.ToStatus == PqrsStatus.Respondida && h.ChangedAt <= p.Vence), ct);

        var estados = await q.GroupBy(p => p.Status).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var porEstado = Enum.GetValues<PqrsStatus>()
            .Select(s => new StatusCount(s, estados.FirstOrDefault(e => e.Key == s)?.Count ?? 0)).ToList();

        var porTipo = (await q.GroupBy(p => p.Tipo).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct))
            .OrderByDescending(t => t.Count).ThenBy(t => t.Key)
            .Select(t => new TipoCount(t.Key, t.Count)).ToList();

        // Months: from the filter start (or the oldest PQRS) to now, capped at the last 12, zero-filled.
        var meses = await q.GroupBy(p => new { p.Radicada.Year, p.Radicada.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Count = g.Count() }).ToListAsync(ct);
        var firstMonth = f.Desde is { } d0 ? new DateTime(d0.Year, d0.Month, 1)
            : meses.Count > 0 ? meses.Min(m => new DateTime(m.Year, m.Month, 1)) : new DateTime(now.Year, now.Month, 1);
        var lastMonth = new DateTime(now.Year, now.Month, 1);
        if (firstMonth < lastMonth.AddMonths(-(MaxMeses - 1))) firstMonth = lastMonth.AddMonths(-(MaxMeses - 1));
        var porMes = new List<MonthCount>();
        for (var m = firstMonth; m <= lastMonth; m = m.AddMonths(1))
            porMes.Add(new MonthCount($"{m:yyyy-MM}", meses.FirstOrDefault(x => x.Year == m.Year && x.Month == m.Month)?.Count ?? 0));

        // Not yet overdue, closest deadline first (overdue ones are counted in Vencidas).
        var proximas = (await q.Where(p => pending.Contains(p.Status) && p.Vence >= now)
                .OrderBy(p => p.Vence).Take(5)
                .Select(p => new { p.Radicado, p.Tipo, p.Status, p.Radicada, p.Vence })
                .ToListAsync(ct))
            .Select(p => new ProximaAVencer(p.Radicado, p.Tipo, p.Status, p.Radicada, p.Vence,
                BusinessCalendar.BusinessDaysBetween(now, p.Vence),
                PqrsTypeCatalog.Get(p.Tipo).DeadlineBusinessDays,
                Domain.Pqrs.IsOverdueAt(p.Status, p.Vence, now)))
            .ToList();

        return new PqrsStats(total, pendientes, vencidas, porVencer, respondidas, aTiempo,
            porEstado, porTipo, porMes, proximas);
    }

    [HttpGet("{radicado}")]
    public async Task<ActionResult<PqrsResponse>> Get(string radicado)
    {
        var pqrs = await db.Pqrs.AsNoTracking().FirstOrDefaultAsync(p => p.Radicado == radicado);
        return pqrs is null ? NotFound() : PqrsResponse.From(pqrs, Now);
    }

    [HttpPost]
    public async Task<ActionResult<PqrsResponse>> Create([FromBody] CreatePqrsRequest request)
    {
        var pqrs = Domain.Pqrs.Radicar(request.Tipo!.Value, request.Descripcion, request.Cedula, request.Credito, CurrentUser, Now);
        db.Pqrs.Add(pqrs);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { radicado = pqrs.Radicado }, PqrsResponse.From(pqrs, Now));
    }

    [HttpPost("{radicado}/transitions")]
    public async Task<ActionResult<PqrsResponse>> Transition(string radicado, [FromBody] TransitionRequest request)
    {
        var pqrs = await db.Pqrs.Include(p => p.History).FirstOrDefaultAsync(p => p.Radicado == radicado);
        if (pqrs is null) return NotFound();

        pqrs.TransitionTo(request.ToStatus!.Value, CurrentUser, Now, request.Comment);
        await db.SaveChangesAsync();
        return PqrsResponse.From(pqrs, Now);
    }

    [HttpGet("{radicado}/history")]
    public async Task<ActionResult<IEnumerable<PqrsHistoryResponse>>> History(string radicado)
    {
        var pqrs = await db.Pqrs.AsNoTracking().Include(p => p.History).FirstOrDefaultAsync(p => p.Radicado == radicado);
        if (pqrs is null) return NotFound();
        return pqrs.History.OrderBy(h => h.ChangedAt)
            .Select(h => new PqrsHistoryResponse(h.FromStatus, h.ToStatus, h.ChangedBy, h.ChangedAt, h.Comment))
            .ToList();
    }
}
