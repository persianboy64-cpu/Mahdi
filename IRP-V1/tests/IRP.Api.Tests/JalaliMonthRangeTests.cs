using IRP.Api;
using Xunit;

namespace IRP.Api.Tests;
public sealed class JalaliMonthRangeTests
{
    [Fact]
    public void Farvardin_1405_StartsOnMarch21AndEndsOnApril20()
    {
        var range = JalaliMonthRange.Get(1405, 1);
        Assert.Equal(new DateOnly(2026, 3, 21), range.Start);
        Assert.Equal(new DateOnly(2026, 4, 20), range.End);
    }

    [Fact]
    public void Esfand_1404_IncludesMarch20AsItsLastDay()
    {
        var range = JalaliMonthRange.Get(1404, 12);
        Assert.Equal(new DateOnly(2026, 2, 20), range.Start);
        Assert.Equal(new DateOnly(2026, 3, 20), range.End);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(13)]
    public void RejectsMonthOutsideJalaliCalendar(int month)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => JalaliMonthRange.Get(1405, month));
    }
}
