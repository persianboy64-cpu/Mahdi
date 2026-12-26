# کتابخانه مستقل کنترل‌های آریا

وضعیت: S2.4 ـ کتابخانه مرورگری مستقل؛ تغییر قرارداد عمومی یا رفتار کنترل‌ها نیازمند تأیید مالک پروژه است.

## استفاده
این مجموعه برای مرورگر و WebView2 است؛ کنترل بومی WPF یا بسته NuGet نیست. فایل‌های controls.css و controls-extended.css به‌همراه core.js، text.js، combo.js، listbox.js، date.js، time.js، button.js، checkbox.js، radio.js، file.js و در پایان standalone.js را از همین پوشه سرو کنید. نیازی به modern-controls-v2.js، arya-app-core.js، API آریا یا دیتابیس آریا نیست.

ترتیب بارگذاری: core، ماژول‌های کنترل، سپس standalone.js.

## API عمومی
AryaControls.refresh()، AryaControls.modules()، AryaControls.validate(element)، AryaControls.configureDate(adapter)، AryaControls.configureLists(provider) و AryaControls.text.init/get/set/destroy.

## DatePicker مستقل
DatePicker بدون Adapter خارجی و بدون وابستگی به Intl یا API تقویم مرورگر کار می‌کند: الگوریتم تبدیل شمسی/میلادی، تشخیص کبیسه، اعتبارسنجی روزهای ماه، نمایش ماه‌های فارسی، هفته با شروع شنبه، انتخاب روز، جابه‌جایی ماه، امروز، پاک‌کردن و افزایش/کاهش یک‌روزه همگی در خود ماژول date.js پیاده‌سازی شده‌اند. فقط قابلیت‌های پایه JavaScript و DOM مرورگر برای نمایش و تعامل رابط لازم است؛ هیچ موتور یا سرویس تقویم مرورگر فراخوانی نمی‌شود.

برای اتصال اختیاری به موتور تقویم میزبان می‌توان AryaControls.configureDate(adapter) را فراخوانی کرد. قرارداد Adapter شامل parse(text)، format(canonical) و commit(input) است؛ parse مقدار canonical یا null برمی‌گرداند، format مقدار نمایشی می‌سازد و commit ورودی را اعتبارسنجی و فیلد مخفی متناظر با data-date-value را به‌روزرسانی می‌کند. متد step(input, delta) اختیاری است. اگر Adapter تنظیم نشود، پیاده‌سازی داخلی به‌صورت کامل استفاده می‌شود.

## List Provider
ComboBox و ListBox بدون Provider نیز گزینه‌های HTML را جستجو و انتخاب می‌کنند. برای عملیات مدیریتی Provider اختیاری باید load(key) و در صورت نیاز add، edit، remove، restore، canManage و error را ارائه کند. هر ردیف دست‌کم value و label دارد؛ کلید از data-arya-list خوانده می‌شود.

## پوسته
رنگ‌ها از متغیرهای CSS شامل --arya-control-bg، --arya-control-ink، --arya-control-border، --arya-control-soft، --arya-control-muted و --arya-control-accent قابل تنظیم‌اند. این متغیرها را روی root یا wrapper میزبان قرار دهید. برای راست‌به‌چپ dir=rtl تنظیم شود.

نمونه مستقل: IRP-V1/e2e/standalone-controls.html؛ در این نمونه DatePicker بدون تنظیم Adapter اجرا می‌شود.
