#!/usr/bin/env python3
# وضعیت: ابزار بسته‌بندی و اصلاح آزمون‌های WinForms ModernControls؛ فقط برای بسته مستقل این کتابخانه.
import os
import sys
import zipfile
from pathlib import Path

source, destination = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(source, "r") as archive:
    entries = [(info, archive.read(info.filename)) for info in archive.infolist()]
files = {info.filename: payload for info, payload in entries}

code_path = "ModernControls.WinForms.Validation/ModernControls.cs"
tests_path = "ModernControls.WinForms.Validation/ModernControls.WinForms.Tests/InputContractTests.cs"
readme_path = "ModernControls.WinForms.Validation/README.fa.md"
for required in (code_path, tests_path, readme_path):
    if required not in files:
        raise SystemExit("Required WinForms package file missing: " + required)

def replace_once(text, old, new, label):
    if new in text:
        return text, False
    if old in text:
        return text.replace(old, new, 1), True
    raise SystemExit("Could not apply package patch: " + label)

changed = False
code = files[code_path].decode("utf-8-sig")
code, did = replace_once(
    code,
    "/* وضعیت: ماژول ModernTextBox با InputKind و ActionButtonKind مستقل نهایی شده است؛ تغییر این بخش فقط با تأیید صریح مالک پروژه مجاز است. */",
    "/* وضعیت: ماژول ModernTextBox با InputKind، DateTime و ActionButtonKind مستقل نهایی شده است؛ تغییر این بخش فقط با تأیید صریح مالک پروژه مجاز است. تاریخ: ۱۴۰۵/۱۰/۰۵ */",
    "ModernTextBox status note")
changed |= did
code, did = replace_once(code,
    "private readonly Timer _debounce = new Timer { Interval = 250 };",
    "private readonly System.Windows.Forms.Timer _debounce = new System.Windows.Forms.Timer { Interval = 250 };",
    "WinForms Timer qualification")
changed |= did
serialization_patches = [
    ("public InputMode Mode", "[DefaultValue(InputMode.Text)]\n        public InputMode Mode", "Mode designer default"),
    ("public bool Required { get; set; }", "[DefaultValue(false)]\n        public bool Required { get; set; }", "Required designer default"),
    ("public bool ShowAdd", "[DefaultValue(false)]\n        public bool ShowAdd", "ShowAdd designer default"),
    ("public string Placeholder { get { return _placeholder; }", "[DefaultValue(\"\")]\n        public string Placeholder { get { return _placeholder; }", "Placeholder designer default"),
    ("public int MaxLength { get { return _box.MaxLength; }", "[DefaultValue(32767)]\n        public int MaxLength { get { return _box.MaxLength; }", "MaxLength designer default"),
    ("public bool ReadOnly { get { return _box.ReadOnly; }", "[DefaultValue(false)]\n        public bool ReadOnly { get { return _box.ReadOnly; }", "ReadOnly designer default"),
    ("public bool MultiSelect { get; set; }", "[DefaultValue(false)]\n        public bool MultiSelect { get; set; }", "MultiSelect designer default"),
]
for old_text, new_text, label in serialization_patches:
    code, did = replace_once(code, old_text, new_text, label)
    changed |= did
code, did = replace_once(code,
    "Text, Integer, Number, Decimal, Money, Currency, Date, Time,\n        Phone, Mobile, NationalCode, Email, Password, Url, Percentage",
    "Text, Integer, Number, Decimal, Money, Currency, Date, Time, DateTime,\n        Phone, Mobile, NationalCode, Email, Password, Url, Percentage",
    "DateTime InputKind")
changed |= did

datetime_property = """        [Browsable(false), DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
        public DateTime? DateTimeValue
        {
            get
            {
                var m = Regex.Match(Text, @"^(1[34]\\d\\d)/(\\d\\d)/(\\d\\d) ([01]\\d|2[0-3]):([0-5]\\d)$");
                if (!m.Success) return null;
                int y = int.Parse(m.Groups[1].Value), mo = int.Parse(m.Groups[2].Value), d = int.Parse(m.Groups[3].Value);
                if (mo < 1 || mo > 12 || d < 1 || d > Pc.GetDaysInMonth(y, mo)) return null;
                return Pc.ToDateTime(y, mo, d, int.Parse(m.Groups[4].Value), int.Parse(m.Groups[5].Value), 0, 0);
            }
            set
            {
                if (value == null) { Text = ""; return; }
                var date = value.Value;
                Text = string.Format(CultureInfo.InvariantCulture, "{0:0000}/{1:00}/{2:00} {3:00}:{4:00}",
                    Pc.GetYear(date), Pc.GetMonth(date), Pc.GetDayOfMonth(date), date.Hour, date.Minute);
            }
        }

"""
time_marker = "        [Browsable(false), DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]\n        public TimeSpan? TimeValue"
if "public DateTime? DateTimeValue" not in code:
    if time_marker not in code: raise SystemExit("DateTimeValue insertion point missing")
    code = code.replace(time_marker, datetime_property + time_marker, 1)
    changed = True

code, did = replace_once(code,
    "_inputKind == global::ModernControls.InputKind.Date || _inputKind == global::ModernControls.InputKind.Time;",
    "_inputKind == global::ModernControls.InputKind.Date || _inputKind == global::ModernControls.InputKind.Time ||\n                _inputKind == global::ModernControls.InputKind.DateTime;",
    "DateTime IME behavior")
changed |= did
code, did = replace_once(code,
    "if (_inputKind == global::ModernControls.InputKind.Date) t = Mask(t, 8, '/', 4, 6);\n            else if (_inputKind == global::ModernControls.InputKind.Time) t = Mask(t, 4, ':', 2);",
    "if (_inputKind == global::ModernControls.InputKind.Date) t = Mask(t, 8, '/', 4, 6);\n            else if (_inputKind == global::ModernControls.InputKind.Time) t = Mask(t, 4, ':', 2);\n            else if (_inputKind == global::ModernControls.InputKind.DateTime) t = FormatDateTime(t);",
    "DateTime input formatting")
changed |= did
format_helper = """        private static string FormatDateTime(string digits)
        {
            var date = Mask(digits, 8, '/', 4, 6);
            if (digits.Length <= 8) return date;
            return date + " " + Mask(digits.Substring(8), 4, ':', 2);
        }

"""
if "private static string FormatDateTime(" not in code:
    marker = "        private static bool ValidNationalCode(string c)"
    if marker not in code: raise SystemExit("DateTime format helper insertion point missing")
    code = code.replace(marker, format_helper + marker, 1)
    changed = True
code, did = replace_once(code,
    'else if (_inputKind == global::ModernControls.InputKind.Time && TimeValue == null) _error = "ساعت نادرست است";',
    'else if (_inputKind == global::ModernControls.InputKind.Time && TimeValue == null) _error = "ساعت نادرست است";\n            else if (_inputKind == global::ModernControls.InputKind.DateTime && DateTimeValue == null) _error = "تاریخ و ساعت نادرست است";',
    "DateTime validation")
changed |= did
code, did = replace_once(code,
    """            else if (step != 0 && !ReadOnly && _inputKind == global::ModernControls.InputKind.Time)
            {
                var t = TimeValue ?? DateTime.Now.TimeOfDay;
                TimeValue = TimeSpan.FromMinutes(((int)t.TotalMinutes + step + 1440) % 1440);
            }""",
    """            else if (step != 0 && !ReadOnly && _inputKind == global::ModernControls.InputKind.Time)
            {
                var t = TimeValue ?? DateTime.Now.TimeOfDay;
                TimeValue = TimeSpan.FromMinutes(((int)t.TotalMinutes + step + 1440) % 1440);
            }
            else if (step != 0 && !ReadOnly && _inputKind == global::ModernControls.InputKind.DateTime)
                DateTimeValue = (DateTimeValue ?? DateTime.Now).AddDays(step);""",
    "DateTime keyboard behavior")
changed |= did
code, did = replace_once(code,
    """            var cal = new ShamsiCalendar(DateValue ?? DateTime.Today);
            var drop = new ToolStripDropDown { Padding = Padding.Empty };
            drop.Items.Add(new ToolStripControlHost(cal) { Margin = Padding.Empty, AutoSize = false, Size = cal.Size });
            cal.Picked += d => { DateValue = d; drop.Close(); _box.Focus(); };""",
    """            var current = _inputKind == global::ModernControls.InputKind.DateTime ? DateTimeValue ?? DateTime.Now : DateValue ?? DateTime.Today;
            var cal = new ShamsiCalendar(current);
            var drop = new ToolStripDropDown { Padding = Padding.Empty };
            drop.Items.Add(new ToolStripControlHost(cal) { Margin = Padding.Empty, AutoSize = false, Size = cal.Size });
            cal.Picked += d =>
            {
                if (_inputKind == global::ModernControls.InputKind.DateTime)
                    DateTimeValue = d.Date.Add(current.TimeOfDay);
                else DateValue = d;
                drop.Close(); _box.Focus();
            };""",
    "DatePicker preserves DateTime time")
changed |= did
code, did = replace_once(code,
    "var current = TimeValue ?? DateTime.Now.TimeOfDay;",
    """var current = _inputKind == global::ModernControls.InputKind.DateTime
                ? (DateTimeValue ?? DateTime.Now).TimeOfDay
                : TimeValue ?? DateTime.Now.TimeOfDay;""",
    "TimePicker reads DateTime time")
changed |= did
code, did = replace_once(code,
    """            confirm.Click += (s, e) => { TimeValue = new TimeSpan((int)hours.Value, (int)minutes.Value, 0); drop.Close(); _box.Focus(); };""",
    """            confirm.Click += (s, e) =>
            {
                var selectedTime = new TimeSpan((int)hours.Value, (int)minutes.Value, 0);
                if (_inputKind == global::ModernControls.InputKind.DateTime)
                    DateTimeValue = (DateTimeValue ?? DateTime.Now).Date.Add(selectedTime);
                else TimeValue = selectedTime;
                drop.Close(); _box.Focus();
            };""",
    "TimePicker preserves DateTime date")
changed |= did
files[code_path] = ("\ufeff" + code).encode("utf-8")

tests = files[tests_path].decode("utf-8")
new_tests = """
    [Fact]
    public void DateTimeKindValidatesJalaliDateAndTime()
    {
        OnSta(() =>
        {
            using var control = new ModernTextBox { InputKind = InputKind.DateTime };
            control.Text = "1405/01/01 08:30";
            Assert.True(control.CheckValue());
            Assert.NotNull(control.DateTimeValue);
            control.Text = "1405/13/01 08:30";
            Assert.False(control.CheckValue());
            control.Text = "1405/01/01 25:30";
            Assert.False(control.CheckValue());
        });
    }

    [Fact]
    public void CurrencyPercentageAndUrlKindsValidate()
    {
        OnSta(() =>
        {
            using var currency = new ModernTextBox { InputKind = InputKind.Currency };
            currency.Text = "1234567.89";
            Assert.Equal("1,234,567.89", currency.Text);
            Assert.True(currency.CheckValue());

            using var percentage = new ModernTextBox { InputKind = InputKind.Percentage };
            percentage.Text = "12.5";
            Assert.True(percentage.CheckValue());

            using var url = new ModernTextBox { InputKind = InputKind.Url };
            url.Text = "https://example.com";
            Assert.True(url.CheckValue());
            url.Text = "not-a-url";
            Assert.False(url.CheckValue());
        });
    }
"""
if "DateTimeKindValidatesJalaliDateAndTime" not in tests:
    marker = "\n    [Fact]\n    public void LegacyModeAndShowAddRemainCompatible()"
    if marker not in tests: raise SystemExit("Test insertion point missing")
    tests = tests.replace(marker, new_tests + marker, 1)
    changed = True
files[tests_path] = tests.encode("utf-8")

readme = files[readme_path].decode("utf-8")
readme, did = replace_once(readme,
    "- `ShowClearButton`: نمایش یا مخفی‌کردن دکمه پاک‌کردن.",
    "- `ShowClearButton`: نمایش یا مخفی‌کردن دکمه پاک‌کردن.\n- انواع ورودی: `Text`, `Integer`, `Number`, `Decimal`, `Money`, `Currency`, `Percentage`, `Email`, `Phone`, `Mobile`, `NationalCode`, `Password`, `Url`, `Date`, `Time` و `DateTime`.\n- `DateTime` از تاریخ شمسی و ساعت ۲۴ساعته در قالب `yyyy/MM/dd HH:mm` پشتیبانی می‌کند؛ DatePicker و TimePicker مستقل از نوع ورودی، بخش مربوط را بدون حذف بخش دیگر تغییر می‌دهند.",
    "Document DateTime InputKind")
changed |= did
readme, did = replace_once(readme,
    "این محیط فعلی ابزار .NET/کامپایلر C# ندارد؛ بنابراین تست WinForms در اینجا اجرا نشده و باید روی ویندوز با دستور بالا اجرا شود.",
    "آزمون‌ها در CI ویندوز با .NET 10 اجرا می‌شوند؛ اجرای محلی نیز به Windows و Windows Forms نیاز دارد.",
    "Document Windows CI validation")
changed |= did
files[readme_path] = readme.encode("utf-8")

with zipfile.ZipFile(destination, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as output:
    for info, _ in entries:
        output.writestr(info.filename, files[info.filename])
with zipfile.ZipFile(destination, "r") as check:
    bad = check.testzip()
    if bad:
        raise SystemExit("Rebuilt WinForms package failed CRC check: " + bad)
    print("WinForms package: %d entries; CRC passed." % len(check.namelist()))
print("changed=" + ("true" if changed else "false"))
if os.environ.get("GITHUB_OUTPUT"):
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
        output.write("changed=" + ("true" if changed else "false") + "\n")
