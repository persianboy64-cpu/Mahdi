# کتابخانه مستقل کنترل‌های آریا

وضعیت: S2.4 ـ کتابخانه مرورگری مستقل؛ تغییر قرارداد عمومی یا رفتار کنترل‌ها نیازمند تأیید مالک پروژه است.

## استفاده
این مجموعه برای مرورگر و WebView2 است؛ کنترل بومی WPF یا بسته NuGet نیست. فایل‌های controls.css و controls-extended.css به‌همراه core.js، text.js، combo.js، listbox.js، date.js، time.js، button.js، checkbox.js، radio.js، file.js و در پایان standalone.js را از همین پوشه سرو کنید. نیازی به modern-controls-v2.js، arya-app-core.js، API آریا یا دیتابیس آریا نیست.

ترتیب بارگذاری: core، ماژول‌های کنترل، سپس standalone.js.

## API عمومی
AryaControls.refresh()، AryaControls.modules()، AryaControls.validate(element)، AryaControls.configureDate(adapter)، AryaControls.configureLists(provider) و AryaControls.text.init/get/set/destroy.

## Date Adapter
میزبان باید parse(text)، format(canonical) و commit(input) را ارائه کند. parse مقدار canonical یا null برمی‌گرداند؛ format مقدار نمایشی می‌سازد؛ commit ورودی را اعتبارسنجی و در صورت نیاز فیلد مخفی متناظر با data-date-value را به‌روزرسانی می‌کند و boolean برمی‌گرداند. step(input, delta) اختیاری است.

## List Provider
ComboBox و ListBox بدون Provider نیز گزینه‌های HTML را جستجو و انتخاب می‌کنند. برای عملیات مدیریتی Provider اختیاری باید load(key) و در صورت نیاز add، edit، remove، restore، canManage و error را ارائه کند. هر ردیف دست‌کم value و label دارد؛ کلید از data-arya-list خوانده می‌شود.

## پوسته
رنگ‌ها از متغیرهای CSS شامل --arya-control-bg، --arya-control-ink، --arya-control-border، --arya-control-soft، --arya-control-muted و --arya-control-accent قابل تنظیم‌اند. این متغیرها را روی root یا wrapper میزبان قرار دهید. برای راست‌به‌چپ dir=rtl تنظیم شود.

نمونه مستقل: IRP-V1/e2e/standalone-controls.html. Adapter تقویم نمونه فقط برای نمایش قرارداد است؛ در پروژه واقعی موتور معتبر تقویم میزبان را تزریق کنید.
