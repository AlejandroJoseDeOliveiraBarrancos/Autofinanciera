using Autofinanciera.Service.Domain;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Autofinanciera.Service;

/// <summary>Maps business-rule violations to 422 / invalid transitions to 409 as ProblemDetails.</summary>
public class DomainExceptionHandler : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        if (exception is not DomainException domain) return false;

        var status = domain is InvalidTransitionException ? StatusCodes.Status409Conflict : StatusCodes.Status422UnprocessableEntity;
        context.Response.StatusCode = status;
        await context.Response.WriteAsJsonAsync(new ProblemDetails
        {
            Status = status,
            Title = "Regla de negocio violada",
            Detail = domain.Message,
        }, ct);
        return true;
    }
}
