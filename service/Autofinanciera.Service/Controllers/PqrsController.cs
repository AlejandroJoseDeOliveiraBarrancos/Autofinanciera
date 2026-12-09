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
