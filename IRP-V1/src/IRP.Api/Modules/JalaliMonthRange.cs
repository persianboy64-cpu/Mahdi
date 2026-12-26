using System.Globalization;
namespace IRP.Api;
public static class JalaliMonthRange
{
    public static (DateOnly Start, DateOnly End) Get(int jalaliYear, int jalaliMonth)
    {
        if (jalaliMonth is < 0 or > 12) throw new ArgumentOutOfRangeException(nameof(jalaliMonth));
        var calendar = new PersianCalendar();
        var firstMonth = jalaliMonth == 0 ? 1 : jalaliMonth;
        var lastMonth = jalaliMonth == 0 ? 12 : jalaliMonth;
        var start = DateOnly.FromDateTime(calendar.ToDateTime(jalaliYear, firstMonth, 1, 0, 0, 0, 0));
        var end = DateOnly.FromDateTime(calendar.ToDateTime(jalaliYear, lastMonth, calendar.GetDaysInMonth(jalaliYear, lastMonth), 0, 0, 0, 0));
        return (start, end);
    }
}
