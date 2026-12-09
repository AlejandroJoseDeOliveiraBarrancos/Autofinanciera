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

    /// <summary>Business days from <paramref name="from"/> (exclusive) to <paramref name="to"/> (inclusive); negative when past.</summary>
    public static int BusinessDaysBetween(DateTime from, DateTime to)
    {
        var sign = 1;
        var (a, b) = (from.Date, to.Date);
        if (b < a) { (a, b) = (b, a); sign = -1; }
        var days = 0;
        for (var d = a.AddDays(1); d <= b; d = d.AddDays(1))
            if (d.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday)) days++;
        return sign * days;
    }
}
