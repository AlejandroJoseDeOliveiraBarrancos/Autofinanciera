namespace Autofinanciera.Service.Domain;

/// <summary>
/// Adds business days (Monday–Friday). Colombian public holidays are not yet
/// considered; plug them in here when the SLA rules are defined (see PRD "Plazos").
/// </summary>
public static class BusinessCalendar
{
    public static DateTime AddBusinessDays(DateTime start, int days)
    {
        if (days < 0) throw new ArgumentOutOfRangeException(nameof(days));
        var date = start;
        while (days > 0)
        {
            date = date.AddDays(1);
            if (date.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday)) days--;
        }
        return date;
    }
}
