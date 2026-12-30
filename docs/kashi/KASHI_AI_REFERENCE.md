# KASHI_AI_REFERENCE (machine-oriented; audience: AI agents)
SRC=third_party/kashi  UPSTREAM=github.com/Sepantapouya/Kashi@37fc47f9  LICENSE=MIT (keep third_party/kashi/LICENSE)
GENERATED from apps/docs/src/data/elements.ts + packages/elements/dist/manifest.json + built packages. Do not hand-edit; regenerate. Behavior NOT verified control-by-control: before relying on a feature, read SRC/packages/elements/src/<module>.ts

## RULES
R1 never edit third_party/**
R2 customizations only in IRP-V1/src/IRP.Api/wwwroot/arya/ via public attributes/properties/events/CSS tokens; never patch shadow/internal DOM without noting it
R3 runtime offline: no CDN/network; ship built assets under wwwroot/vendor/kashi/
R4 app does NOT use Kashi yet (status at generation)

## BUILD (from SRC)
npm ci --ignore-scripts && for p in tokens persian schemas bank-logos icons css elements: npm run build -w @kashi-ui/$p
ARTIFACTS: packages/elements/dist/{index.js (registers all),<module>.js,cdn/}  packages/css/dist/{kashi.css,kashi.nofont.css,tokens.css,components/,fonts/}
SINGLE_FILE: bundle packages/elements/dist/index.js with esbuild --bundle --format=iife
THEME: <html data-theme="light|dark">; override --k-* tokens
FORMS: fields with name submit raw value (ASCII digits); invalid value blocks submit

## ARYA_REQUIREMENTS (owner; gap status unverified)
field h=40px, adornment btn 30x30, gap 4px; main action RIGHT, clear LEFT; one button source. date quick entry "1"->day of current y/m, "1/1"->current y, "1/1/05"->1405/01/01. time HH:MM:SS. combo add/edit/delete in list. grid: per-column filter (date tree year>month>day, ready ranges), multi-column sort, inline add/edit/delete, fullscreen. keyword search did not find in Kashi: column filter, multi-sort, fullscreen, combo edit/delete

## @kashi-ui/persian exports
BANK_NAMES_EN BILL_SERVICE_NAMES BILL_SERVICE_NAMES_EN CITIES EMOJI_CATEGORIES EMPTY_ADDRESS FILTER_OPERATORS FILTER_SYMBOLS IRAN_FIXED_HOLIDAYS IRAN_FIXED_HOLIDAYS_EN IRAN_LUNAR_HOLIDAYS IRAN_LUNAR_HOLIDAY_YEARS JALALI_MONTHS JALALI_MONTHS_EN LOGICAL_VALUE_PROPERTIES OPERATOR_NAMES_EN PLATE_LETTERS PROVINCES RecorderError ScannerError SheetError WEEKDAYS WEEKDAYS_EN WEEKDAYS_SHORT WEEKDAYS_SHORT_EN aggregate audioPeaks bankName barcodeLayout barcodeSvg billService checkImportCell checkImportRows claimPlayback coerceRuleValue countActiveFilterRules countFilterRules createFilterRule decodeBarcode decodeText defaultWeekHours describeFilter diffHunks diffLines diffStats eanCheckDigit economicCodeType emojiList emptyFilter enMessages encodeBarcode faActivityRings faAddress faAlert faAnnouncement faAppointment faApproval faAudio faAvatar faBankCard faBanner faBarcode faBill faBreadcrumb faBusinessHours faCalendar faCarousel faCascader faChart faChat faCity faCodeBlock faColorPicker faCombobox faCommand faCommon faComposer faContextMenu faCopy faCountdown faCropper faDataImport faDatePicker faDateRange faDateTime faDescriptionList faDiff faEmoji faEmpty faEventCalendar faFeedback faFileUpload faFilter faForm faGantt faGauge faGroup faHeatmap faInfinite faInfoLabel faInlineEdit faInput faInvalid faInvoice faIranMap faJson faKanban faKeyboardFix faLightbox faLink faList faMention faMessages faMeter faMoney faMonthPicker faMultiSelect faNavbar faNavigationBar faNotifications faNumberInput faOrgChart faOtp faOverflow faPagination faPassword faPersianInput faPivot faPlate faPriceRange faPricing faProduct faProvince faQr faRating faReasoning faReceipt faRecorder faResult faRichText faScanner faScheduler faSearchSuggest faSheet faSideNav faSignature faSiteFooter faSlider faSortable faSources faSplitButton faSplitter faStat faStepper faStreaming faSwatch faTable faTagInput faTaxCode faTextFix faTimePicker faToast faToc faToolCall faTour faTransfer faTreeSelect faVirtualList faWheel filterId findBidiControls fiscalYearOf fiscalYearRange fixKeyboardLayout fixPersianText formatAddress formatCardNumber formatDuration formatFilterValue formatIban formatJalali formatLandline formatMobile formatMoney formatNumber formatPlate formatPostalCode formatRelative formatSayad formatTime fromISODate getBankByCard getBankByIban getCities getCityProvinces getIranHoliday getIranHolidays getLandlineProvince getMessages getMobileOperator groupRows guessImportColumns hasPersianText ibanDigits importErrorText importSamples importText invalidRanges isFilterGroup isFilterRuleComplete isLeapJalaliYear isOpenAt isValidBillId isValidCardNumber isValidEconomicCode isValidIban isValidJalaliDate isValidLandline isValidLegalId isValidMobile isValidNationalId isValidPaymentId isValidPlate isValidPostalCode isValidSayad isValidTaxId jalaliMonthLength jalaliMonthRange jalaliRangePresets jalaliSeason jalaliWeekday lintPersianText logicalProperty logicalTailwindClass logicalValue looksLikeWrongLayout matchFilter matchRange normalizeFilter normalizeForSearch normalizeLandline normalizeMobile normalizePersian normalizeTaxId numberToWords onlyDigits operatorArity operatorName operatorsFor parseBill parseCsv parseJalali parseNumber parseTime persianFilter persianMatch pickImportCells pivot plateColor plateLetterFromKey plateLetterLabel plateType readDuration readSheet readXlsx reducePeaks rialToToman safeUrl scanImage searchEmoji searchSkeleton seasonRange siteName splitSheet splitTailwindClass startRecorder startScanner summarizeHours toEnDigits toFaDigits toGregorian toISODate toJalali toXlsx tomanToRial

## CSS tokens (tokens.css)
--k-activity-size-default --k-alert-padding-sm --k-anar-100 --k-anar-200 --k-anar-300 --k-anar-400 --k-anar-50 --k-anar-500 --k-anar-600 --k-anar-700 --k-anar-800 --k-anar-900 --k-anar-950 --k-approval-padding-default --k-appt-day-width-default --k-appt-time-width-default --k-audio-play-size-default --k-audio-wave-height-default --k-avatar-size-2xl --k-avatar-size-lg --k-avatar-size-md --k-avatar-size-sm --k-avatar-size-xl --k-avatar-size-xs --k-backdrop --k-badge-padding-default --k-bankcard-width-default --k-bg-active --k-bg-brand --k-bg-brand-hover --k-bg-brand-subtle --k-bg-elevated --k-bg-error --k-bg-error-hover --k-bg-error-subtle --k-bg-hover --k-bg-info-subtle --k-bg-muted --k-bg-primary --k-bg-raised --k-bg-secondary --k-bg-success-subtle --k-bg-tertiary --k-bg-warning-subtle --k-border-brand --k-border-control --k-border-error --k-border-input --k-border-primary --k-border-secondary --k-brand-100 --k-brand-200 --k-brand-300 --k-brand-400 --k-brand-50 --k-brand-500 --k-brand-600 --k-brand-700 --k-brand-800 --k-brand-900 --k-brand-950 --k-breadcrumb-max-item-default --k-breakpoint-2xl --k-breakpoint-lg --k-breakpoint-md --k-breakpoint-sm --k-breakpoint-xl --k-breakpoint-xs --k-carousel-thumb-size-default --k-cascader-column-width-default --k-cascader-height-default --k-chart-1 --k-chart-2 --k-chart-3 --k-chart-4 --k-chart-5 --k-chart-6 --k-chart-7 --k-chart-8 --k-chart-div-1 --k-chart-div-2 --k-chart-div-3 --k-chart-div-4 --k-chart-div-5 --k-chart-div-6 --k-chart-div-7 --k-chart-height-md --k-chart-height-skeleton --k-chart-seq-1 --k-chart-seq-2 --k-chart-seq-3 --k-chart-seq-4 --k-chart-seq-5 --k-chat-height-default --k-check-line-height-default --k-checkbox-radius-default --k-checkbox-size-lg --k-checkbox-size-md --k-clock-size-default --k-control-action-icon-size --k-control-calendar-day --k-control-field-gap --k-control-height-lg --k-control-height-md --k-control-height-sm --k-control-height-xl --k-control-height-xs --k-control-icon-size --k-control-padding-x-lg --k-control-padding-x-md --k-control-padding-x-sm --k-control-padding-x-xl --k-control-padding-x-xs --k-control-ring-width --k-control-surface-padding-lg --k-control-surface-padding-md --k-control-surface-padding-sm --k-cropper-height-default --k-density --k-dialog-icon-default --k-dialog-size-lg --k-dialog-size-sm --k-dialog-width-lg --k-dialog-width-md --k-diff-gutter-default --k-diff-max-height-default --k-dl-label-width-default --k-drawer-size-lg --k-drawer-size-sm --k-drawer-width-default --k-duration-fast --k-duration-normal --k-duration-slow --k-ease-emphasized --k-ease-exit --k-ease-spring --k-ease-standard --k-emoji-cell-default --k-emoji-height-default --k-emoji-width-default --k-empty-icon-lg --k-empty-icon-md --k-empty-icon-sm --k-empty-max-width-lg --k-empty-max-width-md --k-empty-ring-gap-default --k-empty-rings-default --k-evcal-day-height-default --k-evcal-hour-default --k-fab-offset-default --k-fab-size-lg --k-fab-size-md --k-fab-size-sm --k-filter-field-width-default --k-filter-indent-default --k-filter-operator-width-default --k-firoozeh-100 --k-firoozeh-200 --k-firoozeh-300 --k-firoozeh-400 --k-firoozeh-50 --k-firoozeh-500 --k-firoozeh-600 --k-firoozeh-700 --k-firoozeh-800 --k-firoozeh-900 --k-firoozeh-950 --k-font-display --k-font-mono --k-font-sans --k-footer-max-default --k-gantt-day-default --k-gantt-label-width-default --k-gantt-row-default --k-gauge-width-lg --k-gauge-width-md --k-gauge-width-sm --k-heatmap-cell-default --k-highlight --k-hovercard-width-default --k-json-indent-default --k-json-max-height-default --k-lajvard-100 --k-lajvard-200 --k-lajvard-300 --k-lajvard-400 --k-lajvard-50 --k-lajvard-500 --k-lajvard-600 --k-lajvard-700 --k-lajvard-800 --k-lajvard-900 --k-lajvard-950 --k-leading-cozy --k-leading-none --k-leading-normal --k-leading-relaxed --k-leading-snug --k-leading-tight --k-list-action-width-default --k-list-row-height-default --k-listbox-max-height-default --k-mention-width-default --k-menu-max-height-default --k-menu-min-width-default --k-monthpicker-width-default --k-navbar-height-floating --k-navbar-height-md --k-navbar-max-width-floating --k-navbar-max-width-md --k-navigation-height-default --k-navigation-max-width-default --k-nemoodar-1 --k-nemoodar-101 --k-nemoodar-102 --k-nemoodar-103 --k-nemoodar-104 --k-nemoodar-105 --k-nemoodar-106 --k-nemoodar-107 --k-nemoodar-108 --k-nemoodar-2 --k-nemoodar-3 --k-nemoodar-4 --k-nemoodar-5 --k-nemoodar-6 --k-nemoodar-7 --k-nemoodar-8 --k-notif-height-default --k-org-card-width-default --k-org-gap-default --k-org-level-gap-default --k-otp-size-md --k-otp-size-sm --k-pagination-size-default --k-pesteh-100 --k-pesteh-200 --k-pesteh-300 --k-pesteh-400 --k-pesteh-50 --k-pesteh-500 --k-pesteh-600 --k-pesteh-700 --k-pesteh-800 --k-pesteh-900 --k-pesteh-950 --k-plate-height-default --k-popover-width-default --k-pricing-min-default --k-pricing-padding-default --k-product-media-default --k-product-min-default --k-progress-height-default --k-progress-ring-size-lg --k-progress-ring-size-md --k-progress-ring-size-sm --k-radio-size-default --k-radius-2xl --k-radius-control --k-radius-factor --k-radius-full --k-radius-lg --k-radius-md --k-radius-none --k-radius-sm --k-radius-surface --k-radius-xl --k-rating-size-lg --k-rating-size-md --k-rating-size-sm --k-result-icon-default --k-result-max-width-default --k-ring-brand --k-ring-error --k-rte-max-height-default --k-scanner-height-default --k-sched-height-default --k-segmented-inset-default --k-shab-0 --k-shab-100 --k-shab-1000 --k-shab-1050 --k-shab-1100 --k-shab-200 --k-shab-300 --k-shab-400 --k-shab-450 --k-shab-50 --k-shab-500 --k-shab-550 --k-shab-600 --k-shab-700 --k-shab-800 --k-shab-825 --k-shab-850 --k-shab-900 --k-shab-910 --k-shab-920 --k-shab-925 --k-shab-935 --k-shab-950 --k-shab-975 --k-shab-985 --k-shadow-2xl --k-shadow-lg --k-shadow-md --k-shadow-skeuomorphic --k-shadow-sm --k-shadow-xl --k-shadow-xs --k-sheet-height-default --k-sidenav-item-height-default --k-sidenav-width-default --k-signature-height-default --k-sources-card-width-default --k-space-0 --k-space-0_5 --k-space-1 --k-space-10 --k-space-12 --k-space-16 --k-space-1_5 --k-space-2 --k-space-20 --k-space-24 --k-space-2_5 --k-space-3 --k-space-4 --k-space-5 --k-space-6 --k-space-8 --k-space-px --k-step-size-default --k-swatch-size-lg --k-swatch-size-md --k-swatch-size-sm --k-switch-height-lg --k-switch-height-md --k-switch-height-sm --k-switch-width-lg --k-switch-width-md --k-switch-width-sm --k-tab-radius-default --k-tabs-list-width-default --k-testimonial-padding-default --k-text-2xl --k-text-3xl --k-text-4xl --k-text-5xl --k-text-6xl --k-text-brand --k-text-error --k-text-info --k-text-lg --k-text-md --k-text-on-brand --k-text-on-error --k-text-primary --k-text-quaternary --k-text-scale --k-text-secondary --k-text-sm --k-text-success --k-text-tertiary --k-text-warning --k-text-xl --k-text-xs --k-toast-width-default --k-toc-indent-default --k-toc-width-default --k-toggle-size-md --k-toggle-size-sm --k-tool-max-height-default --k-tooltip-max-width-default --k-transfer-height-default --k-tree-indent-default --k-tree-row-height-default --k-type-body-family --k-type-body-leading --k-type-body-size --k-type-body-sm-family --k-type-body-sm-leading --k-type-body-sm-size --k-type-body-sm-weight --k-type-body-weight --k-type-button-family --k-type-button-leading --k-type-button-size --k-type-button-weight --k-type-caption-family --k-type-caption-leading --k-type-caption-size --k-type-caption-weight --k-type-heading-family --k-type-heading-leading --k-type-heading-size --k-type-heading-weight --k-type-hint-family --k-type-hint-leading --k-type-hint-size --k-type-hint-weight --k-type-label-family --k-type-label-leading --k-type-label-size --k-type-label-weight --k-type-mono-family --k-type-mono-leading --k-type-mono-size --k-type-mono-weight --k-type-title-family --k-type-title-leading --k-type-title-size --k-type-title-weight --k-vlist-height-default --k-weight-black --k-weight-bold --k-weight-light --k-weight-medium --k-weight-regular --k-weight-semibold --k-wheel-column-width-default --k-wheel-item-height-default --k-z-base --k-z-dropdown --k-z-modal --k-z-overlay --k-z-raised --k-z-sticky --k-z-toast --k-zafaran-100 --k-zafaran-200 --k-zafaran-300 --k-zafaran-400 --k-zafaran-50 --k-zafaran-500 --k-zafaran-600 --k-zafaran-700 --k-zafaran-800 --k-zafaran-900 --k-zafaran-950

## CODING_GUIDE

### A. Kashi official rules (CONTRIBUTING.md) — apply to Arya code too
K1 logical CSS only (margin-inline-start, inset-inline-end); direction via :dir(rtl)
K2 semantic tokens only (--k-bg-primary, --k-text-secondary…), no hardcoded colors
K3 every tunable value = CSS var --k-{component}-{property} with default
K4 no UI strings in code (upstream: packages/persian/src/messages.ts, fa+en)
K5 WCAG 2.2 AA: native element where possible, full keyboard, visible focus, prefers-reduced-motion, forced-colors
K6 motion via --k-duration-* / --k-ease-*
K7 no removal/rename of prop, class, event in minor versions

### B. Arya project conventions (owner project, not upstream)
A1 location: IRP-V1/src/IRP.Api/wwwroot/arya/{arya-<name>.js, arya.css}; one component per file; tag arya-<name>
A2 extend by COMPOSITION (wrap a kashi-* element); do not subclass or reach into internals
A3 public contract: attributes in, .value property, events arya-*; app code imports arya-* only, never kashi-* directly
A4 data via injected provider {list,add,update,remove}; no fetch inside components; missing method -> hide action
A5 sizes/placement in arya.css only: --arya-field-height:40px --arya-btn-size:30px --arya-btn-gap:4px
A6 no inline styles/handlers; textContent not innerHTML for data; server enforces authorization
A7 each component: browser test (390+1280, light/dark, keyboard, zero console errors) before use
A8 UTF-8, RTL, raw values in ASCII digits

### C. Wrapper pattern
```js
class AryaField extends HTMLElement {
  connectedCallback() {
    if (this.input) return;               // moves must not rebuild
    this.input = document.createElement("kashi-price");
    for (const a of ["label", "name", "value"]) if (this.hasAttribute(a)) this.input.setAttribute(a, this.getAttribute(a));
    this.input.addEventListener("kashi-change", () =>
      this.dispatchEvent(new CustomEvent("arya-change", { bubbles: true, detail: { value: this.value } })));
    this.append(this.input);
  }
  get value() { return this.input?.value ?? this.getAttribute("value") ?? ""; }
  set value(v) { this.input ? (this.input.value = v) : this.setAttribute("value", v); }
}
customElements.define("arya-field", AryaField);
```

### D. Upstream repo layout
packages/{tokens(src/tokens.js),css(src/components/<name>.css),elements(src/<module>.ts),persian,icons,react,vue,svelte,mcp}; tests: packages/*/test, tests/visual; Node >=22

## ENTRIES
format: attr=name{values}[default]:desc(fa)

### input
tags=kashi-national-id,kashi-mobile,kashi-card-number,kashi-iban,kashi-price,kashi-postal-code,kashi-landline,kashi-legal-id,kashi-time-input,kashi-plate-input,kashi-sayad,kashi-economic-code,kashi-tax-id,kashi-bill-id,kashi-payment-id
import=@kashi-ui/elements/inputs.js src=packages/elements/src/inputs.ts
note: هر فیلد با `name` مقدار خام را با ارقام انگلیسی ارسال می‌کند و مقدار نامعتبر جلوی ارسال فرم را می‌گیرد.
use kashi-national-id: کد ملی، ۱۰ رقم با بررسی رقم کنترل
use kashi-legal-id: شناسهٔ ملی شرکت، ۱۱ رقم
use kashi-mobile: موبایل؛ +98 را به ۰۹ تبدیل می‌کند و اپراتور را نشان می‌دهد
use kashi-landline: تلفن ثابت با نام استان از روی پیش‌شماره
use kashi-card-number: شمارهٔ کارت با نام و لوگوی بانک و بررسی Luhn
use kashi-iban: شبا با IR خودکار و نام بانک؛ ارقام لاتین
use kashi-postal-code: کد پستی ۱۰ رقمی با قالب ۱۲۳۴۵-۶۷۸۹۰
use kashi-price: مبلغ با جداکنندهٔ هزارگان و مبلغ به حروف زیر فیلد
use kashi-time-input: ساعت ۲۴ساعته؛ ↑↓ با گام step دقیقه، min و max؛ بخش npm: forms.js
use kashi-plate-input: پلاک خودرو در چهار بخش؛ با name فیلدهای name_first، name_letter، name_middle و name_region؛ بخش npm: forms.js
use kashi-sayad: شناسهٔ صیادی چک، ۱۶ رقم در گروه‌های چهارتایی
use kashi-economic-code: کد اقتصادی؛ کد ملی، شناسهٔ ملی یا کد ۱۲ رقمی قدیمی، با نوع کنار فیلد
use kashi-tax-id: شمارهٔ مالیاتی فاکتور در سامانهٔ مودیان، ۲۲ نویسهٔ لاتین با حروف بزرگ خودکار
use kashi-bill-id: شناسهٔ قبض با رقم کنترل و نوع قبض (آب، برق، گاز…) کنار فیلد
use kashi-payment-id: شناسهٔ پرداخت با هر دو رقم کنترل و مبلغ کنار فیلد؛ ویژگی `bill-id` و `unit`
```html
<kashi-national-id name="national_id" required></kashi-national-id>
<kashi-mobile name="mobile"></kashi-mobile>
<kashi-card-number name="card"></kashi-card-number>
<kashi-price name="amount" max="50000000"></kashi-price>
```
attr=label{متن}[نام فارسی فیلد]:برچسب بالای فیلد؛ بدون آن aria-label بدهید
attr=name{متن}[]:نام فیلد در فرم HTML؛ مقدار خام ارسال می‌شود
attr=value{متن}[]:مقدار اولیه
attr=hint{متن}[]:راهنمای زیر فیلد
attr=error{متن}[]:خطای دلخواه، مثلاً از اعتبارسنجی سرور
attr=required / disabled{بولی}[]:مثل input معمولی
attr=digits{fa | latin}[fa (شبا: latin)]:خط ارقام نمایشی
attr=invalid-message{متن}[]:پیام خطای دلخواه برای مقدار نامعتبر
attr=show-meta{false}[]:پنهان کردن نام بانک، اپراتور یا استان
attr=bank-logo{false}[]:کارت و شبا: بدون لوگوی بانک
attr=unit / min / max / show-words{}[تومان]:فقط مبلغ: واحد، محدوده و نمایش به حروف
attr=bill-id / unit{شناسهٔ قبض / rial | toman}[/ toman]:فقط شناسهٔ پرداخت: شناسهٔ قبض همان پرداخت و واحد مبلغ
api=kashi-change:با هر تغییر؛ detail: { value, valid } و برای موبایل operator، کارت و شبا bank، تلفن ثابت province، کد اقتصادی type، شناسهٔ قبض service و شناسهٔ پرداخت info
api=element.value / element.valid:مقدار خام و معتبر بودن؛ مبلغ element.valueAsNumber هم دارد
<kashi-national-id> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-mobile> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-card-number> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-iban> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-price> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo,unit,min,max,show-words] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta,show-words]
<kashi-postal-code> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-landline> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-legal-id> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-time-input> attrs=[label,hint,error,value,min,max,step,digits,required,disabled,name,placeholder,aria-label] props=[value] model=value events=[kashi-change]
<kashi-plate-input> attrs=[label,hint,error,name,disabled,value] props=[value] model=value events=[kashi-change]
<kashi-sayad> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-economic-code> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-tax-id> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-bill-id> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]
<kashi-payment-id> attrs=[label,hint,error,placeholder,required,disabled,readonly,digits,invalid-message,name,value,size,aria-label,show-meta,bank-logo,bill-id,unit] props=[value] model=value events=[kashi-change] onByDefault=[bank-logo,show-meta]

### date-picker
tags=kashi-date-picker,kashi-calendar
import=@kashi-ui/elements/calendar.js src=packages/elements/src/calendar.ts
note: تاریخ میلادی به شکل `YYYY-MM-DD` در فرم ارسال می‌شود؛ تقویم تنها با `<kashi-calendar>`.
```html
<kashi-date-picker label="تاریخ تحویل" name="delivery" holidays></kashi-date-picker>
```
attr=label{متن}[نام فارسی فیلد]:برچسب بالای فیلد؛ بدون آن aria-label بدهید
attr=name{متن}[]:نام فیلد در فرم HTML؛ مقدار خام ارسال می‌شود
attr=value{متن}[]:مقدار اولیه
attr=hint{متن}[]:راهنمای زیر فیلد
attr=error{متن}[]:خطای دلخواه، مثلاً از اعتبارسنجی سرور
attr=required / disabled{بولی}[]:مثل input معمولی
attr=min / max{2026-03-21 یا 1405/01/01}[]:کمترین و بیشترین تاریخ
attr=holidays{بولی}[]:جمعه‌ها و تعطیلات رسمی شمسی و قمری در تقویم
attr=digits{fa | latin}[fa]:خط ارقام
attr=invalid-message{متن}[]:پیام تاریخ نامعتبر
api=kashi-change:detail: { value: "2026-03-21", date: Date }
api=element.date / element.value:تاریخ به‌شکل Date یا YYYY-MM-DD
api=element.isDateDisabled:تابعی برای غیرفعال کردن روزها، مثل (d) => d.getDay() === 5
api=element.open() / close():باز و بستن تقویم
<kashi-date-picker> attrs=[label,hint,error,required,disabled,value,min,max,digits,holidays,name,placeholder,open-label,today-label,invalid-message,aria-label] props=[date,value] model=value events=[kashi-change]
<kashi-calendar> attrs=[value,min,max,digits,holidays,label,today-label,name] props=[date,range,value] model=value events=[kashi-change]

### otp
tags=kashi-otp
import=@kashi-ui/elements/fields.js src=packages/elements/src/fields.ts
```html
<kashi-otp label="کد ارسال‌شده" length="6" group-after="3" name="code"></kashi-otp>
```
attr=length{عدد}[6]:تعداد رقم
attr=group-after{عدد}[]:خط فاصله پس از این تعداد رقم
attr=label / name / value / hint / error{متن}[]:مثل بقیهٔ فیلدها
attr=size{sm}[]:کوچک‌تر
attr=digits{fa | latin}[fa]:خط ارقام
api=kashi-change:detail: { value }
api=kashi-complete:وقتی همهٔ رقم‌ها وارد شد؛ detail: { value }
<kashi-otp> attrs=[label,hint,error,length,digits,group-after,size,disabled,name,value,aria-label] props=[value] model=value events=[kashi-change]

### countdown
tags=kashi-countdown
import=@kashi-ui/elements/display.js src=packages/elements/src/display.ts
```html
<kashi-countdown seconds="120" label="ارسال دوباره"></kashi-countdown>
<kashi-countdown seconds="93784" variant="blocks"></kashi-countdown>
```
attr=seconds{عدد}[]:مدت از لحظهٔ نمایش
attr=to{تاریخ ISO}[]:یا زمان پایان
attr=variant{blocks}[]:کادرهای روز، ساعت، دقیقه و ثانیه
attr=label{متن}[]:نام برای صفحه‌خوان
attr=digits{fa | latin}[fa]:خط ارقام
attr=warn-at{عدد}[]:ثانیه‌های آخر با رنگ هشدار
api=kashi-complete:در پایان شمارش
api=element.restart():شروع دوباره، مثلاً پس از ارسال دوبارهٔ کد
api=element.remaining:ثانیه‌های باقی‌مانده
<kashi-countdown> attrs=[to,seconds,variant,digits,label,warn-at]

### province
tags=kashi-province-select,kashi-city-select
import=@kashi-ui/elements/combobox.js src=packages/elements/src/combobox.ts
note: استان با نام مرکزش هم پیدا می‌شود؛ شهر بدون `province` همهٔ شهرهای ایران را با نام استان نشان می‌دهد.
use kashi-province-select: ۳۱ استان با جستجو
use kashi-city-select: ۱۲۷۸ شهر؛ با province فقط شهرهای همان استان
```html
<kashi-province-select name="province"></kashi-province-select>
<kashi-city-select name="city"></kashi-city-select>
```
attr=label{متن}[نام فارسی فیلد]:برچسب بالای فیلد؛ بدون آن aria-label بدهید
attr=name{متن}[]:نام فیلد در فرم HTML؛ مقدار خام ارسال می‌شود
attr=value{متن}[]:مقدار اولیه
attr=hint{متن}[]:راهنمای زیر فیلد
attr=error{متن}[]:خطای دلخواه، مثلاً از اعتبارسنجی سرور
attr=required / disabled{بولی}[]:مثل input معمولی
attr=placeholder{متن}[]:متن خالی فیلد
attr=show-capital{false}[]:استان: بدون نام مرکز استان زیر گزینه‌ها
attr=province{نام استان}[]:شهر: فقط شهرهای این استان
attr=allow-custom{false}[]:شهر: نپذیرفتن شهر خارج از فهرست
api=kashi-change:استان: detail: { value, province }؛ شهر: detail: { value, province }
<kashi-province-select> attrs=[label,hint,error,placeholder,required,disabled,name,value,empty-message,aria-label,show-capital] props=[options,value] model=value events=[kashi-change] onByDefault=[show-capital]
<kashi-city-select> attrs=[label,hint,error,placeholder,required,disabled,name,value,empty-message,aria-label,province,allow-custom] props=[options,province,value] model=value events=[kashi-change] onByDefault=[allow-custom]

### iran-map
tags=kashi-iran-map
import=@kashi-ui/elements/map.js src=packages/elements/src/map.ts
```html
<kashi-iran-map selectable name="province" unit="سفارش" data='{"تهران": 1200, "اصفهان": 420, "خراسان رضوی": 380, "فارس": 260, "آذربایجان شرقی": 190}'></kashi-iran-map>
```
attr=data{JSON}[]:نام استان ← عدد، برای نقشهٔ رنگی
attr=selectable{بولی}[]:انتخاب یک استان
attr=multiple{بولی}[]:انتخاب چند استان
attr=value / name{متن}[]:استان انتخاب‌شده و نام فیلد فرم
attr=unit{متن}[]:واحد در راهنما و جدول، مثل «سفارش»
attr=steps / scale{عدد / linear}[5 / quantile]:پله‌های رنگ و نحوهٔ تقسیم داده
attr=legend{false}[]:بدون راهنمای رنگ
attr=label{متن}[نقشهٔ استان‌های ایران]:نام برای صفحه‌خوان
api=kashi-change:detail: { value }؛ در multiple آرایه
api=element.data:داده با JavaScript
<kashi-iran-map> attrs=[data,value,label,unit,steps,scale,legend,selectable,multiple,name] props=[data,value] model=value events=[kashi-change]

### address
tags=kashi-address-form
import=@kashi-ui/elements/map.js src=packages/elements/src/map.ts
note: فیلدها به‌شکل `shipping[province]`، `shipping[city]`، … ارسال می‌شوند.
```html
<kashi-address-form name="shipping" legend="نشانی تحویل"></kashi-address-form>
```
attr=name{متن}[]:پیشوند نام فیلدها در فرم
attr=legend{متن}[نشانی]:عنوان گروه فیلدها
attr=map{بولی}[]:نقشهٔ ایران کنار فرم
attr=required{false}[]:همهٔ فیلدها اختیاری
attr=disabled{بولی}[]:غیرفعال
attr=label-province، label-city، …{متن}[]:برچسب دلخواه هر فیلد
api=kashi-change:detail: { value: { province, city, street, plaque, unit, postalCode } }
api=element.value:خواندن و پر کردن نشانی
api=element.errors:خطای هر فیلد: { plaque: "پلاک را بنویسید." }
<kashi-address-form> attrs=[legend,name,value,map,required,disabled,label-province,label-city,label-street,label-plaque,label-unit,label-postal-code] props=[errors,value] model=value events=[kashi-change] onByDefault=[required]

### money
tags=kashi-money
import=@kashi-ui/elements/display.js src=packages/elements/src/display.ts
```html
<kashi-money value="1250000" size="lg"></kashi-money>
<kashi-money value="3800000000" compact></kashi-money>
<kashi-money value="-45000" signed></kashi-money>
```
attr=value{عدد}[]:مبلغ
attr=unit / from{toman | rial}[toman]:واحد نمایش و واحد مقدار ورودی
attr=compact{بولی}[]:۱٫۲ میلیون تومان
attr=signed{بولی}[]:رنگ سبز و قرمز با علامت +
attr=size{sm | md | lg | xl}[md]:اندازه
attr=words{false}[]:بدون مبلغ به حروف برای صفحه‌خوان
<kashi-money> attrs=[value,unit,from,compact,digits,signed,words,size] onByDefault=[words]

### utilities
tags=kashi-date,kashi-relative-time
import=@kashi-ui/elements/display.js src=packages/elements/src/display.ts
use kashi-date: تاریخ شمسی در یک <time>
use kashi-relative-time: «۵ دقیقه پیش» که خودش به‌روز می‌شود
```html
<kashi-date datetime="2026-03-21" format="full"></kashi-date>
<kashi-relative-time datetime="2026-01-01T09:30:00Z"></kashi-relative-time>
```
attr=datetime{تاریخ ISO}[]:تاریخ یا زمان
attr=format{numeric | long | full}[long]:kashi-date: قالب تاریخ
attr=refresh{میلی‌ثانیه}[60000]:kashi-relative-time: فاصلهٔ به‌روزرسانی
attr=digits{fa | latin}[fa]:خط ارقام
<kashi-date> attrs=[datetime,format,digits]
<kashi-relative-time> attrs=[datetime,digits,refresh]

### dialog
tags=kashi-dialog
import=@kashi-ui/elements/overlay.js src=packages/elements/src/overlay.ts
note: دکمه با `data-kashi-open` پنجره را باز می‌کند و `data-kashi-close` داخل پنجره آن را می‌بندد؛ بدون JavaScript.
```html
<button class="k-btn k-btn--danger" data-kashi-open="page-dialog">حذف فایل</button>
<kashi-dialog id="page-dialog" heading="فایل حذف شود؟" description="این کار قابل بازگشت نیست." tone="danger" size="sm" alert>
  <div slot="footer">
    <button class="k-btn k-btn--secondary" data-kashi-close>انصراف</button>
    <button class="k-btn k-btn--danger" data-kashi-close="delete">حذف</button>
  </div>
</kashi-dialog>
```
attr=heading / description{متن}[]:عنوان و توضیح پنجره
attr=tone{danger}[]:برای عملیات مخرب
attr=size{sm | md | lg | full}[md]:اندازه
attr=placement{start | end | bottom}[center]:کشوی کناری یا برگهٔ پایین
attr=open{بولی}[]:باز بودن
attr=alert{بولی}[]:alertdialog برای تأیید مهم: پس‌زمینه نمی‌بندد و فوکوس روی اولین دکمهٔ پایین می‌رود
attr=initial-focus{انتخابگر CSS}[]:عنصری داخل پنجره که با باز شدن فوکوس می‌گیرد
attr=dismissible{false}[]:بسته نشدن با کلیک روی پس‌زمینه
api=element.show() / close():باز و بستن
api=kashi-open / kashi-close:detail.returnValue: مقدار data-kashi-close دکمه‌ای که پنجره را بست
<kashi-dialog> attrs=[open,heading,description,tone,size,placement,dismissible,close-label,alert,initial-focus] props=[open] model=open events=[kashi-open,kashi-close]

### tabs
tags=kashi-tabs
import=@kashi-ui/elements/overlay.js src=packages/elements/src/overlay.ts
note: هر فرزند با `data-tab` یک زبانه است (`data-value` برای مقدار، `data-disabled` برای غیرفعال). بدون JavaScript همهٔ بخش‌ها دیده می‌شوند.
```html
<kashi-tabs label="تنظیمات حساب">
  <section data-tab="پروفایل">نام، تصویر و نام کاربری.</section>
  <section data-tab="امنیت">رمز عبور و ورود دومرحله‌ای.</section>
  <section data-tab="اعلان‌ها">پیامک و ایمیل.</section>
</kashi-tabs>
```
attr=label{متن}[]:نام فهرست زبانه‌ها برای صفحه‌خوان
attr=value{متن}[اولین زبانه]:زبانهٔ فعال
attr=variant{line | pill | segmented | enclosed}[line]:ظاهر
attr=orientation{vertical}[]:زبانه‌ها در ستون کناری
attr=size / block{sm / بولی}[]:اندازه و تمام‌عرض
attr=overflow{scroll | menu}[scroll]:زبانه‌هایی که جا نمی‌شوند: اسکرول یا منوی «بیشتر»
attr=data-count / data-closable{روی هر بخش}[]:شمار و زبانهٔ بستنی؛ رویداد kashi-close
api=kashi-change:detail: { value }
<kashi-tabs> attrs=[value,variant,block,orientation,size,label,overflow] props=[value] model=value events=[kashi-change]

### tooltip
tags=kashi-tooltip
import=@kashi-ui/elements/overlay.js src=packages/elements/src/overlay.ts
note: راهنما در لایهٔ بالایی مرورگر نمایش داده می‌شود؛ `overflow: hidden` والدها آن را نمی‌برد و اگر جا نباشد به سمت مقابل می‌رود.
```html
<kashi-tooltip content="تغییرات در پیش‌نویس ذخیره می‌شود">
  <button class="k-btn k-btn--secondary">ذخیره</button>
</kashi-tooltip>
```
attr=content{متن}[]:متن راهنما
attr=placement{top | bottom | start | end}[top]:جای راهنما
attr=delay{میلی‌ثانیه}[300]:تأخیر نمایش با hover
attr=close-delay{میلی‌ثانیه}[100]:تأخیر بستن پس از خروج
attr=heading{متن}[]:عنوان راهنمای غنی
attr=shortcut{متن}[]:میان‌بر کیبورد، مثل Ctrl+S
attr=open{boolean}[]:همیشه باز (کنترل‌شده)؛ رویداد kashi-toggle با { open }
attr=disabled{boolean}[]:خاموش، بدون aria-describedby
<kashi-tooltip> attrs=[content,placement,heading,shortcut,delay,close-delay,disabled,open]

### toast
tags=kashi-toaster
import=@kashi-ui/elements/toast.js src=packages/elements/src/toast.ts
note: دکمه با `data-kashi-toast` بدون JavaScript اعلان نشان می‌دهد. اگر `<kashi-toaster>` در صفحه نباشد، خودکار ساخته می‌شود.
```html
<button class="k-btn k-btn--primary" data-kashi-toast="ذخیره شد" data-description="تغییرات شما اعمال شد." data-tone="success">نمایش اعلان</button>
```
attr=placement{top-start … bottom-end}[bottom-end]:kashi-toaster: جای اعلان‌ها
attr=max{عدد}[5]:kashi-toaster: بیشترین تعداد هم‌زمان
attr=data-kashi-toast / data-description / data-tone{متن}[]:روی هر دکمه: عنوان، توضیح و رنگ اعلان
api=toast("…") / toast.success / error / warning / info:import { toast } from "@kashi-ui/elements"
api=toast.promise(promise, { loading, success, error }):اعلان برای کار زمان‌بر
api=toast.dismiss(id):بستن اعلان
<kashi-toaster> attrs=[placement,label,max,close-label]

### copy-button
tags=kashi-copy-button
import=@kashi-ui/elements/overlay.js src=packages/elements/src/overlay.ts
```html
<kashi-copy-button value="IR820540102680020817909002"></kashi-copy-button>
<kashi-copy-button value="6037991234567893" icon-only label="کپی شمارهٔ کارت"></kashi-copy-button>
```
attr=value{متن}[]:متنی که کپی می‌شود
attr=target{انتخابگر CSS}[]:یا کپی مقدار یا متن عنصری دیگر
attr=label / copied-label{متن}[کپی / کپی شد]:متن دکمه
attr=icon-only{بولی}[]:فقط آیکون
attr=variant / size{}[secondary / sm]:ظاهر دکمه
api=kashi-copy:پس از کپی موفق؛ detail: { value }
<kashi-copy-button> attrs=[value,target,label,copied-label,icon-only,timeout,variant,size]

### combobox
tags=kashi-combobox
import=@kashi-ui/elements/combobox.js src=packages/elements/src/combobox.ts
note: گزینه‌ها همان `<option>` و `<optgroup>` معمولی‌اند (`data-description` و `data-keywords` برای جستجو).
```html
<kashi-combobox label="زبان برنامه‌نویسی" name="lang" placeholder="جستجو…">
  <optgroup label="وب">
    <option value="ts" data-description="TypeScript">تایپ‌اسکریپت</option>
    <option value="js">جاوااسکریپت</option>
  </optgroup>
  <option value="py">پایتون</option>
  <option value="go">گو</option>
</kashi-combobox>
```
attr=label{متن}[نام فارسی فیلد]:برچسب بالای فیلد؛ بدون آن aria-label بدهید
attr=name{متن}[]:نام فیلد در فرم HTML؛ مقدار خام ارسال می‌شود
attr=value{متن}[]:مقدار اولیه
attr=hint{متن}[]:راهنمای زیر فیلد
attr=error{متن}[]:خطای دلخواه، مثلاً از اعتبارسنجی سرور
attr=required / disabled{بولی}[]:مثل input معمولی
attr=placeholder{متن}[]:متن خالی فیلد
attr=empty-message{متن}[نتیجه‌ای پیدا نشد.]:وقتی جستجو نتیجه ندارد
api=kashi-change:detail: { value, option }
api=kashi-input:با هر تایپ؛ detail: { query }، برای جستجوی سمت سرور
api=element.options:گزینه‌ها با JavaScript: [{ value, label, description, group }]
<kashi-combobox> attrs=[label,hint,error,placeholder,required,disabled,name,value,empty-message,aria-label] props=[options,value] model=value events=[kashi-change]

### dropdown-menu
tags=kashi-dropdown-menu
import=@kashi-ui/elements/menu.js src=packages/elements/src/menu.ts
note: اولین فرزند دکمهٔ بازکننده است؛ بقیه گزینه‌ها: `<button>`، `<a href>`، `<hr>` برای جداکننده و عنصر `data-label` برای عنوان گروه.
```html
<kashi-dropdown-menu label="عملیات">
  <button class="k-btn k-btn--secondary">بیشتر</button>
  <button data-value="edit" data-shortcut="⌘E">ویرایش</button>
  <button data-value="pin" data-checked="false">سنجاق کردن</button>
  <div data-submenu="انتقال به">
    <button data-value="inbox">صندوق ورودی</button>
    <button data-value="archive">بایگانی</button>
  </div>
  <hr>
  <button data-value="delete" data-tone="danger">حذف</button>
</kashi-dropdown-menu>
```
attr=label{متن}[]:نام منو برای صفحه‌خوان
attr=align{end}[]:چسبیدن منو به سمت دیگر دکمه
attr=side{bottom | top}[bottom]:باز شدن بالای دکمه
attr=data-submenu{روی div}[]:زیرمنو؛ مقدارش متن گزینه است و فرزندهایش گزینه‌ها
attr=data-value / data-shortcut{روی گزینه}[]:مقدار و میان‌بر نمایشی
attr=data-tone / data-checked / disabled{danger / true | false}[]:گزینهٔ خطرناک، تیک‌دار یا غیرفعال
api=kashi-select:detail: { value, checked }
<kashi-dropdown-menu> attrs=[label,align,side]

### popover
tags=kashi-popover
import=@kashi-ui/elements/menu.js src=packages/elements/src/menu.ts
note: اولین فرزند دکمهٔ بازکننده است و بقیه محتوای پنجره.
```html
<kashi-popover heading="فیلتر قیمت">
  <button class="k-btn k-btn--secondary">فیلتر</button>
  <kashi-price label="بیشترین قیمت"></kashi-price>
</kashi-popover>
```
attr=heading{متن}[]:عنوان پنجره
attr=placement{bottom-start | bottom-end | top-start | top-end}[bottom-start]:جای پنجره
attr=label{متن}[]:نام برای صفحه‌خوان وقتی عنوان ندارد
api=element.show() / close():باز و بستن
api=kashi-open / kashi-close:باز و بسته شدن
<kashi-popover> attrs=[heading,placement,label] props=[open] model=open events=[kashi-open,kashi-close]

### tag-input
tags=kashi-tag-input
import=@kashi-ui/elements/controls.js src=packages/elements/src/controls.ts
```html
<kashi-tag-input label="مهارت‌ها" name="skills" value="طراحی، فیگما" max="5" placeholder="بنویسید و Enter بزنید"></kashi-tag-input>
```
attr=label / hint / error / placeholder{متن}[]:مثل بقیهٔ فیلدها
attr=name{متن}[]:هر برچسب یک فیلد هم‌نام در فرم
attr=value{جدا با «،»}[]:برچسب‌های اولیه
attr=max{عدد}[]:بیشترین تعداد
attr=allow-duplicates / tone{بولی / رنگ نشان}[brand]:تکراری و رنگ برچسب‌ها
api=kashi-change:detail: { value: [...] }
api=element.validate:تابع اعتبارسنجی هر برچسب؛ پیام خطا برمی‌گرداند
<kashi-tag-input> attrs=[label,hint,error,placeholder,disabled,name,value,max,tone,allow-duplicates,aria-label] props=[value] model=value events=[kashi-change]

### number-input
tags=kashi-number-input
import=@kashi-ui/elements/controls.js src=packages/elements/src/controls.ts
```html
<kashi-number-input label="تعداد" name="qty" value="1" min="1" max="10"></kashi-number-input>
```
attr=value / min / max / step{عدد}[step: 1]:مقدار و محدوده
attr=thousands{بولی}[]:جداکنندهٔ هزارگان
attr=unit{متن}[]:واحد کنار فیلد
attr=label / name / hint / error / disabled{}[]:مثل بقیهٔ فیلدها
attr=digits{fa | latin}[fa]:خط ارقام
api=kashi-change:detail: { value }
<kashi-number-input> attrs=[label,hint,error,value,min,max,step,thousands,digits,unit,disabled,name,aria-label] props=[value] model=value events=[kashi-change]

### rating
tags=kashi-rating
import=@kashi-ui/elements/controls.js src=packages/elements/src/controls.ts
```html
<kashi-rating name="stars" value="4" show-value></kashi-rating>
<kashi-rating value="3.5" readonly></kashi-rating>
```
attr=value / max{عدد}[0 / 5]:امتیاز و تعداد ستاره
attr=readonly{بولی}[]:فقط نمایش، با نیم‌ستاره
attr=show-value{بولی}[]:عدد امتیاز کنار ستاره‌ها
attr=name / label / size / disabled{}[]:نام فرم، نام صفحه‌خوان و اندازه
attr=icon / clearable{heart / بولی}[]:قلب و پاک کردن با کلیک دوباره
api=kashi-change:detail: { value }
<kashi-rating> attrs=[value,max,readonly,show-value,size,label,name,disabled,icon,clearable] props=[value] model=value events=[kashi-change]

### pagination
tags=kashi-pagination
import=@kashi-ui/elements/controls.js src=packages/elements/src/controls.ts
```html
<kashi-pagination page="5" total="20"></kashi-pagination>
```
attr=page / total{عدد}[]:صفحهٔ فعلی و تعداد صفحه‌ها
attr=href{?page={page}}[]:لینک به‌جای دکمه
attr=siblings{عدد}[1]:تعداد صفحهٔ کنار صفحهٔ فعلی
attr=summary / label{متن}[]:خلاصه کنار دکمه‌ها و نام برای صفحه‌خوان
attr=variant{pages | simple}[pages]:شماره‌ها یا «۳ از ۱۲»
api=kashi-change:بدون href؛ detail: { page }
<kashi-pagination> attrs=[page,total,siblings,href,digits,label,summary,variant] props=[page] model=page events=[kashi-change]

### table
tags=kashi-data-table
import=@kashi-ui/elements/table.js src=packages/elements/src/table.ts
note: یک `<table>` معمولی را بهتر می‌کند: `th[data-sort]` مرتب‌شدنی، `data-numeric` برای عدد و `tr[data-id]` شناسهٔ ردیف. بدون JavaScript همان جدول با ظاهر کاشی دیده می‌شود.
```html
<kashi-data-table selectable searchable name="orders">
  <table>
    <caption>سفارش‌های امروز</caption>
    <thead><tr><th data-sort>مشتری</th><th data-sort>شهر</th><th data-sort data-numeric>مبلغ (تومان)</th></tr></thead>
    <tbody>
      <tr data-id="1"><td>عطیه عبائیان</td><td>تهران</td><td>۱٬۲۰۰٬۰۰۰</td></tr>
      <tr data-id="2"><td>سپنتا پویا</td><td>اصفهان</td><td>۹۸۰٬۰۰۰</td></tr>
      <tr data-id="3"><td>مینا کریمی</td><td>شیراز</td><td>۳۵۰٬۰۰۰</td></tr>
    </tbody>
  </table>
</kashi-data-table>
```
attr=selectable{بولی}[]:چک‌باکس انتخاب ردیف
attr=searchable{بولی}[]:جستجو بالای جدول
attr=name{متن}[]:شناسهٔ ردیف‌های انتخاب‌شده در فرم
attr=compact / striped / sticky-header{بولی}[]:ظاهر جدول
attr=exportable / export-name{بولی / متن}[/ kashi-table]:دکمهٔ خروجی اکسل (xlsx راست‌به‌چپ با تاریخ شمسی)
attr=group-by{متن}[]:گروه‌بندی: کلید یا نوشتهٔ سرستون؛ جمع ستون با data-aggregate="sum" روی th
attr=groups-collapsed{بولی}[]:گروه‌ها بسته شروع شوند
attr=th[data-pin] / th[data-editable]{start | end / بولی}[]:ستون ثابت و ویرایش داخل خانه
api=kashi-cell-edit:ویرایش یک خانه؛ detail: { id, column, value }
api=element.download(fileName):ساخت و دانلود فایل اکسل از ردیف‌های دیده‌شده
api=kashi-change:انتخاب ردیف؛ detail: { selected }
api=kashi-sort:detail: { column, direction }
api=element.columns / element.rows:ساخت جدول از داده: [{ key, header, sortable, numeric, format, pin, editable }]
api=element.selected:شناسهٔ ردیف‌های انتخاب‌شده
<kashi-data-table> attrs=[selectable,searchable,compact,striped,sticky-header,caption,name,exportable,export-name,group-by,groups-collapsed] props=[columns,rows]

### multi-select
tags=kashi-multi-select
import=@kashi-ui/elements/forms.js src=packages/elements/src/forms.ts
note: گزینه‌ها همان `<option>` معمولی‌اند و `selected` انتخاب اولیه است؛ با `name` هر انتخاب یک فیلد هم‌نام در فرم است.
```html
<kashi-multi-select label="مهارت‌ها" name="skills" max="4" placeholder="جستجو…">
  <option value="figma" selected>فیگما</option>
  <option value="react">ری‌اکت</option>
  <option value="css" data-description="Cascade Layers">CSS</option>
  <option value="a11y">دسترس‌پذیری</option>
</kashi-multi-select>
```
attr=label / hint / error / placeholder{متن}[]:مثل بقیهٔ فیلدها
attr=name{متن}[]:یک فیلد پنهان برای هر انتخاب
attr=max{عدد}[]:بیشترین تعداد انتخاب
attr=disabled{بولی}[]:غیرفعال
api=kashi-change:detail: { value: [...] }
api=element.options / element.value:گزینه‌ها و انتخاب‌ها با JavaScript
<kashi-multi-select> attrs=[label,hint,error,placeholder,max,disabled,name,aria-label] props=[options,value] model=value events=[kashi-change]

### slider
tags=kashi-slider
import=@kashi-ui/elements/forms.js src=packages/elements/src/forms.ts
note: روی `input type=range` بومی؛ با `range` دو دستگیره و دو فیلد `name_min` و `name_max` در فرم.
```html
<kashi-slider label="حجم صدا" value="40" name="volume"></kashi-slider>
<kashi-slider label="قیمت" range min="0" max="1000000" step="50000" value="200000, 750000" unit="تومان" name="price"></kashi-slider>
```
attr=label{متن}[]:برچسب
attr=min / max / step{عدد}[0 / 100 / 1]:محدوده و گام
attr=value{عدد یا «کمینه، بیشینه»}[]:مقدار اولیه
attr=range{بولی}[]:انتخاب بازه با دو دستگیره
attr=unit / marks{متن / «0, 50, 100»}[]:واحد کنار عدد و علامت‌های زیر نوار
attr=show-value{false}[]:پنهان کردن عدد بالای نوار
api=kashi-change:detail: { value }؛ در range آرایهٔ [کمینه، بیشینه]
<kashi-slider> attrs=[label,min,max,step,value,range,show-value,marks,unit,disabled,name] props=[value] model=value events=[kashi-change] onByDefault=[show-value]

### search-suggest
tags=kashi-search-suggest
import=@kashi-ui/elements/commerce.js src=packages/elements/src/commerce.ts
note: فهرست‌ها با ویرگول (`,` یا `،`) جدا می‌شوند. با `storage-key` جستجوهای اخیر در مرورگر ذخیره می‌شوند؛ با `action` فرم به همان نشانی و با پارامتر `q` ارسال می‌شود.
```html
<kashi-search-suggest
  placeholder="جستجو در همهٔ کالاها"
  popular="ساعت هوشمند، عروسک، اسکوتر برقی"
  suggestions="ساعت مچی زنانه، ساعت هوشمند، گوشی هوشمند، هدفون بی‌سیم، میز آرایش"
  storage-key="demo-recent"
></kashi-search-suggest>
```
attr=placeholder{متن}[]:متن راهنمای فیلد
attr=popular{فهرست}[]:جستجوهای پرطرفدار
attr=suggestions{فهرست}[]:پیشنهادها هنگام تایپ
attr=recent{فهرست}[]:جستجوهای اخیر (اگر storage-key ندارید)
attr=storage-key{متن}[]:ذخیرهٔ خودکار جستجوهای اخیر در localStorage
attr=action{نشانی}[]:ارسال فرم جستجو به این نشانی
attr=name{متن}[q]:نام فیلد در فرم
api=kashi-search:detail: { query }
api=kashi-change:detail: { value }
api=.value:متن فعلی
<kashi-search-suggest> attrs=[placeholder,popular,suggestions,recent,storage-key,label,name,action] props=[recent,value] model=value events=[kashi-change]

### swatch-group
tags=kashi-swatch-group
import=@kashi-ui/elements/commerce.js src=packages/elements/src/commerce.ts
note: هر `<option>` یک نمونه است؛ `data-color` هر مقدار CSS برای background (رنگ یا گرادیان).
```html
<kashi-swatch-group label="رنگ" name="color" value="blue">
  <option value="blue" data-color="#3b6fd4">آبی</option>
  <option value="white" data-color="#ffffff">سفید</option>
  <option value="black" data-color="#111111">مشکی</option>
  <option value="silver" data-color="radial-gradient(circle at 35% 30%, #fff, #a9adb3)">نقره‌ای</option>
</kashi-swatch-group>
```
attr=label{متن}[]:عنوان گروه
attr=value{فهرست}[]:مقدارهای انتخاب‌شده
attr=single{بولی}[]:فقط یک انتخاب
attr=size{sm | md | lg}[md]:اندازهٔ نمونه‌ها
attr=name{متن}[]:ارسال در فرم
api=kashi-change:detail: { value: [...] }
api=.value:آرایهٔ مقدارهای انتخاب‌شده
<kashi-swatch-group> attrs=[label,value,single,size,name] props=[value] model=value events=[kashi-change]

### price-range
tags=kashi-price-range
import=@kashi-ui/elements/commerce.js src=packages/elements/src/commerce.ts
note: `value` دو عدد با ویرگول است. با `name`، دو فیلد `name_min` و `name_max` در فرم ارسال می‌شوند.
```html
<kashi-price-range label="قیمت" min="0" max="25000000" step="100000" value="1500000,18000000" name="price"></kashi-price-range>
```
attr=label{متن}[]:عنوان فیلتر
attr=min / max{عدد}[0 / 100000000]:بازهٔ قیمت ممکن
attr=step{عدد}[1000]:گام اسلایدر و گرد کردن
attr=value{دو عدد}[min,max]:بازهٔ انتخاب‌شده
attr=unit{متن}[تومان]:واحد کنار فیلدها
attr=name{متن}[]:دو فیلد name_min و name_max
attr=disabled{بولی}[]:غیرفعال
api=kashi-change:detail: { value: [از، تا] }
api=.value:[از، تا]
<kashi-price-range> attrs=[label,min,max,step,value,unit,name,disabled] props=[value] model=value events=[kashi-change]

### chips
tags=kashi-chip-group
import=@kashi-ui/elements/forms.js src=packages/elements/src/forms.ts
note: هر `<button>` یک چیپ است (`data-pressed` برای روشن بودن اولیه، `data-count` برای عدد).
```html
<kashi-chip-group label="دسته‌بندی" name="category">
  <button data-value="all" data-pressed>همه</button>
  <button data-value="new" data-count="12">تازه‌ها</button>
  <button data-value="sale" data-count="5">تخفیف‌دار</button>
</kashi-chip-group>
```
attr=label{متن}[]:نام گروه برای صفحه‌خوان
attr=single{بولی}[]:فقط یک چیپ روشن
attr=name{متن}[]:مقدار چیپ‌های روشن در فرم
attr=variant / size{solid / sm}[]:پررنگ و فشرده
api=kashi-change:detail: { value: [...] }
<kashi-chip-group> attrs=[label,single,name,variant,size] props=[value] model=value events=[kashi-change]

### password-strength
tags=kashi-password-strength
import=@kashi-ui/elements/forms.js src=packages/elements/src/forms.ts
note: با `for` به فیلد رمز وصل می‌شود و با هر تایپ به‌روز می‌شود؛ اگر صفحه‌کلید روی فارسی مانده باشد هشدار می‌دهد.
```html
<label class="k-label" for="new-password">رمز تازه</label>
<div class="k-input"><input id="new-password" class="k-input__control" type="password" autocomplete="new-password"></div>
<kashi-password-strength for="new-password"></kashi-password-strength>
```
attr=for{شناسهٔ فیلد}[]:فیلد رمز
attr=show-rules{false}[]:بدون فهرست شرط‌ها
api=element.score(password):امتیاز ۰ تا ۴
<kashi-password-strength> attrs=[for,show-rules] onByDefault=[show-rules]

### text-fix
tags=kashi-persian-textarea,kashi-keyboard-fix
import=@kashi-ui/elements/forms.js src=packages/elements/src/forms.ts
use kashi-persian-textarea: متن چندخطی با شمارش و اصلاح ی و ک عربی، نیم‌فاصله، علامت‌ها و ارقام
use kashi-keyboard-fix: فیلد متنی که متن تایپ‌شده با صفحه‌کلید انگلیسی را تشخیص می‌دهد («sghl» ← «سلام»)
```html
<kashi-persian-textarea label="توضیحات" name="body" value="اين متن ، ي و ك عربي دارد"></kashi-persian-textarea>
<kashi-keyboard-fix label="جستجو" value="sghl"></kashi-keyboard-fix>
```
attr=label / name / value / placeholder / required{متن}[]:مثل بقیهٔ فیلدها
attr=fix-on-blur{بولی}[]:متن: اصلاح خودکار هنگام خروج از فیلد
attr=fix-digits{false}[]:متن: ارقام انگلیسی اصلاح نشوند
attr=rows{عدد}[4]:متن: تعداد خط
attr=suggest{always}[auto]:صفحه‌کلید: پیشنهاد برای هر متن لاتین
api=kashi-change:detail: { value }
<kashi-persian-textarea> attrs=[label,hint,error,placeholder,required,disabled,name,value,rows,fix-on-blur,fix-digits,aria-label] props=[value] model=value events=[kashi-change] onByDefault=[fix-digits]
<kashi-keyboard-fix> attrs=[label,hint,error,placeholder,required,disabled,name,value,suggest,aria-label] props=[value] model=value events=[kashi-change]

### inline-edit
tags=kashi-inline-edit
import=@kashi-ui/elements/forms.js src=packages/elements/src/forms.ts
```html
<kashi-inline-edit label="نام پروژه" value="فروشگاه کاشی"></kashi-inline-edit>
```
attr=value{متن}[]:متن فعلی
attr=label{متن}[متن]:نام برای صفحه‌خوان
attr=placeholder{متن}[خالی]:وقتی متن خالی است
api=kashi-save:پیش از ثبت؛ detail: { value, wait }. برای ذخیرهٔ سمت سرور detail.wait(fetch(…)) را صدا بزنید؛ اگر رد شود، خطا نشان داده می‌شود
api=kashi-change:پس از ثبت؛ detail: { value }
api=element.validate:تابع اعتبارسنجی؛ پیام خطا برمی‌گرداند
<kashi-inline-edit> attrs=[value,label,placeholder] props=[value] model=value events=[kashi-change]

### date-range
tags=kashi-date-range-picker
import=@kashi-ui/elements/pickers.js src=packages/elements/src/pickers.ts
note: با `name` دو فیلد `name_start` و `name_end` با تاریخ میلادی ارسال می‌شوند.
```html
<kashi-date-range-picker label="بازهٔ گزارش" name="report" holidays></kashi-date-range-picker>
```
attr=label / hint / error{متن}[بازهٔ تاریخ]:مثل بقیهٔ فیلدها
attr=start / end{2026-03-21}[]:بازهٔ اولیه
attr=min / max / holidays / digits{}[]:مثل انتخاب تاریخ
attr=presets{false}[]:بدون میان‌برهای «۷ روز اخیر» و…
attr=fiscal-presets{بولی یا ۱ تا ۱۲}[]:میان‌برهای فصل و سال مالی؛ عدد = ماه شروع سال مالی
attr=today{YYYY-MM-DD}[امروز]:«امروز» میان‌برها
api=kashi-change:detail: { start, end, value: { start: "YYYY-MM-DD", end } }
api=element.value:{ start, end } با Date
<kashi-date-range-picker> attrs=[label,hint,error,start,end,min,max,holidays,digits,name,disabled,presets,placeholder,fiscal-presets,today] props=[value] model=value events=[kashi-change] onByDefault=[presets]

### time-picker
tags=kashi-time-picker,kashi-time-clock
import=@kashi-ui/elements/time.js src=packages/elements/src/time.ts
note: تغییرهای روی صفحهٔ ساعت تا «تأیید» ثبت نمی‌شوند؛ مقدار فرم همیشه `HH:MM` با ارقام لاتین است.
use kashi-time-picker: فیلد ساعت با دکمه‌ای که صفحهٔ ساعت را باز می‌کند
use kashi-time-clock: فقط صفحهٔ ساعت، همیشه روی صفحه
```html
<kashi-time-picker label="ساعت جلسه" value="09:30" name="time"></kashi-time-picker>
```
attr=label / hint / error / required / disabled{}[]:مثل بقیهٔ فیلدها
attr=value{09:30}[]:ساعت با ارقام لاتین
attr=min / max{08:00}[]:بازهٔ مجاز؛ بیرون از آن روی صفحه خط می‌خورد
attr=step{عدد}[5]:گام دقیقه روی صفحه و با ↑↓ در فیلد
attr=name / digits / placeholder{}[]:نام فرم، خط ارقام و متن خالی
attr=no-now{}[]:بدون دکمهٔ «اکنون»
attr=view{hour | minute}[hour]:فقط kashi-time-clock: صفحهٔ ساعت یا دقیقه
api=kashi-change:detail: { value: "HH:MM" }؛ در kashi-time-picker پس از «تأیید» یا تایپ، در kashi-time-clock با هر انتخاب
api=kashi-complete:فقط kashi-time-clock: دقیقه انتخاب شد
api=element.value:"HH:MM" یا رشتهٔ خالی
api=open() / close():باز و بسته کردن صفحهٔ ساعت در kashi-time-picker
<kashi-time-picker> attrs=[label,hint,error,value,min,max,step,digits,required,disabled,name,placeholder,open-label,no-now,aria-label] props=[value] model=value events=[kashi-change]
<kashi-time-clock> attrs=[value,view,min,max,step,digits,aria-label] props=[value,view] model=value events=[kashi-change]

### month-picker
tags=kashi-month-picker
import=@kashi-ui/elements/pickers.js src=packages/elements/src/pickers.ts
```html
<kashi-month-picker value="1405-01" name="month"></kashi-month-picker>
```
attr=value{1405-01}[]:سال و ماه شمسی
attr=min / max{1404-01}[]:محدودهٔ ماه‌های قابل انتخاب
attr=name / label / digits{}[]:نام فرم، نام صفحه‌خوان و خط ارقام
api=kashi-change:detail: { value: "1405-01", year, month }
<kashi-month-picker> attrs=[value,min,max,digits,label,name] props=[value] model=value events=[kashi-change]

### file-upload
tags=kashi-file-upload
import=@kashi-ui/elements/pickers.js src=packages/elements/src/pickers.ts
note: با `name` فایل‌ها همراه فرم HTML ارسال می‌شوند (فرم با `enctype="multipart/form-data"`). برای بارگذاری فوری `element.uploader` بدهید.
```html
<kashi-file-upload name="documents" accept=".pdf,image/*" max-size="5242880" hint="PDF یا تصویر، حداکثر ۵ مگابایت"></kashi-file-upload>
```
attr=accept{.pdf,image/*}[]:نوع فایل‌های پذیرفته
attr=multiple{false}[]:فقط یک فایل
attr=max-size / max-files{بایت / عدد}[]:بیشترین حجم و تعداد
attr=name / hint / label / disabled{}[]:نام فرم، راهنما و متن دکمه
attr=required{بولی}[]:با name: فرم بدون فایل ارسال نمی‌شود
attr=preview{false}[]:بدون پیش‌نمایش تصویر
attr=max-dimension / quality{پیکسل / ۰ تا ۱}[]:کوچک کردن عکس‌های بزرگ در مرورگر پیش از ارسال
api=element.uploader:(file, onProgress) => Promise؛ درصد پیشرفت را با onProgress بدهید
api=kashi-change:detail: { files }
api=element.files:فایل‌های پذیرفته‌شده
<kashi-file-upload> attrs=[accept,multiple,max-size,max-files,hint,name,disabled,label,required,preview,max-dimension,quality] onByDefault=[multiple,preview]

### color-picker
tags=kashi-color-picker
import=@kashi-ui/elements/pickers.js src=packages/elements/src/pickers.ts
```html
<kashi-color-picker label="رنگ برند" value="#0b8077" name="brand"></kashi-color-picker>
```
attr=value{#0b8077}[#0b8077]:رنگ HEX
attr=swatches{«#0b8077 فیروزه‌ای, …»}[رنگ‌های کاشی]:رنگ‌های پیشنهادی؛ خالی برای هیچ
attr=show-contrast{false}[]:بدون کنتراست با متن
attr=label / hint / name{}[]:مثل بقیهٔ فیلدها
api=kashi-change:detail: { value: "#0b8077" }
<kashi-color-picker> attrs=[label,hint,value,name,swatches,show-contrast] props=[value] model=value events=[kashi-change] onByDefault=[show-contrast]

### charts
tags=kashi-bar-chart,kashi-line-chart,kashi-pie-chart,kashi-bar-list,kashi-proportion-bar,kashi-sparkline
import=@kashi-ui/elements/charts.js src=packages/elements/src/charts.ts
note: عنوان با `label` و داده با ویژگی JSON (`data`، `labels`، `series`) یا با JavaScript (`element.data = …`). هر نمودار جدول هم‌ارز برای صفحه‌خوان دارد.
use kashi-bar-chart: ستونی؛ data، یا انباشته با labels و series
use kashi-line-chart: خطی تا چهار سری؛ labels و series
use kashi-pie-chart: دونات یا دایره‌ای (variant="pie")؛ data
use kashi-bar-list: میله‌های افقی برای رتبه‌بندی؛ data با href اختیاری
use kashi-proportion-bar: سهم هر بخش در یک میله؛ data
use kashi-sparkline: خط روند کوچک؛ values="12, 18, 15"
```html
<kashi-bar-chart label="فروش ماهانه" unit="سفارش" data='[{"label": "فروردین", "value": 120}, {"label": "اردیبهشت", "value": 180}, {"label": "خرداد", "value": 150}]'></kashi-bar-chart>
<kashi-line-chart label="بازدید" labels='["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه"]' series='[{"name": "وب", "values": [40, 65, 58, 80]}, {"name": "اپ", "values": [20, 30, 45, 50]}]'></kashi-line-chart>
<kashi-pie-chart label="منبع ورود" data='[{"label": "جستجو", "value": 520}, {"label": "مستقیم", "value": 310}, {"label": "شبکه‌های اجتماعی", "value": 170}]'></kashi-pie-chart>
```
attr=label{متن}[]:عنوان نمودار و نام دسترس‌پذیر
attr=data / labels / series{JSON}[]:داده
attr=unit{متن}[]:واحد کنار اعداد، مثل «سفارش»
attr=height{طول CSS}[]:ارتفاع نمودار ستونی و خطی
attr=variant / total-label / size{pie / متن / پیکسل}[donut / جمع / 176]:نمودار دایره‌ای
attr=tone / area{brand | success | error | neutral / false}[brand]:خط روند
api=element.data / series / labels / values:داده با JavaScript
api=element.format:قالب عدد: (n) => "…"
<kashi-bar-chart> attrs=[label,data,labels,series,unit,label-max,height] props=[data,format,labels,series] onByDefault=[label-max]
<kashi-line-chart> attrs=[label,labels,series,unit,area,height] props=[format,labels,series] onByDefault=[area]
<kashi-pie-chart> attrs=[label,data,unit,variant,total-label,size] props=[data,format]
<kashi-bar-list> attrs=[label,data,unit] props=[data,format]
<kashi-proportion-bar> attrs=[label,data,unit,percent] props=[data,format] onByDefault=[percent]
<kashi-sparkline> attrs=[values,tone,area,label] props=[format,values] onByDefault=[area]

### activity-heatmap
tags=kashi-activity-heatmap
import=@kashi-ui/elements/charts.js src=packages/elements/src/charts.ts
```html
<kashi-activity-heatmap year="1405" unit="سفارش" data='{"2026-03-21": 4, "2026-03-22": 9, "2026-04-02": 2, "2026-05-10": 7}'></kashi-activity-heatmap>
```
attr=data{JSON}[]:تاریخ میلادی YYYY-MM-DD ← تعداد
attr=year{سال شمسی}[سال جاری]:سال نمایش
attr=unit / label{متن}[فعالیت]:واحد و نام دسترس‌پذیر
api=element.data:داده با JavaScript
<kashi-activity-heatmap> attrs=[data,year,unit,label] props=[data,format]

### command-palette
tags=kashi-command-palette
import=@kashi-ui/elements/nav.js src=packages/elements/src/nav.ts
note: با Ctrl+K یا ⌘K، یا دکمه‌ای با `data-kashi-command`؛ لینک‌ها باز می‌شوند و دکمه‌ها رویداد `kashi-select` می‌فرستند.
```html
<button class="k-btn k-btn--secondary" data-kashi-command="palette">جستجو <kbd class="k-kbd">Ctrl K</kbd></button>
<kashi-command-palette id="palette">
  <a href="/docs/" data-group="صفحه‌ها">مستندات</a>
  <a href="/docs/web-components/" data-group="صفحه‌ها" data-keywords="html, vue">وب کامپوننت‌ها</a>
  <button data-value="theme" data-group="دستورها" data-shortcut="⌘D">تغییر تم</button>
</kashi-command-palette>
```
attr=label / placeholder{متن}[پالت فرمان]:عنوان و متن فیلد جستجو
attr=shortcut{false}[]:بدون Ctrl+K
attr=data-group / data-description / data-shortcut / data-keywords{روی هر دستور}[]:گروه، توضیح، میان‌بر و کلمه‌های جستجو
api=kashi-select:detail: { value, item }
api=element.show() / close():باز و بستن
api=element.items:دستورها با JavaScript
<kashi-command-palette> attrs=[placeholder,label,shortcut] props=[items] onByDefault=[shortcut]

### context-menu
tags=kashi-context-menu
import=@kashi-ui/elements/nav.js src=packages/elements/src/nav.ts
note: محتوا ناحیهٔ کلیک است و گزینه‌ها داخل `<div data-menu>`؛ با کیبورد، کلید ContextMenu یا Shift+F10.
```html
<kashi-context-menu label="گزینه‌های فایل">
  <div class="k-card" tabindex="0" style="padding: 2rem; text-align: center">روی این کارت راست‌کلیک کنید</div>
  <div data-menu>
    <button data-value="rename">تغییر نام</button>
    <button data-value="copy" data-shortcut="⌘C">کپی</button>
    <hr>
    <button data-value="delete" data-tone="danger">حذف</button>
  </div>
</kashi-context-menu>
```
attr=label{متن}[گزینه‌ها]:نام منو
api=kashi-select:detail: { value }
<kashi-context-menu> attrs=[label]

### carousel
tags=kashi-carousel
import=@kashi-ui/elements/nav.js src=packages/elements/src/nav.ts
note: برای گالری عکس: `effect="fade"` محو شدن با opacity، `data-thumb="…"` روی هر اسلاید نوار تصویرهای کوچک، `lightbox` نمای بزرگ و `autoplay` پخش خودکار با دکمهٔ توقف.
```html
<kashi-carousel label="محصولات" per-view="2">
  <div class="k-card" style="padding: 2rem">محصول ۱</div>
  <div class="k-card" style="padding: 2rem">محصول ۲</div>
  <div class="k-card" style="padding: 2rem">محصول ۳</div>
  <div class="k-card" style="padding: 2rem">محصول ۴</div>
</kashi-carousel>
```
attr=label{متن}[]:نام اسلایدر
attr=per-view{عدد}[1]:تعداد اسلاید در هر نما
attr=dots{false}[]:بدون نقطه‌ها
attr=effect{slide | fade}[slide]:ریل اسکرولی یا محو شدن اسلایدها روی هم (برای عکس‌های بزرگ)
attr=autoplay{بولی یا میلی‌ثانیه}[]:پخش خودکار؛ بدون عدد هر ۵ ثانیه. با hover، فوکوس و پنهان شدن زبانه مکث می‌کند
attr=lightbox{بولی}[]:نمای بزرگ تمام‌صفحه با کلیک روی اسلاید
attr=data-thumb (روی اسلاید){نشانی تصویر}[]:تصویر کوچک آن اسلاید
api=element.go(n):رفتن به اسلاید n (از صفر)
api=kashi-change:detail: { index }
<kashi-carousel> attrs=[label,per-view,dots,effect,autoplay,lightbox] onByDefault=[dots]

### toggle-group
tags=kashi-toggle-group,kashi-toggle
import=@kashi-ui/elements/interaction.js src=packages/elements/src/interaction.ts
use kashi-toggle-group: گروه با انتخاب تکی یا چندتایی
use kashi-toggle: دکمهٔ تغییر وضعیت
```html
<kashi-toggle-group type="multiple" label="قالب‌بندی متن" value="bold">
  <kashi-toggle value="bold" icon-only label="پررنگ"><b>ب</b></kashi-toggle>
  <kashi-toggle value="italic" icon-only label="کج">ک</kashi-toggle>
  <kashi-toggle value="underline" icon-only label="زیرخط"><u>ز</u></kashi-toggle>
</kashi-toggle-group>
<kashi-toggle variant="outline">سنجاق</kashi-toggle>
```
attr=type{single | multiple}[]:روی گروه
attr=value{مقدارها با «,»}[]:روی گروه
attr=label{متن}[]:نام گروه یا نام دکمهٔ آیکونی
attr=variant{separate | attached (گروه)، ghost | outline (دکمه)}[]:
attr=required{بولی}[]:single: همیشه یکی روشن
attr=pressed{بولی}[]:روی دکمهٔ تنها
attr=icon-only / size / disabled{}[]:
api=kashi-change:گروه: detail: { value }، دکمهٔ تنها: { pressed }
api=element.value:گروه: رشته یا null، یا آرایه در multiple
<kashi-toggle-group> attrs=[type,value,label,variant,orientation,size,required,disabled] props=[value] model=value events=[kashi-change]
<kashi-toggle> attrs=[pressed,size,variant,icon-only,disabled,label,value] props=[pressed]

### toolbar
tags=kashi-toolbar,kashi-menubar
import=@kashi-ui/elements/interaction.js src=packages/elements/src/interaction.ts
use kashi-toolbar: نوار ابزار با پیمایش کلیدهای جهت
use kashi-menubar: نوار منو از JSON
```html
<kashi-menubar label="منوی ویرایشگر" menus='[{"label":"فایل","items":[{"label":"سند تازه","shortcut":"Ctrl+N"},{"label":"ذخیره","shortcut":"Ctrl+S"}]},{"label":"ویرایش","items":[{"label":"برگرداندن","shortcut":"Ctrl+Z"},"separator",{"label":"پیدا کردن"}]}]'></kashi-menubar>
<kashi-toolbar label="قالب‌بندی متن">
  <button class="k-btn k-btn--tertiary k-btn--sm">برگرداندن</button>
  <div class="k-toolbar__separator" role="separator"></div>
  <kashi-toggle value="bold" icon-only label="پررنگ" size="sm"><b>ب</b></kashi-toggle>
  <kashi-toggle value="italic" icon-only label="کج" size="sm">ک</kashi-toggle>
  <div class="k-toolbar__spacer"></div>
  <button class="k-btn k-btn--primary k-btn--sm">انتشار</button>
</kashi-toolbar>
```
attr=label{متن}[]:نام نوار (لازم)
attr=orientation{horizontal | vertical}[horizontal]:نوار ابزار
attr=plain{بولی}[]:نوار ابزار بدون قاب
attr=overflow{wrap | menu}[wrap]:کنترل‌هایی که جا نمی‌شوند: خط بعد یا پشت دکمهٔ «بیشتر»
attr=menus{JSON}[]:منوها: [{ label, items: [{ label, value?, shortcut?, checked?, disabled?, href? } | "separator"] }]
api=kashi-select:نوار منو: detail: { menu, index, value, item }
api=element.menus:منوها با JavaScript
<kashi-toolbar> attrs=[label,orientation,plain,overflow]
<kashi-menubar> attrs=[menus,label] props=[menus]

### hover-card
tags=kashi-hover-card
import=@kashi-ui/elements/interaction.js src=packages/elements/src/interaction.ts
note: اولین فرزند باز کننده است و `<div slot="card">` (یا `<template>`) محتوای کارت.
```html
<kashi-hover-card label="پروفایل عطیه عبائیان">
  <a href="#atiyeh">عطیه عبائیان</a>
  <div slot="card">
    <p class="k-hovercard__title">عطیه عبائیان</p>
    <p class="k-hovercard__body">طراح محصول. عضو تیم از مهر ۱۴۰۲.</p>
  </div>
</kashi-hover-card>
```
attr=placement{top | bottom | start | end}[bottom]:
attr=open-delay / close-delay{میلی‌ثانیه}[500 / 300]:
attr=label{متن}[]:نام کارت
attr=disabled{بولی}[]:
api=kashi-toggle:detail: { open }
<kashi-hover-card> attrs=[placement,open-delay,close-delay,disabled,label]

### result
tags=kashi-result
import=@kashi-ui/elements/interaction.js src=packages/elements/src/interaction.ts
note: فرزندان با `slot="details"`، `slot="actions"` و `slot="extra"` جای خود می‌نشینند.
```html
<kashi-result status="payment-success" card>
  <div slot="actions">
    <button class="k-btn k-btn--primary">مشاهدهٔ سفارش</button>
    <button class="k-btn k-btn--secondary">بازگشت به فروشگاه</button>
  </div>
</kashi-result>
```
attr=status{success | error | info | warning | payment-success | payment-failed | 404 | 403 | 500}[]:لازم
attr=heading{متن}[متن وضعیت]:
attr=description{متن}[متن وضعیت]:خالی یعنی بدون توضیح
attr=heading-level{1 تا 4}[2]:
attr=size{sm | md}[md]:
attr=card{بولی}[]:با قاب
<kashi-result> attrs=[status,heading,description,heading-level,size,card]

### table-of-contents
tags=kashi-toc
import=@kashi-ui/elements/interaction.js src=packages/elements/src/interaction.ts
note: فهرست از headingهای `container` ساخته می‌شود؛ یا `element.items = [{ id, label, level }]`.
```html
<kashi-toc container="main" headings="h2, h3" offset="64" sticky></kashi-toc>
```
attr=container{selector}[main]:
attr=headings{selector}[h2, h3]:
attr=heading{متن}[در این صفحه]:عنوان فهرست
attr=offset{پیکسل}[0]:ارتفاع سرتیتر ثابت
attr=scroll-root{selector}[]:جعبهٔ اسکرول‌شونده؛ پیش‌فرض صفحه
attr=sticky / plain{بولی}[]:
api=kashi-change:detail: { id } بخش فعال
api=element.items:بخش‌ها با JavaScript
<kashi-toc> attrs=[container,headings,heading,offset,scroll-root,sticky,plain] props=[items]

### mention-input
tags=kashi-mention-input
import=@kashi-ui/elements/compose.js src=packages/elements/src/compose.ts
note: افراد با `element.options`: آرایه یا تابعی که Promise برمی‌گرداند.
```html
<kashi-mention-input id="mention-demo" label="نظر" placeholder="با @ کسی را خبر کنید"></kashi-mention-input>
<script>
  document.getElementById("mention-demo").options = [
    { id: "u1", label: "عطیه_عبائیان", description: "طراح محصول", keywords: ["atiyeh"] },
    { id: "u2", label: "سپنتا_پویا", description: "توسعه‌دهندهٔ ارشد", keywords: ["sepanta"] },
  ];
</script>
```
attr=label{متن}[نام فارسی فیلد]:برچسب بالای فیلد؛ بدون آن aria-label بدهید
attr=name{متن}[]:نام فیلد در فرم HTML؛ مقدار خام ارسال می‌شود
attr=value{متن}[]:مقدار اولیه
attr=hint{متن}[]:راهنمای زیر فیلد
attr=error{متن}[]:خطای دلخواه، مثلاً از اعتبارسنجی سرور
attr=required / disabled{بولی}[]:مثل input معمولی
attr=trigger{نویسه}[@]:
attr=rows{عدد}[3]:
api=kashi-change:detail: { value, mentions }
api=kashi-mention:detail: { option }
api=element.options:افراد
api=element.mentions:اشاره‌هایی که در متن هستند
<kashi-mention-input> attrs=[label,hint,error,placeholder,rows,required,disabled,name,trigger] props=[options,value] model=value events=[kashi-change]

### emoji-picker
tags=kashi-emoji-picker
import=@kashi-ui/elements/compose.js src=packages/elements/src/compose.ts
```html
<kashi-emoji-picker inline></kashi-emoji-picker>
```
attr=categories{دسته‌ها با «,»}[همه]:smileys,people,nature,food,…
attr=recent-key{کلید localStorage}[kashi-emoji-recent]:خالی یعنی بدون «اخیر»
attr=inline{بولی}[]:بدون سایه
api=kashi-select:detail: { emoji, name, item }
api=element.items:فهرست سفارشی
<kashi-emoji-picker> attrs=[categories,recent-key,inline] props=[items]

### date-time-picker
tags=kashi-date-time-picker
import=@kashi-ui/elements/compose.js src=packages/elements/src/compose.ts
note: از `kashi-date-picker` و `kashi-time-input` ساخته شده؛ مقدار رشتهٔ محلی مثل `2026-12-15T10:30` است.
```html
<kashi-date-time-picker label="زمان نوبت" min-time="08:00" max-time="20:00" step="30" name="appointment"></kashi-date-time-picker>
```
attr=label{متن}[]:عنوان گروه (legend)
attr=value{YYYY-MM-DDTHH:MM}[]:
attr=min / max{YYYY-MM-DD}[]:بازهٔ تاریخ
attr=min-time / max-time{HH:MM}[]:ساعت کاری
attr=step{دقیقه}[15]:
attr=default-time{HH:MM}[09:00]:
attr=name / required / disabled / hint / error / digits{}[]:
api=kashi-change:detail: { value, date }
api=element.valueAsDate:همان مقدار به شکل Date
<kashi-date-time-picker> attrs=[label,hint,error,value,min,max,min-time,max-time,step,required,disabled,name,digits,default-time] props=[value] model=value events=[kashi-change]

### event-calendar
tags=kashi-event-calendar
import=@kashi-ui/elements/compose.js src=packages/elements/src/compose.ts
note: نمای هفتهٔ نسخهٔ HTML فهرست روزبه‌روز است؛ نمای ساعت‌به‌ساعت فقط در React است.
```html
<kashi-event-calendar date="2026-12-15" events='[{"id":"e1","title":"جلسهٔ هفتگی تیم","start":"2026-12-15T10:00","end":"2026-12-15T11:00"},{"id":"e2","title":"دمو برای مشتری","start":"2026-12-16T14:00","tone":"success"},{"id":"e3","title":"سفر کاری شیراز","start":"2026-12-18","end":"2026-12-20","allDay":true,"tone":"info"}]'></kashi-event-calendar>
```
attr=events{JSON}[]:[{ id, title, start, end?, allDay?, tone? }]
attr=view{month | week}[month]:
attr=date{YYYY-MM-DD}[امروز]:ماه یا هفتهٔ نمایش
attr=holidays{بولی}[true]:تعطیلات رسمی
attr=max-per-day{عدد}[3]:
attr=heading-level{2 تا 4}[2]:
api=kashi-date-click:detail: { date, value }
api=kashi-event-click:detail: { event }
api=kashi-date-change:detail: { date, value } ماه عوض شد
api=element.events:رویدادها با JavaScript
<kashi-event-calendar> attrs=[events,view,date,holidays,max-per-day,now,heading-level] props=[events] onByDefault=[holidays]

### diff-viewer
tags=kashi-diff-viewer
import=@kashi-ui/elements/compose.js src=packages/elements/src/compose.ts
note: متن‌ها در دو `<template data-before>` و `<template data-after>` یا با `element.oldText` و `element.newText` (نام‌های before و after متدهای DOM هستند).
```html
<kashi-diff-viewer heading="settings.json" layout="split">
  <template data-before>
"version": "1.4.0",
"currency": "IRR",
"timeout": 30</template>
  <template data-after>
"version": "1.5.0",
"currency": "IRR",
"timeout": 45,
"retry": 2</template>
</kashi-diff-viewer>
```
attr=heading{متن}[]:
attr=layout{unified | split}[unified]:
attr=context{عدد یا all}[3]:
attr=ignore-whitespace{بولی}[]:
attr=line-numbers{false}[]:پنهان کردن شمارهٔ خط
api=element.oldText / newText:دو متن
<kashi-diff-viewer> attrs=[heading,layout,context,ignore-whitespace,line-numbers] props=[newText,oldText] onByDefault=[line-numbers]

### json-viewer
tags=kashi-json-viewer
import=@kashi-ui/elements/compose.js src=packages/elements/src/compose.ts
note: متن JSON داخل عنصر یا در ویژگی `json`؛ یا داده با `element.data`.
```html
<kashi-json-viewer heading="GET /api/orders/12" expand-depth="2">{"id": 12, "status": "paid", "items": [{"sku": "KSH-101", "qty": 2}], "coupon": null}</kashi-json-viewer>
```
attr=json{متن JSON}[]:
attr=heading{متن}[]:
attr=expand-depth{عدد}[1]:
attr=root-name{متن}[$]:
attr=no-copy / no-controls{بولی}[]:
api=kashi-copy:detail: { path }
api=element.data:داده با JavaScript
<kashi-json-viewer> attrs=[json,heading,expand-depth,root-name,no-copy,no-controls] props=[data]

### tree-view
tags=kashi-tree-view
import=@kashi-ui/elements/nav.js src=packages/elements/src/nav.ts
note: ساختار همان فهرست تودرتوی `<ul>` و `<li>` است (`data-id`، `data-meta`، `data-disabled`) یا `element.items`.
```html
<kashi-tree-view label="فایل‌های پروژه" expanded="src" selected="app">
  <ul>
    <li data-id="src">src
      <ul>
        <li data-id="app" data-meta="۲ کیلوبایت">App.tsx</li>
        <li data-id="main">main.tsx</li>
      </ul>
    </li>
    <li data-id="readme">README.md</li>
  </ul>
</kashi-tree-view>
```
attr=label{متن}[]:نام درخت
attr=selected{شناسه}[]:گرهٔ انتخاب‌شده
attr=expanded{شناسه‌ها با «,»}[]:گره‌های باز
api=kashi-change:detail: { value, node }
api=kashi-expand:detail: { expanded: [...] }
api=element.items:درخت با JavaScript: [{ id, label, children }]
<kashi-tree-view> attrs=[label,selected,expanded] props=[items]

### description-list
tags=kashi-description-list
import=@kashi-ui/elements/description-list.js src=packages/elements/src/description-list.ts
note: هر ردیف یک `<div data-label>` است؛ محتوای HTML (مثل نشان) حفظ می‌شود. مقدار خالی «—» نشان داده و برای صفحه‌خوان «ثبت نشده» خوانده می‌شود.
```html
<kashi-description-list heading="سفارش ۱۴۰۵-۰۹۸۱" columns="2" variant="bordered">
  <div data-label="مشتری">عطیه عبائیان</div>
  <div data-label="وضعیت"><span class="k-badge k-badge--success">پرداخت‌شده</span></div>
  <div data-label="کد رهگیری" data-copyable>58392017</div>
  <div data-label="کد تخفیف"></div>
  <div data-label="نشانی" data-span="full">تهران، خیابان ولیعصر، پلاک ۱۲</div>
</kashi-description-list>
```
attr=heading / heading-level{متن / ۲ تا ۶}[۳]:عنوان بخش و سطح آن
attr=columns{عدد}[2]:تعداد ستون‌ها
attr=layout{horizontal | vertical}[horizontal]:برچسب کنار یا بالای مقدار
attr=variant{plain | bordered}[plain]:با حاشیه و پس‌زمینهٔ برچسب
attr=size{sm | md | lg}[md]:فاصله‌ها و اندازهٔ متن
attr=label-width{طول CSS}[9rem]:پهنای برچسب در چینش افقی
attr=collapse-below{sm | md | lg | none}[md]:زیر این پهنای ظرف، تک‌ستونی می‌شود
attr=empty{متن}[—]:نشانهٔ مقدار خالی
attr=data-span (روی ردیف){عدد یا full}[1]:چند ستون بگیرد
attr=data-copyable / data-copy (روی ردیف){بولی / متن}[]:دکمهٔ کپی؛ data-copy متن کپی را جدا می‌کند
attr=data-hint (روی ردیف){متن}[]:توضیح کوچک زیر مقدار
api=element.items:ردیف‌ها با JavaScript: [{ label, value?, html?, span?, copyable?, hint? }]
api=kashi-copy:detail: { text, label }
<kashi-description-list> attrs=[heading,heading-level,columns,layout,variant,size,label-width,collapse-below,empty] props=[items]

### cascader
tags=kashi-cascader
import=@kashi-ui/elements/cascader.js src=packages/elements/src/cascader.ts
note: گزینه‌ها فهرست تودرتوی `<ul>` و `<li data-value>` است (`data-disabled`، `data-leaf`، `data-keywords`) یا `element.options`. با `name`، مسیر با «/» جدا شده در فرم ارسال می‌شود.
```html
<kashi-cascader label="محل تحویل" name="place" level-labels="استان، شهر، منطقه" value="tehran/tehran-city">
  <ul>
    <li data-value="tehran">تهران
      <ul>
        <li data-value="tehran-city">تهران
          <ul>
            <li data-value="d1">منطقهٔ ۱</li>
            <li data-value="d2">منطقهٔ ۲</li>
          </ul>
        </li>
        <li data-value="shemiranat">شمیرانات</li>
      </ul>
    </li>
    <li data-value="isfahan">اصفهان
      <ul><li data-value="kashan" data-keywords="kashan">کاشان</li></ul>
    </li>
  </ul>
</kashi-cascader>
```
attr=label / hint / error{متن}[]:برچسب، راهنما و پیام خطا
attr=value{مسیر با «/»}[]:مسیر انتخاب‌شده، مثل tehran/tehran-city
attr=level-labels{نام‌ها با «،»}[سطح ۱، سطح ۲…]:نام ستون‌ها برای صفحه‌خوان
attr=change-on-select{بولی}[]:هر سطح قابل انتخاب است
attr=searchable{true | false}[true]:جستجو در همهٔ سطح‌ها با تایپ
attr=placeholder / empty-message{متن}[]:
attr=name / required / disabled / readonly{}[]:مثل فیلدهای فرم
api=element.options:گزینه‌ها: [{ value, label, children?, isLeaf?, disabled?, keywords? }]
api=element.loadChildren:async (option, path) => [...]؛ زیرشاخه هنگام باز شدن
api=element.value:آرایهٔ مسیر، مثل ["tehran", "tehran-city"]
api=element.selectedOptions:گزینه‌های مسیر انتخاب‌شده
api=kashi-change:detail: { value, path }
<kashi-cascader> attrs=[label,hint,error,placeholder,required,disabled,readonly,name,value,change-on-select,searchable,level-labels,empty-message,aria-label] props=[loadChildren,options,value] model=value events=[kashi-change] onByDefault=[searchable]

### tree-select
tags=kashi-tree-select
import=@kashi-ui/elements/tree-select.js src=packages/elements/src/tree-select.ts
note: درخت همان فهرست تودرتوی `<ul>` و `<li data-id>` است (`data-meta`، `data-disabled`، `data-leaf`، `data-keywords`) یا `element.items`. در چندتایی برای هر مقدار یک فیلد پنهان با `name` ساخته می‌شود.
```html
<kashi-tree-select label="دسترسی به واحدها" multiple name="units" expanded="sales" value="east,west">
  <ul>
    <li data-id="sales" data-meta="۴۲ نفر">فروش
      <ul>
        <li data-id="east">شرق کشور</li>
        <li data-id="west">غرب کشور</li>
        <li data-id="online" data-disabled>فروش آنلاین</li>
      </ul>
    </li>
    <li data-id="hr">منابع انسانی</li>
  </ul>
</kashi-tree-select>
```
attr=label / hint / error / placeholder{متن}[]:
attr=multiple{بولی}[]:چند انتخاب با چک‌باکس والد و فرزند
attr=value{شناسه‌ها با «,»}[]:مقدار انتخاب‌شده
attr=check-strategy{child | parent | all}[child]:در چندتایی چه شناسه‌هایی در مقدار بیاید
attr=selectable-parents{true | false}[true]:در تک‌انتخابی، والد هم انتخاب‌شدنی باشد
attr=expanded{شناسه‌ها با «,»}[]:گره‌های باز در شروع
attr=max-tags{عدد}[]:بیشترین برچسب نمایش‌داده؛ بقیه «+۲»
attr=searchable{true | false}[true]:
attr=name / required / disabled / readonly{}[]:
api=element.items:درخت: [{ id, label, children?, isLeaf?, disabled?, meta?, keywords? }]
api=element.loadChildren:async (node) => [...]؛ زیرشاخه هنگام باز شدن
api=element.value:تک‌انتخابی: شناسه؛ چندتایی: آرایه
api=element.close():بستن درخت
api=kashi-change:detail: { value, nodes }
<kashi-tree-select> attrs=[label,hint,error,placeholder,required,disabled,readonly,name,value,multiple,check-strategy,selectable-parents,expanded,searchable,max-tags,empty-message,aria-label] props=[items,loadChildren,value] model=value events=[kashi-change] onByDefault=[searchable,selectable-parents]

### transfer-list
tags=kashi-transfer-list
import=@kashi-ui/elements/transfer.js src=packages/elements/src/transfer.ts
note: هر مورد یک `<option>` است؛ `selected` یعنی در فهرست دوم، `disabled` یعنی جابه‌جا نمی‌شود. با `name` برای هر مورد فهرست دوم یک فیلد پنهان ساخته می‌شود.
```html
<kashi-transfer-list aria-label="دسترسی‌های نقش پشتیبان" name="permissions" source-title="همهٔ دسترسی‌ها" target-title="دسترسی‌های نقش" show-move-all>
  <option value="orders.read" selected>دیدن سفارش‌ها</option>
  <option value="orders.edit">ویرایش سفارش‌ها</option>
  <option value="orders.refund" data-description="فقط با تأیید مدیر مالی">بازپرداخت</option>
  <option value="users.manage" disabled>مدیریت کاربران</option>
</kashi-transfer-list>
```
attr=source-title / target-title{متن}[موجود / انتخاب‌شده]:عنوان دو فهرست
attr=value{کلیدها با «,»}[]:موارد فهرست دوم
attr=show-move-all{بولی}[]:دکمه‌های انتقال همه
attr=searchable{true | false}[true]:جستجو در هر فهرست
attr=height{طول CSS}[17rem]:ارتفاع هر فهرست
attr=empty-message{متن}[]:متن فهرست خالی
attr=name / disabled / aria-label{}[]:aria-label نقش group می‌دهد
api=element.items:موارد: [{ key, label, description?, disabled?, keywords? }]
api=element.value:آرایهٔ کلیدهای فهرست دوم
api=kashi-change:detail: { value, moved, direction }
<kashi-transfer-list> attrs=[source-title,target-title,value,name,disabled,searchable,show-move-all,height,empty-message,aria-label] props=[items,value] model=value events=[kashi-change] onByDefault=[searchable]

### filter-builder
tags=kashi-filter-builder
import=@kashi-ui/elements/filter-builder.js src=packages/elements/src/filter-builder.ts
note: فیلدها و مقدار از نوع JSON هستند؛ مقدار همان ساختار `FilterGroup` در React است و با `matchFilter` از `@kashi-ui/persian` روی ردیف‌ها (در مرورگر یا سرور) اجرا می‌شود. تاریخ‌ها با `kashi-date-picker` انتخاب می‌شوند.
```html
<kashi-filter-builder aria-label="فیلتر سفارش‌ها" name="filter"
  fields='[{"name":"status","label":"وضعیت","type":"select","options":[{"value":"active","label":"فعال"},{"value":"pending","label":"در انتظار"}]},{"name":"amount","label":"مبلغ","type":"money"},{"name":"date","label":"تاریخ","type":"date"},{"name":"customer","label":"مشتری","type":"text"}]'
  value='{"combinator":"and","rules":[{"field":"status","operator":"eq","value":"active"},{"field":"amount","operator":"gt","value":10000000}]}'>
</kashi-filter-builder>
```
attr=fields{JSON}[]:[{ name, label, type: text | number | money | date | select, options?, operators?, unit? }]
attr=value{JSON}[]:{ combinator: and | or, rules: [...] }
attr=max-depth{عدد}[2]:عمق گروه‌ها؛ ۱ یعنی بدون گروه تودرتو
attr=summary{true | false}[true]:خلاصهٔ فارسی زیر شرط‌ها
attr=symbols{بولی}[]:خلاصه با = و > به‌جای «برابر» و «بیشتر از»
attr=name{متن}[]:فیلد پنهان با مقدار JSON برای فرم
attr=disabled / aria-label{}[]:
api=element.fields / element.value:با JavaScript
api=element.summary:خلاصهٔ فارسی فیلتر فعلی
api=kashi-change:detail: { value, summary }
<kashi-filter-builder> attrs=[fields,value,name,max-depth,summary,symbols,disabled,aria-label] props=[fields,value] model=value events=[kashi-change] onByDefault=[summary]

### tour
tags=kashi-tour
import=@kashi-ui/elements/nav.js src=packages/elements/src/nav.ts
note: هر مرحله یک `<div data-target data-title>` است؛ با دکمه‌ای با `data-kashi-tour` یا `element.start()` شروع می‌شود.
```html
<button class="k-btn k-btn--primary" id="tour-start" data-kashi-tour="intro">شروع تور</button>
<kashi-tour id="intro">
  <div data-target="#tour-start" data-title="شروع از اینجا">با این دکمه تور دوباره شروع می‌شود.</div>
  <div data-target=".page-head h1" data-title="عنوان صفحه">نام کامپوننت و توضیح کوتاهش.</div>
</kashi-tour>
```
attr=data-target / data-title{روی هر مرحله}[]:انتخابگر CSS بخش و عنوان مرحله
api=element.start() / stop():شروع و پایان
api=kashi-finish:پس از آخرین مرحله
api=element.steps:مراحل با JavaScript: [{ target, title, content }]
<kashi-tour> attrs=[] props=[steps]

### splitter
tags=kashi-splitter
import=@kashi-ui/elements/nav.js src=packages/elements/src/nav.ts
```html
<kashi-splitter size="35" height="12rem">
  <div style="padding: 1rem">فهرست</div>
  <div style="padding: 1rem">جزئیات</div>
</kashi-splitter>
```
attr=size{درصد}[40]:اندازهٔ اولیهٔ پنل اول
attr=min / max{درصد}[15 / 85]:محدودهٔ اندازه
attr=orientation{vertical}[]:پنل‌ها زیر هم
attr=height / label{طول CSS / متن}[]:ارتفاع و نام جداکننده
api=kashi-change:detail: { value }
<kashi-splitter> attrs=[size,min,max,orientation,label,height] props=[value] model=value events=[kashi-change]

### side-nav
tags=kashi-side-nav
import=@kashi-ui/elements/nav.js src=packages/elements/src/nav.ts
note: همان HTML منوی کناری (تب HTML بالای صفحه) را داخلش بگذارید؛ زیرمنوها با کلیک باز و بسته می‌شوند.
```html
<kashi-side-nav>
  <nav class="k-sidenav" aria-label="اصلی">
    <ul class="k-sidenav__group" role="list">
      <li><a class="k-sidenav__item" href="#" aria-current="page"><span class="k-sidenav__text">داشبورد</span></a></li>
      <li><button type="button" class="k-sidenav__item" aria-expanded="false" aria-controls="nav-orders"><span class="k-sidenav__text">سفارش‌ها</span></button>
        <ul class="k-sidenav__sub" id="nav-orders" role="list" hidden>
          <li><a class="k-sidenav__item" href="#"><span class="k-sidenav__text">همه</span></a></li>
          <li><a class="k-sidenav__item" href="#"><span class="k-sidenav__text">در انتظار</span></a></li>
        </ul>
      </li>
    </ul>
  </nav>
</kashi-side-nav>
```
attr=collapsed{بولی}[]:فقط آیکون‌ها، با نام در راهنما
api=kashi-toggle:باز و بسته شدن زیرمنو؛ detail: { id, open }
<kashi-side-nav> attrs=[collapsed]

### input
tags=kashi-input,kashi-textarea
import=@kashi-ui/elements/basic.js src=packages/elements/src/basic.ts
note: `input` و `textarea` واقعی داخل عنصرند و با `name` مستقیم در فرم ارسال می‌شوند؛ ویژگی‌هایی مثل `type`، `maxlength` و `autocomplete` همان‌جا می‌روند.
use kashi-input: فیلد یک‌خطی؛ با type="password" دکمهٔ نمایش رمز
use kashi-textarea: متن چندخطی؛ rows و autoresize
```html
<kashi-input label="ایمیل" name="email" type="email" placeholder="you@example.com" clearable></kashi-input>
<kashi-input label="رمز عبور" name="password" type="password" hint="حداقل ۸ نویسه"></kashi-input>
<kashi-textarea label="توضیحات" name="bio" maxlength="200" show-count optional></kashi-textarea>
```
attr=label / hint / error / placeholder{متن}[]:برچسب، راهنما، خطا و متن خالی
attr=type / name / value / autocomplete / inputmode{}[text]:مثل input معمولی
attr=clearable{بولی}[]:دکمهٔ پاک کردن وقتی متن دارد
attr=revealable{false}[]:رمز بدون دکمهٔ نمایش
attr=show-count / maxlength{بولی / عدد}[]:شمارندهٔ نویسه، مثل «۱۲ / ۲۰۰»
attr=loading{بولی}[]:اسپینر در انتهای فیلد، مثلاً هنگام بررسی نام کاربری
attr=variant{code}[]:کد، کلید و شناسه: تک‌فاصله و چپ‌به‌راست، placeholder فارسی
attr=optional{متن}[اختیاری]:نشان «اختیاری» کنار برچسب
attr=size / required / disabled / readonly{sm | lg / بولی}[]:اندازه و حالت‌ها
api=kashi-change:با هر تایپ؛ detail: { value }
api=kashi-clear:پس از پاک کردن با دکمه
<kashi-input> attrs=[label,hint,error,type,required,disabled,readonly,clearable,revealable,show-count,loading,size,optional,aria-label,value,variant,name,placeholder,autocomplete,inputmode,maxlength,minlength,pattern,min,max,step,dir,spellcheck] props=[value] model=value events=[kashi-change] onByDefault=[revealable]
<kashi-textarea> attrs=[label,hint,error,type,required,disabled,readonly,clearable,revealable,show-count,loading,size,optional,aria-label,value,variant,name,placeholder,autocomplete,inputmode,maxlength,minlength,pattern,min,max,step,dir,spellcheck,rows,autoresize] props=[value] model=value events=[kashi-change] onByDefault=[revealable]

### banner
tags=kashi-banner
import=@kashi-ui/elements/basic.js src=packages/elements/src/basic.ts
note: متن خود عنصر است؛ عنصرهای `slot="actions"` کنار متن و `slot="icon"` پیش از آن می‌آیند. با `remember` بستن اطلاعیه در همان مرورگر یادش می‌ماند.
```html
<kashi-banner tone="brand" dismissible remember="v25">
  نسخهٔ <strong>۰.۲۵</strong> منتشر شد: همهٔ کامپوننت‌ها حالا بدون React هم هستند.
  <a slot="actions" class="k-btn k-btn--secondary k-btn--sm" href="/docs/web-components/">ببینید</a>
</kashi-banner>
```
attr=tone{brand | warning | error}[neutral]:رنگ اطلاعیه
attr=dismissible{بولی}[]:دکمهٔ بستن
attr=remember{کلید}[]:پس از بستن، دیگر نمایش داده نشود (localStorage)
attr=flush{بولی}[]:بدون حاشیه و گوشه، برای بالای صفحه
attr=label / close-label{متن}[اطلاعیه / بستن اطلاعیه]:نام‌ها برای صفحه‌خوان
api=kashi-close:پیش از بستن؛ با event.preventDefault() بسته نمی‌شود
api=element.close():بستن با JavaScript
<kashi-banner> attrs=[tone,flush,label,dismissible,close-label,remember]

### appointment
tags=kashi-appointment-picker
import=@kashi-ui/elements/appointment.js src=packages/elements/src/appointment.ts
note: با `name` دو فیلد `visit_date` و `visit_time` ارسال می‌شوند؛ ساعت‌های دلخواه هر روز با `element.getSlots`.
```html
<kashi-appointment-picker name="visit" from="09:00" to="17:00" step="30" booked='{"2026-11-04": ["09:30", "10:00"]}'></kashi-appointment-picker>
```
attr=start{YYYY-MM-DD}[امروز]:اولین روز
attr=days{عدد}[7]:تعداد روزها
attr=from / to / step{HH:MM / دقیقه}[09:00 / 17:00 / 30]:ساعت کاری و طول هر نوبت
attr=booked{JSON}[]:نوبت‌های پر: {"2026-11-04": ["09:30"]}
attr=closed{false}[]:همهٔ روزها باز، حتی جمعه و تعطیلات
attr=value{«2026-11-04 10:30»}[]:نوبت اولیه
attr=label / name / digits{}[انتخاب نوبت]:برچسب، نام فرم و خط ارقام
api=kashi-change:detail: { date: "YYYY-MM-DD", time, value }
api=element.getSlots:(date) => ["09:00", { time, available }]
api=element.isClosed:(date) => boolean برای روزهای تعطیل دلخواه
api=element.value:{ date, time }
<kashi-appointment-picker> attrs=[start,days,from,to,step,booked,closed,label,name,digits,value] props=[value] model=value events=[kashi-change] onByDefault=[closed]

### badge
tags=kashi-badge
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
note: متن خود عنصر متن نشان است و `slot="icon"` آیکون پیش از آن. با `removable`، رویداد `kashi-remove` قابل لغو است و بدون لغو خود نشان حذف می‌شود.
```html
<kashi-badge tone="success" dot>فعال</kashi-badge>
<kashi-badge tone="brand" variant="solid">جدید</kashi-badge>
<kashi-badge tone="warning" variant="outline">در انتظار</kashi-badge>
<kashi-badge removable>تهران</kashi-badge>
```
attr=tone{neutral | brand | info | success | warning | error}[neutral]:رنگ
attr=variant{soft | solid | outline}[soft]:ظاهر
attr=size{sm | md | lg}[md]:اندازه
attr=dot / square{بولی}[]:نقطهٔ رنگی و گوشهٔ کم
attr=removable / remove-label{بولی / متن}[حذف {متن}]:دکمهٔ حذف، مثل برچسب فیلتر
attr=pulse{بولی}[]:نقطهٔ تپنده
api=kashi-remove:پیش از حذف؛ با event.preventDefault() حذف نمی‌شود
<kashi-badge> attrs=[tone,variant,size,dot,pulse,square,removable,remove-label]

### avatar
tags=kashi-avatar,kashi-avatar-group
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
use kashi-avatar: تصویر یا حروف اول؛ اگر تصویر بارگذاری نشود حروف اول می‌آید
use kashi-avatar-group: آواتارهای روی هم؛ با max بقیه «+n» می‌شوند
```html
<kashi-avatar name="عطیه عبائیان" color="auto" status="online"></kashi-avatar>
<kashi-avatar name="سپنتا پویا" size="lg" brand></kashi-avatar>
<kashi-avatar-group max="3">
  <kashi-avatar name="مریم کاظمی" color="auto"></kashi-avatar>
  <kashi-avatar name="رضا احمدی" color="auto"></kashi-avatar>
  <kashi-avatar name="نگار صادقی" color="auto"></kashi-avatar>
  <kashi-avatar name="حسین نوری" color="auto"></kashi-avatar>
</kashi-avatar-group>
```
attr=name{متن}[]:نام شخص؛ برای صفحه‌خوان و حروف اول
attr=src{نشانی}[]:تصویر
attr=size{xs | sm | md | lg | xl | 2xl}[md]:اندازه
attr=color{auto | brand | info | success | warning | error}[neutral]:auto یعنی رنگ ثابت از روی نام
attr=status / status-label{online | offline | busy | away}[]:نشان وضعیت
attr=square / brand{بولی}[]:گوشهٔ کم و رنگ برند
attr=max / more-label{عدد / متن}[]:kashi-avatar-group: حداکثر تعداد و برچسب «+n» ({n})
<kashi-avatar> attrs=[name,src,size,square,brand,color,status,status-label]
<kashi-avatar-group> attrs=[max,size,more-label]

### divider
tags=kashi-divider
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
note: کلید میان‌بر فقط CSS است: `<kbd class="k-kbd">Ctrl</kbd>`.
```html
<kashi-divider></kashi-divider>
<kashi-divider label="یا"></kashi-divider>
```
attr=label{متن}[]:متن وسط خط
attr=vertical{بولی}[]:جداکنندهٔ عمودی داخل ردیف
attr=variant / align{dashed | star / start | end}[]:شکل خط و جای متن
<kashi-divider> attrs=[label,vertical,variant,align]

### skeleton
tags=kashi-skeleton
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
note: اسکلت تزئینی است؛ روی ظرف والد `aria-busy="true"` بگذارید.
```html
<div aria-busy="true" style="display: flex; gap: 0.75rem; align-items: center">
  <kashi-skeleton circle width="48"></kashi-skeleton>
  <div style="flex: 1"><kashi-skeleton lines="2"></kashi-skeleton></div>
</div>
```
attr=width / height{عدد (پیکسل) یا اندازهٔ CSS}[]:ابعاد
attr=circle{بولی}[]:دایره، مثل جای آواتار
attr=lines{عدد}[]:چند خط متن
attr=animation{wave | pulse | none}[wave]:نوع حرکت
<kashi-skeleton> attrs=[width,height,circle,lines,animation]

### card
tags=kashi-card
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
note: محتوای خود عنصر بدنهٔ کارت است؛ `slot="media"` تصویر بالا، `slot="actions"` دکمه‌های سربرگ و `slot="footer"` پایین کارت.
```html
<kashi-card heading="اشتراک سالانه" description="تمدید خودکار در ۱ فروردین" style="max-width: 22rem">
  <button slot="actions" class="k-btn k-btn--tertiary k-btn--sm">ویرایش</button>
  <p>۱۲ ماه دسترسی کامل به همهٔ امکانات، با پشتیبانی تلفنی.</p>
  <div slot="footer"><button class="k-btn k-btn--primary k-btn--sm">تمدید</button></div>
</kashi-card>
```
attr=heading / description{متن}[]:عنوان و توضیح سربرگ
attr=heading-level{۱ تا ۶}[3]:سطح عنوان، هماهنگ با ساختار صفحه
attr=variant{outlined | elevated | filled}[outlined]:ظاهر
attr=padding{none | sm | md | lg}[md]:فاصلهٔ داخلی
attr=flat / interactive{بولی}[]:بدون سایه و قابل‌کلیک (با a.k-card__link داخلش)
attr=selected / loading{بولی}[]:قاب انتخاب و نوار بارگذاری
attr=orientation{vertical | horizontal}[vertical]:تصویر بالا یا کنار متن
<kashi-card> attrs=[heading,description,heading-level,variant,padding,flat,interactive,selected,orientation,loading]

### empty-state
tags=kashi-empty-state
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
note: `slot="actions"` دکمه‌ها و `slot="icon"` آیکون دلخواه.
```html
<kashi-empty-state preset="no-results" bordered>
  <button slot="actions" class="k-btn k-btn--secondary k-btn--sm">پاک کردن فیلترها</button>
</kashi-empty-state>
```
attr=preset{no-data | no-results | error | offline | no-access | done}[]:آیکون، عنوان و توضیح آماده (فارسی و انگلیسی)
attr=heading / description{متن}[]:عنوان و توضیح دلخواه
attr=size{sm | md | lg}[md]:اندازه
attr=bordered{بولی}[]:قاب خط‌چین
<kashi-empty-state> attrs=[preset,heading,description,size,bordered]

### stat-card
tags=kashi-stat-card
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
note: بقیهٔ محتوای عنصر (مثلاً `<kashi-sparkline>`) پایین کارت می‌آید؛ `slot="icon"` آیکون کنار برچسب.
```html
<kashi-stat-card label="فروش این ماه" value="۴۸٬۲۰۰٬۰۰۰" unit="تومان" change="12.5" caption="نسبت به ماه قبل" style="max-width: 18rem"></kashi-stat-card>
```
attr=label / value / unit{متن}[]:نام شاخص، عدد و واحد
attr=change{عدد}[]:درصد تغییر؛ مثبت افزایش، منفی کاهش
attr=invert-trend{بولی}[]:کاهش خوب است، مثل نرخ خطا
attr=caption{متن}[]:متن کنار روند
attr=loading{بولی}[]:aria-busy هنگام بارگذاری
attr=variant{card | tinted | plain}[card]:ظاهر
attr=size{sm | md}[md]:اندازه
<kashi-stat-card> attrs=[label,value,unit,change,invert-trend,caption,loading,up-label,down-label,flat-label,variant,size]

### alert
tags=kashi-alert
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
note: متن خود عنصر توضیح هشدار است؛ `slot="actions"` دکمه‌ها و `slot="icon"` آیکون دلخواه. خطا و هشدار با role="alert" فوراً خوانده می‌شوند.
```html
<kashi-alert tone="warning" heading="پرداخت در انتظار تأیید" dismissible>
  تأیید بانک ممکن است تا ۷۲ ساعت طول بکشد.
  <a slot="actions" class="k-btn k-btn--secondary k-btn--sm" href="#">پیگیری</a>
</kashi-alert>
```
attr=tone{neutral | brand | info | success | warning | error}[neutral]:رنگ و آیکون
attr=heading{متن}[]:عنوان
attr=tinted{بولی}[]:پس‌زمینهٔ رنگی کم‌رنگ
attr=layout / size{banner / sm}[card / md]:تمام‌عرض و فشرده
attr=dismissible / close-label{بولی / متن}[بستن]:دکمهٔ بستن
attr=icon{false}[]:بدون آیکون
api=kashi-close:پیش از پنهان شدن؛ با event.preventDefault() بسته نمی‌شود
api=element.close():بستن با JavaScript
<kashi-alert> attrs=[tone,heading,tinted,layout,size,dismissible,close-label,icon] onByDefault=[icon]

### navigation-bar
tags=kashi-navigation-bar
import=@kashi-ui/elements/navigation.js src=packages/elements/src/navigation.ts
note: هر فرزند یک مقصد است: `<a href>` یا `<button>` با یک `<svg>` و متن. `<svg data-active>` آیکون حالت فعال است.
```html
<kashi-navigation-bar value="home" style="max-width: 24rem">
  <a href="#home" data-value="home"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3.5 8.5 10 3l6.5 5.5V16a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1Z"/></svg>خانه</a>
  <a href="#search" data-value="search"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="9" cy="9" r="5.5"/><path d="m13.2 13.2 3.3 3.3"/></svg>جستجو</a>
  <a href="#cart" data-value="cart" data-badge="3"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 6.5h12l-1 10H5ZM7 6.5a3 3 0 0 1 6 0"/></svg>سبد خرید</a>
  <a href="#me" data-value="me" data-badge><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10" cy="6.5" r="3"/><path d="M4 16.5c1-3 3.3-4 6-4s5 1 6 4"/></svg>حساب من</a>
</kashi-navigation-bar>
```
attr=value{متن}[اولین مقصد]:مقصد فعال، همان data-value
attr=labels{always | selected | never}[always]:متن همه، فقط مقصد فعال یا هیچ‌کدام
attr=fixed / mobile-only{بولی}[]:چسبیده به پایین صفحه؛ پنهان از ۴۸rem به بالا
attr=label{متن}[پیمایش اصلی]:نام نوار برای صفحه‌خوان
attr=data-badge{عدد}[]:روی فرزند: شمارنده؛ خالی فقط نقطه
api=kashi-change:با { value } هنگام رفتن به مقصد
<kashi-navigation-bar> attrs=[value,labels,fixed,mobile-only,label] props=[value] model=value events=[kashi-change]

### list
tags=kashi-list,kashi-list-item
import=@kashi-ui/elements/navigation.js src=packages/elements/src/navigation.ts
note: فرزندهای ردیف با `slot` جا می‌گیرند: `leading`، `trailing` و `action` (کارهای پشت ردیف). ردیف را با انگشت بکشید یا «⋯» را بزنید. `kashi-remove` قابل لغو است؛ بدون لغو، ردیف خودش حذف می‌شود.
use kashi-list: فهرست و عنوانش
use kashi-list-item: یک ردیف
```html
<kashi-list header="پیام‌ها" variant="card" style="max-width: 26rem">
  <kashi-list-item heading="عطیه عبائیان" description="فاکتور را فرستادم؛ نگاه می‌کنید؟" interactive removable>
    <kashi-avatar slot="leading" name="عطیه عبائیان" color="auto"></kashi-avatar>
    <span slot="trailing">۱۰:۲۴</span>
    <button slot="action" data-value="archive">بایگانی</button>
  </kashi-list-item>
  <kashi-list-item heading="تنظیمات اعلان" description="پیشنهادها و وضعیت سفارش" href="#settings"></kashi-list-item>
</kashi-list>
```
attr=header / label{متن}[]:عنوان بالای فهرست؛ نام فقط برای صفحه‌خوان
attr=variant{plain | card}[plain]:با قاب یا بدون آن
attr=divided{true | false}[true]:خط بین ردیف‌ها
attr=size{sm | md}[md]:فشردگی ردیف‌ها
attr=heading / description{متن}[]:خط اول و دوم ردیف
attr=href / interactive{متن / بولی}[]:کل ردیف پیوند یا دکمه
attr=removable / selected / disabled / chevron{بولی}[]:دکمهٔ حذف، ردیف فعلی، غیرفعال و فلش
attr=value{متن}[عنوان ردیف]:شناسهٔ ردیف در رویدادها
api=kashi-select:با { value } هنگام زدن ردیف
api=kashi-action:با { value } برای کارهای پشت ردیف
api=kashi-remove:قابل لغو، پیش از حذف ردیف
api=item.open:دکمه‌های پشت ردیف باز باشند
<kashi-list> attrs=[header,label,variant,divided,size] onByDefault=[divided]
<kashi-list-item> attrs=[value,heading,description,href,interactive,chevron,selected,disabled,removable] props=[open]

### split-button
tags=kashi-split-button
import=@kashi-ui/elements/actions.js src=packages/elements/src/actions.ts
note: فرزندها همان گزینه‌های `kashi-dropdown-menu` هستند، با زیرمنوی `data-submenu`.
```html
<kashi-split-button label="انتشار" menu-label="گزینه‌های انتشار">
  <button data-value="schedule">انتشار زمان‌بندی‌شده</button>
  <button data-value="draft">ذخیرهٔ پیش‌نویس</button>
  <hr>
  <button data-value="discard" data-tone="danger">دور ریختن تغییرها</button>
</kashi-split-button>
```
attr=label / menu-label{متن}[]:متن کار اصلی و نام دکمهٔ منو
attr=variant{primary | secondary | outline | danger}[primary]:ظاهر
attr=size{xs | sm | md | lg | xl}[md]:اندازه
attr=disabled / loading / block{بولی}[]:حالت‌ها
attr=side{bottom | top}[bottom]:جهت باز شدن منو
api=kashi-action:کار اصلی زده شد
api=kashi-select:با { value } برای گزینه‌های منو
<kashi-split-button> attrs=[label,menu-label,variant,size,disabled,loading,block,side,type]

### fab
tags=kashi-fab,kashi-fab-menu
import=@kashi-ui/elements/actions.js src=packages/elements/src/actions.ts
note: بدون آیکون، «+» می‌گیرد. آیکون `kashi-fab` فرزندش است و در منو `<svg slot="icon">`.
use kashi-fab: دکمهٔ یک کار
use kashi-fab-menu: دکمه با منوی چند کار
```html
<div style="display: flex; align-items: end; gap: 1.5rem; min-height: 13rem">
  <kashi-fab label="سفارش تازه" extended></kashi-fab>
  <kashi-fab-menu label="افزودن">
    <button data-value="invoice">فاکتور تازه</button>
    <button data-value="customer">مشتری تازه</button>
  </kashi-fab-menu>
</div>
```
attr=label{متن}[]:کار دکمه؛ لازم
attr=extended{بولی}[]:متن کنار آیکون
attr=variant{primary | secondary | surface}[primary]:رنگ
attr=size{sm | md | lg}[md]:۴۰، ۵۶ یا ۷۲ پیکسل
attr=fixed{start | end}[]:ثابت گوشهٔ پایین صفحه
attr=href / disabled{متن / بولی}[]:پیوند به‌جای دکمه؛ غیرفعال (kashi-fab)
api=click:رویداد معمولی مرورگر (kashi-fab)
api=kashi-select:با { value } (kashi-fab-menu)
<kashi-fab> attrs=[label,extended,variant,size,fixed,href,disabled]
<kashi-fab-menu> attrs=[label,extended,variant,size,fixed,align]

### data-import
tags=kashi-data-import
import=@kashi-ui/elements/importer.js src=packages/elements/src/importer.ts
```html
<kashi-data-import file-name="staff" fields='[{"key":"name","label":"نام","required":true},{"key":"nid","label":"کد ملی","type":"nationalId","required":true,"unique":true},{"key":"mobile","label":"موبایل","type":"mobile"},{"key":"iban","label":"شبا","type":"iban"}]'></kashi-data-import>
```
attr=fields{JSON}[[]]:[{ key, label, type, required, unique, options, aliases, min, max }]
attr=file-name{متن}[kashi-import]:نام فایل نمونه و فایل خطاها
attr=page-size{عدد}[20]:تعداد ردیف در هر صفحهٔ بررسی
attr=max-size{عدد}[20971520]:بیشترین اندازهٔ فایل، بایت
attr=skip-invalid{false}[]:تا خطا هست ثبت نشود
attr=template{false}[]:بدون دکمهٔ فایل نمونه
attr=label{متن}[]:نام این بخش برای صفحه‌خوان
api=kashi-import:پس از ثبت؛ detail: { rows }
api=element.onImport:تابع ثبت؛ اگر Promise بدهد «در حال ثبت» و پیام شکست هم هست
api=element.fields:همان ستون‌ها با JavaScript، همراه validate
api=element.load(name, blob) / element.reset():دادن فایل از کد خودتان و برگشت به گام اول
<kashi-data-import> attrs=[fields,label,template,skip-invalid,digits,file-name,page-size,max-size] props=[fields] onByDefault=[skip-invalid,template]

### pivot-table
tags=kashi-pivot-table
import=@kashi-ui/elements/reports.js src=packages/elements/src/reports.ts
```html
<kashi-pivot-table caption="فروش" rows="category,product" columns="month" values="amount" configurable exportable
  fields='[{"key":"category","label":"دسته"},{"key":"product","label":"کالا"},{"key":"month","label":"ماه","order":["فروردین","اردیبهشت"]},{"key":"amount","label":"فروش","kind":"measure"}]'
  data='[{"category":"ادویه","product":"زعفران","month":"فروردین","amount":1250},{"category":"ادویه","product":"هل","month":"اردیبهشت","amount":390},{"category":"نوشیدنی","product":"چای","month":"فروردین","amount":840},{"category":"نوشیدنی","product":"قهوه","month":"اردیبهشت","amount":920}]'></kashi-pivot-table>
```
attr=data{JSON}[[]]:ردیف‌های خام
attr=fields{JSON}[[]]:[{ key, label, kind, order }]؛ kind: measure یعنی عدد
attr=rows / columns{متن}[]:کلید فیلدها با ویرگول
attr=values{متن}[]:کلید عددها؛ با محاسبه: amount:avg,qty:sum
attr=aggregate{sum | count | avg | min | max | distinct}[sum]:محاسبهٔ پیش‌فرض
attr=caption{متن}[]:عنوان جدول
attr=hide-caption{بولی}[]:عنوان فقط برای صفحه‌خوان
attr=configurable{بولی}[]:کاربر چینش را عوض کند
attr=exportable{بولی}[]:خروجی اکسل
attr=export-name{متن}[kashi-pivot]:نام فایل خروجی
attr=collapsed{بولی}[]:گروه‌ها بسته شروع شوند
attr=totals{false}[]:بدون جمع
attr=max-height{متن}[]:ارتفاع جدول، مثل 28rem
api=kashi-change:تغییر چینش؛ detail: { rows, columns, values }
api=element.data / element.fields:همان داده با JavaScript؛ fields تابع value و format هم می‌گیرد
<kashi-pivot-table> attrs=[data,fields,rows,columns,values,aggregate,caption,hide-caption,configurable,exportable,export-name,collapsed,totals,max-height,digits] props=[data,fields] onByDefault=[totals]

### org-chart
tags=kashi-org-chart
import=@kashi-ui/elements/reports.js src=packages/elements/src/reports.ts
note: فهرست تودرتوی HTML بدون JavaScript هم خوانده می‌شود. روی هر `li`: `data-id`، `data-title`، `data-avatar` (نشانی عکس یا none) و `data-meta`.
```html
<kashi-org-chart selectable label="ساختار شرکت">
  <ul>
    <li data-id="ceo" data-title="مدیرعامل">نرگس کریمی
      <ul>
        <li data-id="cto" data-title="مدیر فنی">سامان راد</li>
        <li data-id="cfo" data-title="مدیر مالی">رضا فرهمند</li>
      </ul>
    </li>
  </ul>
</kashi-org-chart>
```
attr=items{JSON}[]:به‌جای فهرست HTML: [{ id, name, title, avatar, meta, children }]
attr=selectable{بولی}[]:کارت‌ها انتخاب‌شدنی
attr=selected{متن}[]:شناسهٔ انتخاب‌شده
attr=collapsed{متن}[]:شناسهٔ شاخه‌های بسته با ویرگول
attr=collapsible{false}[]:شاخه‌ها بسته نشوند
attr=layout{auto | list}[auto]:کنار هم یا فهرست
attr=label{متن}[چارت سازمانی]:نام برای صفحه‌خوان
api=kashi-select:با { id, node }
api=kashi-toggle:با { id, open }
api=element.items:همان داده با JavaScript
<kashi-org-chart> attrs=[items,label,layout,selectable,selected,collapsed,collapsible,digits] props=[items,selected] onByDefault=[collapsible]

### barcode
tags=kashi-barcode
import=@kashi-ui/elements/barcode.js src=packages/elements/src/barcode.ts
```html
<kashi-barcode value="626000000001" format="ean13"></kashi-barcode>
<kashi-barcode value="KSH-1405-0231"></kashi-barcode>
```
attr=value{متن}[]:مقدار؛ برای EAN با یا بدون رقم کنترل
attr=format{code128 | ean13 | ean8}[code128]:نوع بارکد
attr=module-width{عدد}[2]:پهنای باریک‌ترین خط، پیکسل
attr=height{عدد}[64]:بلندی خط‌ها، پیکسل
attr=show-text{false}[]:بدون نوشتهٔ زیر خط‌ها
attr=label{متن}[]:نام برای صفحه‌خوان
<kashi-barcode> attrs=[value,format,module-width,height,show-text,label] props=[value] model=value events=[kashi-change] onByDefault=[show-text]

### barcode-scanner
tags=kashi-barcode-scanner
import=@kashi-ui/elements/barcode.js src=packages/elements/src/barcode.ts
```html
<kashi-barcode-scanner continuous></kashi-barcode-scanner>
```
attr=formats{متن}[ean13,ean8,code128,qr]:کدهایی که خوانده می‌شوند، با ویرگول
attr=continuous{بولی}[]:پس از هر کد روشن بماند
attr=auto-start{بولی}[]:با باز شدن صفحه روشن شود
attr=manual{false}[]:بدون نوشتن دستی
attr=photo{false}[]:بدون خواندن از عکس
attr=label{متن}[اسکن بارکد]:نام برای صفحه‌خوان
api=kashi-scan:با { value, format }
api=element.start() / element.stop():روشن و خاموش کردن دوربین
api=element.detect:خوانندهٔ اضافه برای QR در Safari و Firefox
<kashi-barcode-scanner> attrs=[formats,continuous,auto-start,manual,photo,label] onByDefault=[manual,photo]

### reasoning
tags=kashi-reasoning
import=@kashi-ui/elements/ai.js src=packages/elements/src/ai.ts
note: متن آزاد مدل را درون عنصر بگذارید؛ پیش از مراحل می‌آید.
```html
<kashi-reasoning open seconds="6" steps='[{"title":"خواندن سفارش ۱۲۴۸","detail":"سه کالا، ارسال به شیراز"},{"title":"پیدا کردن قانون بازگشت"},{"title":"نوشتن پاسخ","status":"running"}]'></kashi-reasoning>
```
attr=steps{JSON}[[]]:[{ title, detail, status }]؛ status: pending، running، done، error
attr=thinking{بولی}[]:در حال فکر کردن؛ باز می‌ماند
attr=seconds{عدد}[]:زمان فکر کردن
attr=heading{متن}[]:عنوان دلخواه
attr=open{بولی}[]:باز یا open="false" بسته
attr=variant{plain | card}[plain]:ساده یا با قاب
api=kashi-toggle:با { open }
api=element.steps:همان مراحل با JavaScript
<kashi-reasoning> attrs=[steps,thinking,seconds,heading,open,variant] props=[steps]

### sources
tags=kashi-sources,kashi-citation
import=@kashi-ui/elements/ai.js src=packages/elements/src/ai.ts
note: نشانی ناامن مثل `javascript:` پیوند نمی‌شود.
```html
<p>تا ۷ روز می‌توانید برگردانید<kashi-citation index="1" heading="شرایط بازگشت کالا" url="https://shop.example.ir/returns"></kashi-citation></p>
<kashi-sources items='[{"title":"شرایط بازگشت کالا","url":"https://shop.example.ir/returns"},{"title":"زمان برگشت پول","url":"https://help.example.com/refund"}]'></kashi-sources>
```
attr=items{JSON}[[]]:[{ title, url, snippet, site, meta }]
attr=max{عدد}[4]:بیشتر از این پشت دکمه می‌رود
attr=layout{cards | list | chips}[cards]:
attr=label{متن}[منابع]:عنوان
attr=id-prefix{متن}[]:پیشوند شناسهٔ هر منبع
attr=index / heading / url / site / href{}[]:ویژگی‌های kashi-citation
api=element.items:همان منابع با JavaScript
<kashi-sources> attrs=[items,max,layout,label,id-prefix,digits] props=[items]
<kashi-citation> attrs=[index,heading,url,site,href,digits]

### tool-call
tags=kashi-tool-call
import=@kashi-ui/elements/ai.js src=packages/elements/src/ai.ts
```html
<kashi-tool-call name="جستجوی سفارش" tool="find_order" seconds="0.8" input='{"order":1248}' output="سفارش پیدا شد: ارسال به شیراز"></kashi-tool-call>
<kashi-tool-call name="ثبت درخواست بازگشت" status="error" error="سرویس انبار جواب نداد." retry></kashi-tool-call>
```
attr=name{متن}[]:نامی که کاربر می‌فهمد
attr=tool{متن}[]:نام فنی
attr=status{waiting | running | done | error}[done]:
attr=input / output{متن}[]:ورودی و نتیجه
attr=error{متن}[]:پیام خطا
attr=seconds{عدد}[]:زمان اجرا
attr=open{بولی}[]:جزئیات باز
attr=retry / cancelable{بولی}[]:دکمهٔ «اجرای دوباره» و «توقف»
attr=variant{card | plain}[card]:با قاب یا بدون قاب
api=kashi-retry / kashi-cancel:دکمه‌ها
api=kashi-toggle:با { open }
api=element.input / element.output:متن یا شیء
<kashi-tool-call> attrs=[name,tool,status,input,output,error,seconds,open,retry,cancelable,variant,digits] props=[input,output]

### approval-card
tags=kashi-approval-card
import=@kashi-ui/elements/ai.js src=packages/elements/src/ai.ts
```html
<kashi-approval-card heading="ارسال ایمیل به سارا امینی" rememberable details='[["گیرنده","sara@example.ir"],["موضوع","بازگشت سفارش ۱۲۴۸"]]'>
  <p>سلام سارا، درخواست شما ثبت شد.</p>
</kashi-approval-card>
```
attr=heading / description{متن}[]:
attr=details{JSON}[[]]:[["عنوان", "مقدار"]]
attr=tone{neutral | danger}[neutral]:کار برگشت‌ناپذیر
attr=status{pending | approved | rejected | expired}[]:نتیجه از بیرون
attr=rememberable{بولی}[]:تیک «دیگر نپرس»
attr=approve-label / reject-label / remember-label{متن}[]:
attr=heading-level{1 تا 6}[3]:
attr=variant{card | compact}[card]:کامل یا یک ردیف
api=kashi-approve:با { remember }
api=kashi-reject:رد
api=element.onApprove / element.onReject:تابعی که می‌تواند Promise بدهد
api=element.details:همان جزئیات با JavaScript
<kashi-approval-card> attrs=[heading,description,details,tone,status,rememberable,approve-label,reject-label,remember-label,variant,heading-level] props=[details]

### message-feedback
tags=kashi-message-feedback
import=@kashi-ui/elements/ai.js src=packages/elements/src/ai.ts
```html
<kashi-message-feedback></kashi-message-feedback>
```
attr=label{متن}[این پاسخ به کارتان آمد؟]:پرسش
attr=value{up | down}[]:رأی قبلی
attr=reasons{JSON}[]:دلیل‌های دلخواه؛ [] بدون دلیل
attr=comment{false}[]:بدون کادر توضیح
attr=quick{بولی}[]:فقط رأی، بدون فرم
attr=variant{icons | labels}[icons]:با متن یا بدون آن
api=kashi-change:با { value }
api=kashi-submit:با { value, reasons, comment }
api=element.onSubmit:تابع ارسال؛ خطا نوشته را نگه می‌دارد
<kashi-message-feedback> attrs=[label,value,reasons,comment,quick,variant] props=[reasons,value] model=value events=[kashi-change] onByDefault=[comment]

### product-card
tags=kashi-product-card
import=@kashi-ui/elements/shop.js src=packages/elements/src/shop.ts
```html
<div class="k-product-grid">
  <kashi-product-card heading="کاشی هفت‌رنگ، طرح شمسه" href="#product" image="/demo/tile-1.svg" price="480000" old-price="640000" rating="4.7" reviews="128" addable favoritable></kashi-product-card>
  <kashi-product-card heading="کاشی لعاب فیروزه‌ای" href="#product" image="/demo/tile-2.svg" price="320000" stock="2" addable></kashi-product-card>
</div>
```
attr=heading / href{متن}[]:نام و صفحهٔ کالا
attr=image / image-alt / ratio{متن}[ratio: 1 / 1]:عکس
attr=price / old-price{عدد}[]:تومان؛ بدون price «تماس بگیرید»
attr=unit / from{toman | rial}[toman]:واحد نمایش و واحد عددها
attr=rating / reviews{عدد}[]:
attr=badge / subtitle / note{متن}[]:
attr=stock / low-stock{عدد}[low-stock: 3]:۰ ناموجود
attr=addable / add-label{بولی / متن}[]:افزودن به سبد
attr=favoritable / favorite{بولی}[]:قلب و روشن بودنش
attr=layout{vertical | horizontal}[vertical]:
attr=heading-level{1 تا 6}[3]:
api=kashi-add:افزودن به سبد
api=kashi-favorite:با { favorite }
api=element.onAdd:تابعی که می‌تواند Promise بدهد
<kashi-product-card> attrs=[heading,href,image,image-alt,ratio,price,old-price,unit,from,rating,reviews,badge,stock,low-stock,subtitle,note,addable,add-label,favoritable,favorite,layout,heading-level,digits]

### pricing-card
tags=kashi-pricing-card
import=@kashi-ui/elements/shop.js src=packages/elements/src/shop.ts
```html
<div class="k-pricing-grid">
  <kashi-pricing-card heading="پایه" price="0" features='["۱ پروژه",{"text":"پشتیبانی تلفنی","included":false}]'></kashi-pricing-card>
  <kashi-pricing-card heading="حرفه‌ای" price="300000" period="ماهانه" featured features='["پروژهٔ نامحدود","پشتیبانی تلفنی"]'></kashi-pricing-card>
</div>
```
attr=heading / description{متن}[]:
attr=price / old-price{عدد}[]:۰ رایگان، بدون price «تماس بگیرید»
attr=period / price-note{متن}[]:کنار و زیر قیمت
attr=unit / from{toman | rial}[toman]:
attr=features{JSON}[[]]:متن یا { text, included }
attr=featured / badge{بولی / متن}[]:طرح پیشنهادی
attr=current{بولی}[]:طرح فعلی کاربر
attr=href / action-label{متن}[]:پیوند و متن دکمه
attr=heading-level{1 تا 6}[3]:
api=kashi-select:با { name }
api=element.features:همان امکانات با JavaScript
<kashi-pricing-card> attrs=[heading,description,price,old-price,period,price-note,unit,from,features,featured,badge,current,href,action-label,heading-level,digits] props=[features]

### testimonial
tags=kashi-testimonial
import=@kashi-ui/elements/shop.js src=packages/elements/src/shop.ts
note: نشان شرکت را با `slot="logo"` بگذارید.
```html
<kashi-testimonial name="نرگس کریمی" job="مدیر یک فروشگاه پوشاک" rating="5">ثبت سفارش از ده دقیقه به دو دقیقه رسید.</kashi-testimonial>
```
attr=name / job{متن}[]:نام و سمت
attr=avatar{متن}[]:نشانی عکس؛ false بدون آواتار
attr=rating{عدد}[]:۰ تا ۵
attr=href{متن}[]:صفحهٔ اصل نظر
attr=variant{card | plain | large}[card]:
<kashi-testimonial> attrs=[name,job,avatar,rating,href,variant,digits]

### announcement-bar
tags=kashi-announcement-bar
import=@kashi-ui/elements/shop.js src=packages/elements/src/shop.ts
note: هر فرزند یک پیام است.
```html
<kashi-announcement-bar>
  <span>ارسال رایگان برای خرید بالای ۵۰۰ هزار تومان</span>
  <span>مجموعهٔ زمستان رسید</span>
  <a slot="action" href="#new">دیدن</a>
</kashi-announcement-bar>
```
attr=tone{brand | dark | subtle}[brand]:
attr=interval{عدد}[6]:ثانیه؛ ۰ فقط با دکمه
attr=until{تاریخ ISO}[]:پایان پیشنهاد و شمارش معکوس
attr=dismissible{false}[]:بدون دکمهٔ بستن
attr=storage-key{متن}[]:به یاد ماندن بستن
attr=sticky{بولی}[]:بالای صفحه بچسبد
attr=label{متن}[اعلان سایت]:نام برای صفحه‌خوان
api=kashi-close:کاربر بست
<kashi-announcement-bar> attrs=[tone,interval,until,dismissible,storage-key,sticky,label,digits] onByDefault=[dismissible]

### site-footer
tags=kashi-site-footer
import=@kashi-ui/elements/shop.js src=packages/elements/src/shop.ts
note: `slot="brand"`، `slot="social"` (هر پیوند با `aria-label`) و `slot="trust"` برای نماد اعتماد.
```html
<kashi-site-footer description="کاشی دست‌ساز از سال ۱۳۷۲" phone="021-91001234" email="hello@example.ir" copyright="© ۱۴۰۵ کارگاه کاشی"
  columns='[{"title":"خرید","links":[{"label":"همهٔ کالاها","href":"#all"},{"label":"تخفیف‌ها","href":"#sale"}]}]' legal='[{"label":"قوانین","href":"#terms"}]'>
  <b slot="brand">کارگاه کاشی</b>
</kashi-site-footer>
```
attr=description{متن}[]:
attr=columns{JSON}[[]]:[{ title, links: [{ label, href, external }] }]
attr=phone / email / address{متن}[]:راه تماس
attr=copyright{متن}[]:
attr=legal{JSON}[[]]:پیوندهای خط آخر
attr=heading-level{1 تا 6}[2]:
api=element.columns / element.legal:همان داده با JavaScript
<kashi-site-footer> attrs=[columns,description,phone,email,address,copyright,legal,heading-level,digits] props=[columns,legal]

### audio-player
tags=kashi-audio-player
import=@kashi-ui/elements/audio.js src=packages/elements/src/audio.ts
```html
<kashi-audio-player heading="پیام صوتی" duration="75" peaks="0.2,0.35,0.6,0.45,0.8,1,0.7,0.4,0.25,0.5,0.75,0.9,0.55,0.3,0.2,0.45,0.65,0.85,0.6,0.4,0.7,0.95,0.8,0.5"></kashi-audio-player>
```
attr=src{متن}[]:نشانی فایل صدا
attr=heading{متن}[]:نام صدا
attr=duration{عدد}[]:زمان کل به ثانیه، پیش از بارگذاری
attr=peaks{متن}[]:موج صدا: عددهای ۰ تا ۱ با ویرگول، یا auto
attr=rates{متن}[1,1.5,2]:سرعت‌ها با ویرگول؛ یک عدد یعنی بدون دکمه
attr=preload{none | metadata | auto}[metadata]:بارگذاری پیش از پخش
attr=label{متن}[]:نام برای صفحه‌خوان
api=kashi-play / kashi-pause / kashi-ended:رویدادها
api=element.play() / element.pause():کنترل از کد
<kashi-audio-player> attrs=[src,heading,label,duration,peaks,rates,preload,digits]

### audio-recorder
tags=kashi-audio-recorder
import=@kashi-ui/elements/audio.js src=packages/elements/src/audio.ts
```html
<kashi-audio-recorder name="voice" label="توضیح صوتی" hint="مشکل سفارش را بگویید." max-duration="120"></kashi-audio-recorder>
```
attr=label / hint / error{متن}[]:برچسب، راهنما و خطا
attr=name{متن}[]:نام فیلد؛ صدا مثل فایل با فرم ارسال می‌شود
attr=max-duration{عدد}[300]:بیشترین زمان به ثانیه
attr=required{بولی}[]:ستارهٔ الزامی
attr=disabled{بولی}[]:غیرفعال
api=kashi-change:با { value: { blob, duration, peaks } } یا { value: null }
api=element.value:صدای ضبط‌شده یا null
<kashi-audio-recorder> attrs=[label,hint,error,required,disabled,name,max-duration,digits]

### gauge
tags=kashi-gauge
import=@kashi-ui/elements/gauges.js src=packages/elements/src/gauges.ts
```html
<kashi-gauge label="مصرف پردازنده" value="68" unit="درصد" warning="75" critical="90"></kashi-gauge>
<kashi-gauge shape="half" label="شارژ باتری" value="32" unit="درصد" warning="40" critical="15"></kashi-gauge>
```
attr=label / value / min / max{متن / عدد}[— / — / 0 / 100]:نام، مقدار و دامنه
attr=warning / critical{عدد}[]:مرز وضعیت‌ها؛ اگر warning بزرگ‌تر باشد، «کم بودن» بد است
attr=unit{متن}[]:واحد زیر عدد
attr=shape{arc | half}[arc]:کمان یا نیم‌دایره
attr=size{sm | md | lg}[md]:اندازه
attr=color{متن}[]:رنگ کمان در وضعیت عادی
attr=ok-label / warning-label / critical-label{متن}[]:متن وضعیت‌ها
<kashi-gauge> attrs=[label,value,min,max,warning,critical,shape,size,unit,color,ok-label,warning-label,critical-label,digits] props=[value] model=value events=[kashi-change]

### activity-rings
tags=kashi-activity-rings
import=@kashi-ui/elements/gauges.js src=packages/elements/src/gauges.ts
```html
<kashi-activity-rings label="هدف‌های امروز" rings='[{"label":"قدم","value":7400,"max":10000},{"label":"ورزش","value":25,"max":30,"unit":"دقیقه"},{"label":"آب","value":4,"max":8,"unit":"لیوان"}]'></kashi-activity-rings>
```
attr=rings{JSON}[[]]:[{ label, value, max, unit, color }]؛ اولی بیرونی‌ترین حلقه
attr=label{متن}[پیشرفت]:نام فهرست برای صفحه‌خوان
attr=legend{side | bottom | hidden}[side]:جای راهنما
attr=size{متن}[]:قطر، هر طول CSS
api=element.rings:همان داده با JavaScript
<kashi-activity-rings> attrs=[rings,label,legend,size,digits] props=[rings]

### wheel-picker
tags=kashi-date-wheel-picker,kashi-time-wheel-picker,kashi-wheel-picker
import=@kashi-ui/elements/wheel.js src=packages/elements/src/wheel.ts
note: تاریخ در `value` میلادی YYYY-MM-DD است و شمسی نشان داده می‌شود.
use kashi-date-wheel-picker: تاریخ شمسی
use kashi-time-wheel-picker: ساعت
use kashi-wheel-picker: ستون‌های دلخواه
```html
<kashi-date-wheel-picker name="birthday" value="1996-07-08" label="تاریخ تولد"></kashi-date-wheel-picker>
<kashi-time-wheel-picker name="time" value="14:30" step="5" label="ساعت یادآوری"></kashi-time-wheel-picker>
```
attr=value{متن}[]:تاریخ YYYY-MM-DD، ساعت HH:MM، یا JSON ستون‌ها
attr=min / max{متن}[]:مرز تاریخ، YYYY-MM-DD
attr=step{عدد}[1]:گام دقیقه‌ها
attr=name{متن}[]:نام فیلد در فرم
attr=label{متن}[]:نام برای صفحه‌خوان
attr=visible{3 | 5 | 7}[5]:تعداد گزینه‌های دیده‌شده
attr=columns / separator / ltr{JSON / متن / بولی}[]:ستون‌ها، متن بینشان و چیدن از چپ (kashi-wheel-picker)
attr=disabled{بولی}[]:غیرفعال
api=kashi-change:با { value } پس از ایستادن چرخ؛ تاریخ { value, date }
api=element.columns:ستون‌ها با JavaScript
<kashi-date-wheel-picker> attrs=[value,min,max,name,label,visible,disabled,digits] props=[value] model=value events=[kashi-change]
<kashi-time-wheel-picker> attrs=[value,step,name,label,visible,disabled,digits] props=[value] model=value events=[kashi-change]
<kashi-wheel-picker> attrs=[columns,value,label,visible,separator,disabled,ltr] props=[columns,value] model=value events=[kashi-change]

### persona
tags=kashi-persona
import=@kashi-ui/elements/gauges.js src=packages/elements/src/gauges.ts
```html
<kashi-persona name="عطیه عبائیان" secondary="مدیر محصول" status="online"></kashi-persona>
```
attr=name / secondary / tertiary{متن}[]:نام و دو خط زیرش
attr=src{متن}[]:نشانی تصویر
attr=status{online | offline | busy | away}[]:وضعیت؛ برای صفحه‌خوان هم خوانده می‌شود
attr=size{sm | md | lg}[md]:اندازه
attr=vertical{بولی}[]:متن زیر آواتار
attr=color / href{متن}[auto / —]:رنگ آواتار و پیوند
<kashi-persona> attrs=[name,secondary,tertiary,src,status,color,size,vertical,href]

### info-label
tags=kashi-info-label
import=@kashi-ui/elements/actions.js src=packages/elements/src/actions.ts
note: فرزندها توضیح‌اند و می‌توانند پیوند داشته باشند.
```html
<kashi-info-label label="شمارهٔ شبا" for="iban" required>۲۴ رقم پس از IR؛ در اپ بانک، بخش «مشخصات حساب».</kashi-info-label>
<div class="k-input" style="max-width: 20rem"><input class="k-input__control" id="iban" dir="ltr"></div>
```
attr=label{متن}[]:متن برچسب
attr=for{متن}[]:id فیلد؛ بدون آن متن ساده است
attr=required{بولی}[]:ستارهٔ فیلد لازم
attr=placement{bottom-start | bottom-end | top-start | top-end}[bottom-start]:جای پنجره
attr=info-label{متن}[توضیح {برچسب}]:نام دکمه برای صفحه‌خوان
<kashi-info-label> attrs=[label,for,required,placement,info-label]

### link
tags=kashi-link
import=@kashi-ui/elements/actions.js src=packages/elements/src/actions.ts
```html
<p>با ثبت سفارش، <kashi-link href="#terms">شرایط استفاده</kashi-link> را می‌پذیرید.</p>
<kashi-link href="https://enamad.ir" external variant="standalone">نماد اعتماد</kashi-link>
```
attr=href{متن}[]:نشانی
attr=variant{inline | subtle | standalone}[inline]:داخل متن، هم‌رنگ متن یا تنها
attr=size{sm | lg}[]:پیش‌فرض هم‌اندازهٔ متن اطراف
attr=external / disabled{بولی}[]:صفحهٔ تازه با آیکون؛ غیرفعال
attr=target / rel / download{متن}[]:مثل پیوند معمولی
<kashi-link> attrs=[href,variant,size,external,disabled,target,rel,download]

### meter
tags=kashi-meter
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
```html
<kashi-meter label="فضای ذخیره" value="8.6" max="10" unit="گیگابایت" style="max-width: 22rem"></kashi-meter>
```
attr=label / value / max{متن / عدد}[— / — / 100]:نام، مقدار و سقف
attr=warning / critical{عدد}[۸۰٪ / ۹۵٪ max]:مرز هشدار و بحرانی
attr=unit / of{متن}[/]:واحد کنار عددها و کلمهٔ بین مقدار و سقف
attr=ok-label / warning-label / critical-label{متن}[]:متن وضعیت‌ها
<kashi-meter> attrs=[label,value,max,warning,critical,unit,of,ok-label,warning-label,critical-label,digits]

### progress
tags=kashi-progress
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
```html
<kashi-progress label="بارگذاری فایل" value="64" show-value style="max-width: 22rem"></kashi-progress>
<kashi-progress variant="circular" value="72" show-value aria-label="پیشرفت دوره"></kashi-progress>
<kashi-progress aria-label="در حال بارگذاری" style="max-width: 22rem"></kashi-progress>
```
attr=value / max{عدد}[— / 100]:بدون value نوار «نامعین» است
attr=label / show-value{متن / بولی}[]:برچسب و درصد
attr=variant{linear | circular}[linear]:نوار یا حلقه
attr=size / tone{sm | md | lg / brand | success | warning | error}[md / brand]:اندازه و رنگ
attr=striped / segments{بولی / عدد}[]:راه‌راه و تکه‌تکه
<kashi-progress> attrs=[value,max,label,show-value,size,tone,variant,striped,segments,aria-label]

### timeline
tags=kashi-timeline
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
note: هر فرزند با `data-title` یک رویداد است؛ `data-time` تاریخ ISO (به شکل «۵ دقیقه پیش») یا هر متن، و محتوای فرزند کادر زیر عنوان.
```html
<kashi-timeline>
  <div data-title="سفارش ثبت شد" data-time="ساعت ۹:۱۵" data-tone="brand"></div>
  <div data-title="پرداخت تأیید شد" data-time="ساعت ۹:۱۶" data-tone="success"></div>
  <div data-title="یادداشت فروشنده" data-time="ساعت ۱۰:۴۰">بسته‌بندی کادویی انجام شود.</div>
</kashi-timeline>
```
attr=digits{fa | latin}[fa]:ارقام زمان نسبی
attr=variant{compact | alternate}[]:فشرده یا دو سوی خط
attr=data-pending{روی فرزند}[]:هنوز رخ نداده
api=element.items:[{ title, time, tone, content }]
<kashi-timeline> attrs=[digits,variant] props=[items]

### stepper
tags=kashi-stepper
import=@kashi-ui/elements/content.js src=packages/elements/src/content.ts
```html
<kashi-stepper current="1">
  <li>سبد خرید</li>
  <li data-description="تهران، خیابان ولیعصر">نشانی</li>
  <li>پرداخت</li>
</kashi-stepper>
```
attr=current{عدد از صفر}[0]:مرحلهٔ فعلی
attr=steps{JSON}[]:به‌جای فرزندان: [{"title":"…","description":"…"}]
attr=orientation{horizontal | vertical}[horizontal]:جهت
attr=label{متن}[مراحل]:نام برای صفحه‌خوان
attr=variant{bar}[]:نوار باریک
attr=clickable{بولی}[]:مرحلهٔ انجام‌شده دکمه می‌شود؛ رویداد kashi-step
attr=data-error / data-optional{روی li}[]:مرحلهٔ خطادار یا اختیاری
api=element.current / element.steps:مرحلهٔ فعلی و فهرست مراحل
<kashi-stepper> attrs=[current,orientation,label,steps,complete-label,current-label,variant,clickable,digits] props=[current,steps]

### button
tags=kashi-button
import=@kashi-ui/elements/buttons.js src=packages/elements/src/buttons.ts
note: یک `<button>` واقعی داخل عنصر است، پس `type="submit"` فرم را ارسال می‌کند؛ با `href` به پیوند تبدیل می‌شود. بدون نیاز به JavaScript همان کلاس `k-btn` را روی دکمهٔ بومی بگذارید.
```html
<kashi-button variant="primary">ذخیره</kashi-button>
<kashi-button>انصراف</kashi-button>
<kashi-button variant="primary" loading>در حال ارسال</kashi-button>
<kashi-button variant="link" href="/docs/">مستندات</kashi-button>
```
attr=variant{primary | secondary | outline | tertiary | link | danger | danger-secondary}[secondary]:ظاهر
attr=size{xs | sm | md | lg | xl}[md]:اندازه
attr=shape{pill | square}[]:شکل
attr=loading / loading-label{بولی / متن}[در حال بارگذاری]:اسپینر؛ فوکوس می‌ماند ولی کلیک نمی‌گیرد
attr=type / href / disabled{}[button]:مثل دکمه و پیوند معمولی
attr=block / icon-only / label{بولی / متن}[]:تمام‌عرض، فقط آیکون (label نام آن)
<kashi-button> attrs=[variant,size,shape,loading,loading-label,block,icon-only,disabled,type,href,label,name,value,form,target,rel,download,aria-controls,aria-expanded,aria-haspopup,aria-pressed,aria-describedby,title]

### button-group
tags=kashi-button-group
import=@kashi-ui/elements/buttons.js src=packages/elements/src/buttons.ts
note: فرزندان `<button class="k-btn">` بومی‌اند. با `toggle` دکمه‌ها `aria-pressed` می‌گیرند.
```html
<kashi-button-group label="تراز متن" toggle="single">
  <button class="k-btn k-btn--secondary" data-value="right" aria-pressed="true">راست</button>
  <button class="k-btn k-btn--secondary" data-value="center">وسط</button>
  <button class="k-btn k-btn--secondary" data-value="left">چپ</button>
</kashi-button-group>
```
attr=label{متن}[]:نام گروه برای صفحه‌خوان
attr=toggle{single | multiple}[]:دکمه‌های روشن و خاموش
api=kashi-change:detail: { value } (data-value دکمه‌های فشرده)
<kashi-button-group> attrs=[label,toggle] props=[value] model=value events=[kashi-change]

### segmented-control
tags=kashi-segmented-control
import=@kashi-ui/elements/buttons.js src=packages/elements/src/buttons.ts
note: روی رادیوهای بومی؛ کلیدهای جهت بین گزینه‌ها می‌روند و با `name` مقدار در فرم ارسال می‌شود.
```html
<kashi-segmented-control label="نمایش" value="list">
  <option value="list">فهرست</option>
  <option value="grid">کارت</option>
  <option value="table">جدول</option>
</kashi-segmented-control>
```
attr=value / name{متن}[اولین گزینه]:گزینهٔ انتخاب‌شده و نام فرم
attr=label{متن}[]:نام گروه برای صفحه‌خوان
attr=size / block{sm / بولی}[]:اندازه و تمام‌عرض
attr=disabled / readonly{بولی}[]:حالت‌ها
attr=variant{soft | brand | outline}[soft]:ظاهر
api=kashi-change:detail: { value }
<kashi-segmented-control> attrs=[value,name,size,block,disabled,readonly,label,aria-label,variant] props=[value] model=value events=[kashi-change]

### breadcrumb
tags=kashi-breadcrumb
import=@kashi-ui/elements/buttons.js src=packages/elements/src/buttons.ts
note: آخرین فرزند صفحهٔ فعلی است و `aria-current="page"` می‌گیرد. `data-icon-only` روی پیوندی با آیکون، متن را فقط برای صفحه‌خوان نگه می‌دارد.
```html
<kashi-breadcrumb max-items="3">
  <a href="/">خانه</a>
  <a href="/docs/">مستندات</a>
  <a href="/docs/components/">کامپوننت‌ها</a>
  <span>بردکرامب</span>
</kashi-breadcrumb>
```
attr=max-items{عدد}[]:مسیر بلندتر از این، وسطش به «…» جمع می‌شود
attr=separator{chevron | slash}[chevron]:جداکننده
attr=label / expand-label{متن}[مسیر / نمایش مسیر کامل]:نام‌ها برای صفحه‌خوان
attr=variant{contained}[]:داخل یک نوار
<kashi-breadcrumb> attrs=[max-items,separator,label,expand-label,variant]

### accordion
tags=kashi-accordion
import=@kashi-ui/elements/buttons.js src=packages/elements/src/buttons.ts
note: روی `<details>` بومی؛ بدون JavaScript هم کار می‌کند. هر فرزند با `data-title` هم به یک بخش تبدیل می‌شود.
```html
<kashi-accordion type="single">
  <details open><summary>ارسال چقدر طول می‌کشد؟</summary>تهران یک روز کاری، شهرستان دو تا چهار روز.</details>
  <details><summary>می‌توانم سفارش را لغو کنم؟</summary>تا پیش از ارسال، از صفحهٔ سفارش‌ها.</details>
  <section data-title="بازگشت کالا">تا ۷ روز پس از تحویل.</section>
</kashi-accordion>
```
attr=type{single | multiple}[multiple]:single: باز شدن هر بخش بقیه را می‌بندد
attr=flush{بولی}[]:بدون پس‌زمینه، با خط جداکننده
attr=size{sm | md}[md]:فشرده برای فیلترها
attr=data-description / data-disabled / data-value{روی هر فرزند}[]:یک خط توضیح زیر عنوان، قفل کردن بخش، شناسهٔ بخش
attr=variant / indicator{outlined / plus}[]:همه در یک قاب؛ به‌علاوه و منها
api=kashi-toggle:detail: { index, value, open }
<kashi-accordion> attrs=[type,flush,size,variant,indicator]

### checkbox
tags=kashi-checkbox
import=@kashi-ui/elements/choice.js src=packages/elements/src/choice.ts
note: یک checkbox بومی داخل عنصر است و با `name` در فرم ارسال می‌شود.
```html
<kashi-checkbox label="قوانین را می‌پذیرم" name="terms" required></kashi-checkbox>
<kashi-checkbox label="خبرنامه" description="هفته‌ای یک ایمیل، بدون تبلیغ" checked></kashi-checkbox>
<kashi-checkbox label="انتخاب همه" indeterminate></kashi-checkbox>
```
attr=label / description{متن}[]:برچسب و توضیح
attr=checked / indeterminate{بولی}[]:تیک و نیمه‌انتخاب
attr=name / value / required{}[]:مثل checkbox معمولی
attr=size{md | lg}[md]:اندازه
attr=invalid / disabled / readonly{بولی}[]:حالت‌ها؛ readonly دیده و ارسال می‌شود ولی عوض نمی‌شود
attr=label-position{start | end}[end]:برچسب پیش از کنترل
api=kashi-change:detail: { checked, value }
api=element.checked:خواندن و نوشتن
<kashi-checkbox> attrs=[label,description,checked,disabled,required,readonly,invalid,size,label-position,variant,name,value,form,aria-label,aria-describedby,indeterminate] props=[checked,indeterminate] model=checked events=[kashi-change]

### switch
tags=kashi-switch
import=@kashi-ui/elements/choice.js src=packages/elements/src/choice.ts
```html
<kashi-switch label="اعلان پیامکی" description="برای ورود و پرداخت" checked></kashi-switch>
<kashi-switch label="حالت تیره" label-position="start" style="max-width: 20rem"></kashi-switch>
```
attr=label / description{متن}[]:برچسب و توضیح
attr=checked / name / value{}[]:مثل checkbox معمولی
attr=size{sm | md | lg}[md]:اندازه
attr=disabled / readonly / invalid{بولی}[]:حالت‌ها
attr=label-position{start | end}[end]:start: برچسب پیش از کنترل، مثل صفحهٔ تنظیمات
attr=icons / loading{بولی}[]:تیک و ضربدر؛ در حال ذخیره
attr=variant{card}[]:ردیف کارتی
api=kashi-change:detail: { checked, value }
api=element.checked:خواندن و نوشتن
<kashi-switch> attrs=[label,description,checked,disabled,required,readonly,invalid,size,label-position,variant,name,value,form,aria-label,aria-describedby,loading,icons] props=[checked] model=checked events=[kashi-change]

### radio
tags=kashi-radio-group
import=@kashi-ui/elements/choice.js src=packages/elements/src/choice.ts
note: گزینه‌ها از فرزندان `<option>`؛ `data-description` توضیح، `data-badge` نشان و `data-meta` قیمت یا اطلاعات انتهای کارت.
```html
<kashi-radio-group label="روش ارسال" name="shipping" value="post" required>
  <option value="post" data-description="۳ تا ۵ روز کاری">پست پیشتاز</option>
  <option value="courier" data-description="امروز، فقط تهران" data-badge="سریع">پیک</option>
  <option value="pickup" disabled>تحویل حضوری</option>
</kashi-radio-group>
```
attr=label{متن}[]:عنوان گروه (legend)
attr=name / value{متن}[]:نام فرم و گزینهٔ انتخاب‌شده
attr=variant{list | inline | cards}[list]:چیدمان
attr=hint / error{متن}[]:راهنما و خطا
attr=required / disabled / readonly{بولی}[]:حالت‌ها
api=kashi-change:detail: { value }
<kashi-radio-group> attrs=[label,name,value,variant,hint,error,required,disabled,readonly] props=[value] model=value events=[kashi-change]

### select
tags=kashi-select
import=@kashi-ui/elements/choice.js src=packages/elements/src/choice.ts
note: فلش‌ها، Home و End، Enter، Escape و تایپ حرف اول؛ یک `<select>` بومی پنهان زیرش با `name` و `required` در فرم کار می‌کند. با `native` انتخاب‌گر خود سیستم.
```html
<kashi-select label="شهر" name="city" placeholder="انتخاب کنید" style="max-width: 20rem">
  <option value="thr">تهران</option>
  <option value="isf">اصفهان</option>
  <option value="kashan">کاشان</option>
  <optgroup label="شمال"><option value="rasht">رشت</option><option value="sari">ساری</option></optgroup>
</kashi-select>
```
attr=label{متن}[نام فارسی فیلد]:برچسب بالای فیلد؛ بدون آن aria-label بدهید
attr=name{متن}[]:نام فیلد در فرم HTML؛ مقدار خام ارسال می‌شود
attr=value{متن}[]:مقدار اولیه
attr=hint{متن}[]:راهنمای زیر فیلد
attr=error{متن}[]:خطای دلخواه، مثلاً از اعتبارسنجی سرور
attr=required / disabled{بولی}[]:مثل input معمولی
attr=placeholder{متن}[]:متن پیش از انتخاب
attr=size{sm | md | lg}[md]:اندازه
attr=native{بولی}[]:فهرست بومی مرورگر
attr=readonly / loading{بولی}[]:فقط‌خواندنی و ردیف‌های اسکلتی هنگام بارگذاری
attr=empty-message{متن}[گزینه‌ای برای انتخاب نیست.]:پیام فهرست خالی
api=kashi-change:detail: { value }
api=element.options:[{ value, label, disabled?, group? }]
<kashi-select> attrs=[label,hint,error,placeholder,size,required,disabled,readonly,loading,empty-message,name,value,native,aria-label] props=[options,value] model=value events=[kashi-change]

### drawer
tags=kashi-drawer
import=@kashi-ui/elements/sheets.js src=packages/elements/src/sheets.ts
note: دکمه با `data-kashi-open` کشو را باز می‌کند و `data-kashi-close` داخل آن می‌بندد. فوکوس داخل کشو می‌ماند و پس از بستن به دکمه برمی‌گردد.
```html
<button class="k-btn k-btn--secondary" data-kashi-open="page-drawer">فیلترها</button>
<kashi-drawer id="page-drawer" heading="فیلترها" description="نتیجه‌ها را محدود کنید">
  <p>محتوای کشو…</p>
  <div slot="footer">
    <button class="k-btn k-btn--secondary" data-kashi-close>انصراف</button>
    <button class="k-btn k-btn--primary" data-kashi-close="apply">اعمال</button>
  </div>
</kashi-drawer>
```
attr=heading / description{متن}[]:عنوان و توضیح
attr=side{start | end}[end]:سمت باز شدن؛ در RTL start سمت راست است
attr=size{sm | md | lg | full}[md]:پهنا
attr=open / dismissible{بولی / false}[]:باز بودن؛ dismissible="false" با کلیک روی پس‌زمینه بسته نمی‌شود
api=element.show() / close():باز و بستن
api=kashi-open / kashi-close:detail.returnValue: مقدار data-kashi-close
<kashi-drawer> attrs=[open,heading,description,side,size,dismissible,close-label] props=[open] model=open events=[kashi-open,kashi-close] onByDefault=[dismissible]

### bottom-sheet
tags=kashi-bottom-sheet
import=@kashi-ui/elements/sheets.js src=packages/elements/src/sheets.ts
note: دستگیره را بکشید؛ روی ارتفاع‌های `snap-points` می‌ایستد و کشیدن به پایین می‌بندد. با کیبورد: Enter روی دستگیره ایست بعدی، ↑↓ تغییر ارتفاع.
```html
<button class="k-btn k-btn--secondary" data-kashi-open="page-sheet">انتخاب روش پرداخت</button>
<kashi-bottom-sheet id="page-sheet" heading="روش پرداخت" snap-points="0.5, 0.9">
  <p>درگاه بانکی، کیف پول یا پرداخت در محل.</p>
</kashi-bottom-sheet>
```
attr=heading / description{متن}[]:عنوان و توضیح
attr=snap-points{اعداد ۰ تا ۱}[]:ارتفاع‌های ایست به نسبت صفحه؛ بدون آن به اندازهٔ محتوا
attr=snap{عدد}[0]:ایست اولیه
attr=hide-title / show-close{بولی}[]:عنوان فقط برای صفحه‌خوان و دکمهٔ بستن
attr=open / dismissible{بولی / false}[]:باز بودن و بسته نشدن با کشیدن یا کلیک بیرون
api=element.show() / close():باز و بستن
api=kashi-snap:detail: { index }
api=kashi-open / kashi-close:باز و بسته شدن
<kashi-bottom-sheet> attrs=[open,heading,description,hide-title,snap-points,snap,dismissible,show-close,close-label] props=[open,snap] model=open events=[kashi-open,kashi-close] onByDefault=[dismissible]

### navbar
tags=kashi-navbar
import=@kashi-ui/elements/sheets.js src=packages/elements/src/sheets.ts
note: پیوندها فرزندان `<a>` عنصرند؛ زیر `collapse-below` به کشوی منو می‌روند. `slot="brand"` لوگو، `slot="actions"` دکمه‌ها و `slot="menu-footer"` پایین منوی گوشی.
```html
<kashi-navbar sticky="false">
  <strong slot="brand">کاشی</strong>
  <a href="#" aria-current="page">خانه</a>
  <a href="#">محصولات</a>
  <a href="#" data-badge="جدید">قیمت‌ها</a>
  <a slot="actions" class="k-btn k-btn--primary k-btn--sm" href="#">ورود</a>
</kashi-navbar>
```
attr=brand-href{نشانی}[/]:پیوند لوگو
attr=sticky{false}[]:نچسبیدن به بالای صفحه
attr=variant{line | pill}[line]:نشان صفحهٔ فعلی
attr=centered / floating / transparent{بولی}[]:چیدمان و ظاهر
attr=collapse-below{sm | md | lg}[md]:عرضی که پیوندها زیرش به منو می‌روند
attr=label{متن}[ناوبری اصلی]:نام ناوبری برای صفحه‌خوان
<kashi-navbar> attrs=[brand-href,sticky,variant,centered,floating,transparent,collapse-below,label] onByDefault=[sticky]

### notifications
tags=kashi-notification-center,kashi-notification-list
import=@kashi-ui/elements/sheets.js src=packages/elements/src/sheets.ts
note: کلیک یا دکمهٔ نقطه اعلان را خوانده می‌کند و `kashi-read` می‌فرستد؛ اعلان با `href` پیوند است و بدون آن `kashi-select` می‌فرستد.
use kashi-notification-center: دکمهٔ زنگ با شمار خوانده‌نشده‌ها و فهرست در پاپ‌اور
use kashi-notification-list: خود فهرست، مثلاً در صفحهٔ اعلان‌ها
```html
<kashi-notification-center placement="bottom-start" items='[{"id":"1","title":"سفارش ۱۰۲۴ ارسال شد","body":"کد رهگیری پست برایتان پیامک شد.","time":"2026-11-30T08:00:00","tone":"success"},{"id":"2","title":"پرداخت موفق","time":"2026-11-29T18:30:00","read":true}]'></kashi-notification-center>
```
attr=heading-level{۱ تا ۶}[2]:سطح عنوان فهرست؛ گروه‌ها یک سطح پایین‌تر، تا با ساختار عنوان‌های صفحه جور شود
attr=items{JSON}[]:[{ id, title, body?, time, read?, tone?, href?, image? }]
attr=heading{متن}[اعلان‌ها]:عنوان فهرست
attr=view-all-href{نشانی}[]:پیوند «دیدن همه»
attr=settings{بولی}[]:دکمهٔ تنظیمات (kashi-settings)
attr=now{تاریخ ISO}[اکنون]:مرجع زمان نسبی و گروه امروز و دیروز
attr=placement{bottom-start | bottom-end}[bottom-end]:kashi-notification-center: جای پاپ‌اور
api=kashi-read / kashi-read-all:detail: { id }
api=kashi-select:detail: { item }
api=element.items / markRead(id) / markAllRead():داده و خوانده کردن
<kashi-notification-center> attrs=[items,heading,view-all-href,settings,now,digits,heading-level,placement] props=[items,open] model=open events=[kashi-open,kashi-close]
<kashi-notification-list> attrs=[items,heading,view-all-href,settings,now,digits,heading-level] props=[items]

### chat
tags=kashi-chat,kashi-chat-message,kashi-typing-indicator
import=@kashi-ui/elements/chat.js src=packages/elements/src/chat.ts
note: پیام تازه را با `append` به `<kashi-chat>` اضافه کنید؛ اگر کاربر پایین گفتگو باشد خودکار پایین می‌رود.
use kashi-chat: ظرف گفتگو (role="log") با دکمهٔ «رفتن به آخرین پیام»
use kashi-chat-message: حباب پیام کاربر، دستیار یا سیستم
use kashi-typing-indicator: «در حال نوشتن…»
```html
<kashi-chat style="--k-chat-height: 20rem">
  <kashi-chat-message from="user" status="read" time="۱۰:۲۱">کد تخفیف من کار نمی‌کند.</kashi-chat-message>
  <kashi-chat-message copyable feedback>کد را بدون فاصله وارد کنید؛ اگر باز هم خطا داد، تاریخ انقضایش را بفرستید.</kashi-chat-message>
  <kashi-typing-indicator name="پشتیبانی"></kashi-typing-indicator>
</kashi-chat>
```
attr=from{user | assistant | system}[assistant]:kashi-chat-message: فرستنده
attr=name / time / status / edited{متن / ISO یا متن / sending … read | failed / بولی}[]:kashi-chat-message: اطلاعات پیام
attr=copyable / copy-text{بولی / متن}[]:دکمهٔ کپی
attr=retry / feedback / rated{بولی / up | down}[]:دکمهٔ تلاش دوباره و پسند
attr=label / auto-scroll{متن / false}[گفتگو]:kashi-chat: نام و پایین ماندن خودکار
attr=name / show-label{متن / بولی}[]:kashi-typing-indicator
attr=variant{bubble | plain}[bubble]:پاسخ بی‌حباب
attr=kashi-typing-indicator variant{star | glitch | dots}[star]:شمسه، گلیچ یا سه نقطه
api=kashi-retry / kashi-feedback / kashi-copy:از kashi-chat-message؛ kashi-feedback با detail.value
api=chat.scrollToEnd():رفتن به آخرین پیام
<kashi-chat> attrs=[label,auto-scroll] onByDefault=[auto-scroll]
<kashi-chat-message> attrs=[from,name,time,status,edited,copyable,copy-text,retry,feedback,rated,variant]
<kashi-typing-indicator> attrs=[name,show-label,variant]

### chat-composer
tags=kashi-chat-composer
import=@kashi-ui/elements/chat.js src=packages/elements/src/chat.ts
note: Enter ارسال و Shift+Enter خط تازه (هنگام تایپ با IME ارسال نمی‌کند)؛ تصویر را می‌شود چسباند. با `streaming` دکمه «توقف» می‌شود.
```html
<kashi-chat-composer attach="image/*,.pdf" max-length="500" show-hint></kashi-chat-composer>
```
attr=placeholder / label{متن}[پیام…]:متن خالی و نام برای صفحه‌خوان
attr=attach{بولی یا accept}[]:دکمهٔ پیوست؛ مثلاً image/*,.pdf
attr=max-files / max-size{عدد / بایت}[5 / —]:سقف پیوست‌ها
attr=max-length / max-rows{عدد}[— / 8]:سقف نویسه (شمارنده نزدیک سقف) و ارتفاع
attr=streaming / show-hint / disabled{بولی}[]:حالت‌ها
attr=variant{card | line}[card]:دو ردیفه یا یک‌ردیفه
attr=suggestions{JSON}[]:پیشنهادهای آماده
api=kashi-send:detail: { text, files }
api=kashi-stop / kashi-change:توقف پاسخ و تغییر متن
api=element.value / send():متن و ارسال
<kashi-chat-composer> attrs=[placeholder,label,streaming,attach,max-files,max-size,max-length,max-rows,show-hint,disabled,value,variant,suggestions] props=[suggestions,value] model=value events=[kashi-change]

### streaming-text
tags=kashi-streaming-text
import=@kashi-ui/elements/chat.js src=packages/elements/src/chat.ts
note: برای پاسخ زنده، `streaming` بگذارید و هر تکهٔ تازه را با `element.appendText(chunk)` اضافه کنید؛ صفحه‌خوان پایان پاسخ را یک بار اعلام می‌کند.
```html
<kashi-streaming-text speed="12" text="کاشی دیزاین‌سیستم فارسی است؛ همهٔ کامپوننت‌ها راست‌به‌چپ، با تقویم شمسی و ارقام فارسی."></kashi-streaming-text>
```
attr=text{متن}[متن داخل عنصر]:متن تا این لحظه
attr=streaming{بولی}[]:هنوز در حال نوشتن: نشانگر و aria-busy
attr=speed{کلمه در ثانیه}[]:متن کامل را خودش کلمه‌به‌کلمه نشان می‌دهد
attr=cursor{false}[]:بدون نشانگر
api=element.appendText(chunk):افزودن تکهٔ تازه
api=kashi-done:پایان نوشتن
<kashi-streaming-text> attrs=[text,streaming,speed,cursor] props=[text] onByDefault=[cursor]

### code-block
tags=kashi-code-block
import=@kashi-ui/elements/chat.js src=packages/elements/src/chat.ts
note: کد را داخل `<template>` (یا `<pre>`) بگذارید تا مرورگر آن را اجرا یا تفسیر نکند؛ یا با ویژگی `code`.
```html
<kashi-code-block language="js" line-numbers highlight-lines="2">
  <template>import { toFaDigits } from "@kashi-ui/persian";
toFaDigits("1405"); // ۱۴۰۵</template>
</kashi-code-block>
```
attr=code{متن}[محتوای عنصر]:کد
attr=language / filename{متن}[]:برچسب بالا و رنگ‌آمیزی
attr=line-numbers / highlight-lines{بولی / «2,4-6»}[]:شمارهٔ خط و خط‌های برجسته
attr=wrap / highlight / max-height{بولی / false / اندازهٔ CSS}[]:شکستن خط، بدون رنگ و بیشترین ارتفاع
api=kashi-copy:پس از کپی؛ detail: { value }
api=element.code:خواندن و نوشتن کد
<kashi-code-block> attrs=[code,language,filename,line-numbers,highlight-lines,wrap,highlight,max-height] props=[code] onByDefault=[highlight]

### sortable
tags=kashi-sortable
import=@kashi-ui/elements/work.js src=packages/elements/src/work.ts
note: از دستگیره بکشید، یا با کیبورد: فاصله برداشتن، کلیدهای جهت و Home/End حرکت، فاصله رها کردن و Escape لغو.
```html
<kashi-sortable label="اولویت کارها" style="max-width: 22rem">
  <li data-id="design">طراحی صفحهٔ پرداخت</li>
  <li data-id="api">اتصال به درگاه</li>
  <li data-id="test">تست روی گوشی</li>
</kashi-sortable>
```
attr=label{متن}[]:نام فهرست برای صفحه‌خوان
attr=disabled{بولی}[]:غیرفعال
api=kashi-change:detail: { value } (شناسه‌ها به ترتیب تازه)
api=element.value:شناسه‌ها؛ با نوشتن مرتب می‌شود
<kashi-sortable> attrs=[label,disabled] props=[value] model=value events=[kashi-change]

### kanban
tags=kashi-kanban
import=@kashi-ui/elements/work.js src=packages/elements/src/work.ts
note: کارت‌ها را بین ستون‌ها بکشید، یا با کیبورد: فاصله برداشتن، بالا و پایین در ستون، چپ و راست بین ستون‌ها، فاصله رها کردن و Escape لغو.
```html
<kashi-kanban addable>
  <section data-column="todo" data-title="انجام نشده" data-color="var(--k-chart-1)">
    <div data-id="t1">طراحی صفحهٔ ورود</div>
    <div data-id="t2">متن‌های خطا</div>
  </section>
  <section data-column="doing" data-title="در حال انجام" data-limit="2" data-color="var(--k-chart-3)">
    <div data-id="t3">اتصال پیامک</div>
  </section>
  <section data-column="done" data-title="انجام شد" data-color="var(--k-chart-2)"></section>
</kashi-kanban>
```
attr=heading-level{۱ تا ۶}[3]:سطح عنوان ستون‌ها، تا با ساختار عنوان‌های صفحه جور شود
attr=label{متن}[تابلو]:نام تابلو برای صفحه‌خوان
attr=addable / add-label{بولی / متن}[افزودن کارت]:دکمهٔ افزودن پایین هر ستون
attr=data-column / data-title / data-limit / data-color{روی section}[]:شناسه، عنوان، سقف کارت و رنگ ستون
api=kashi-change:detail: { value: { ستون: [شناسه‌ها] }, id, column }
api=kashi-add:detail: { column }
<kashi-kanban> attrs=[label,addable,add-label,heading-level] props=[value] model=value events=[kashi-change]

### invoice
tags=kashi-invoice
import=@kashi-ui/elements/invoice.js src=packages/elements/src/invoice.ts
note: داده با ویژگی `data` (JSON) یا `element.data`؛ تاریخ‌ها `YYYY-MM-DD`. دکمهٔ چاپ پنجرهٔ چاپ و «ذخیره به PDF» مرورگر را باز می‌کند.
```html
<kashi-invoice data='{"number":"۱۴۰۵-۰۴۷","date":"2026-11-30","seller":{"name":"شرکت نرم‌افزاری کاشی","economicCode":"10380284790"},"buyer":{"name":"فروشگاه آفتاب","economicCode":"10103265743"},"items":[{"description":"طراحی رابط کاربری","quantity":40,"unit":"ساعت","unitPrice":4500000},{"description":"پیاده‌سازی","quantity":60,"unit":"ساعت","unitPrice":5000000,"discount":15000000}]}'></kashi-invoice>
```
attr=heading-level{۱ تا ۶}[2]:سطح عنوان فاکتور؛ فروشنده، خریدار و توضیحات یک سطح پایین‌تر، تا با ساختار عنوان‌های صفحه جور شود
attr=data{JSON}[]:{ variant?, number, date, validUntil?, taxId?, seller, buyer, items, vatRate?, currency?, notes? }
attr=signatures / print-button{false}[]:بدون جای امضا و دکمهٔ چاپ
api=element.data:خواندن و گذاشتن داده
api=element.totals:{ subtotal, discount, taxable, vat, payable }
<kashi-invoice> attrs=[data,signatures,print-button,heading-level] props=[data] onByDefault=[print-button,signatures]

### gantt
tags=kashi-gantt
import=@kashi-ui/elements/gantt.js src=packages/elements/src/gantt.ts
note: با `editable` نوارها با ماوس و کیبورد جابه‌جا می‌شوند و کلیک روی نوار منوی تغییر زمان را باز می‌کند؛ `kashi-change` می‌آید و تاریخ کار در خود عنصر هم به‌روز می‌شود.
```html
<kashi-gantt editable today="2026-11-30" tasks='[{"id":"research","name":"پژوهش کاربر","start":"2026-11-22","end":"2026-11-26","progress":100},{"id":"design","name":"طراحی رابط","start":"2026-11-27","end":"2026-12-04","progress":60,"dependsOn":["research"]},{"id":"build","name":"پیاده‌سازی","start":"2026-12-05","end":"2026-12-16","progress":10,"dependsOn":["design"]},{"id":"launch","name":"انتشار","start":"2026-12-18","end":"2026-12-18","milestone":true,"dependsOn":["build"]}]'></kashi-gantt>
```
attr=tasks{JSON}[]:[{ id, name, start, end, progress?, color?, dependsOn?, milestone? }]؛ یا element.tasks
attr=from / to / today{YYYY-MM-DD}[خودکار / امروز]:بازهٔ نمودار و خط امروز
attr=editable{بولی}[]:جابه‌جایی و تغییر طول
attr=holidays{false}[]:بدون رنگ تعطیلات رسمی
attr=reschedule-menu{false}[]:بدون منوی تغییر زمان با کلیک (وقتی ویرایشگر خودتان را دارید)
attr=label / task-header{متن}[نمودار گانت / کار]:
api=kashi-change:detail: { id, start, end }
api=element.tasks:خواندن و گذاشتن کارها
<kashi-gantt> attrs=[tasks,from,to,today,editable,holidays,label,task-header,reschedule-menu] props=[tasks] onByDefault=[holidays,reschedule-menu]

### signature-pad
tags=kashi-signature-pad
import=@kashi-ui/elements/capture.js src=packages/elements/src/capture.ts
note: با `name` تصویر PNG امضا (data URL) همراه فرم می‌رود؛ جوهر خروجی همیشه تیره است.
```html
<kashi-signature-pad label="امضای قرارداد" name="signature" required></kashi-signature-pad>
```
attr=label / hint / error{متن}[]:
attr=name / required / disabled / readonly{}[]:مثل بقیهٔ فیلدها
attr=allow-typed{false}[]:بدون حالت «تایپ امضا»
attr=pen-width / export-color{عدد / رنگ}[2.5 / #0b0c0f]:قلم و جوهر خروجی
api=kashi-change:detail: { value } (data URL یا null)
api=element.toDataURL() / isEmpty() / undo() / clear():
<kashi-signature-pad> attrs=[label,hint,error,name,required,disabled,readonly,allow-typed,pen-width,export-color] onByDefault=[allow-typed]

### image-cropper
tags=kashi-image-cropper
import=@kashi-ui/elements/capture.js src=packages/elements/src/capture.ts
note: `element.crop({ width: 256 })` یک Blob می‌دهد؛ برای تصویر دامنهٔ دیگر CORS لازم است.
```html
<kashi-image-cropper src="/og.png" alt="تصویر نمونه" shape="circle" label="عکس پروفایل"></kashi-image-cropper>
```
attr=src / alt / label{متن}[]:
attr=aspect{1 یا 16/9}[1]:نسبت کادر
attr=shape{rect | circle}[rect]:
attr=max-zoom / rotatable{عدد / false}[4 /]:بیشترین بزرگ‌نمایی و دکمهٔ چرخش
api=kashi-change:detail: { area, zoom, rotation } (ناحیه به پیکسل تصویر)
api=element.crop(options):Promise<Blob>
api=element.area:ناحیهٔ فعلی
<kashi-image-cropper> attrs=[src,alt,aspect,shape,max-zoom,rotatable,label] onByDefault=[rotatable]

### virtual-list
tags=kashi-virtual-list
import=@kashi-ui/elements/lists.js src=packages/elements/src/lists.ts
note: موردها با `element.items` و شکل هر مورد با `element.renderItem` (HTML یا Node).
```html
<kashi-virtual-list id="contacts" estimate-size="48" height="16rem"></kashi-virtual-list>
<script type="module">
  const list = document.getElementById("contacts");
  list.items = Array.from({ length: 10000 }, (_, i) => ({ name: "مخاطب " + (i + 1), note: i % 9 ? "تهران" : "یزد · مشتری ویژه با سابقهٔ خرید بیش از پنج سال و تخفیف همیشگی" }));
  // ردیف‌ها هر ارتفاعی می‌توانند داشته باشند؛ ارتفاع واقعی پیش از نمایش اندازه گرفته می‌شود
  list.renderItem = (c) => {
    const row = document.createElement("div");
    row.style.cssText = "padding: .75rem 1rem; border-block-end: 1px solid var(--k-border-secondary)";
    row.append(c.name, document.createElement("br"), c.note);
    return row;
  };
</script>
```
attr=estimate-size{عدد}[48]:ارتفاع تخمینی پیش از اندازه‌گیری
attr=overscan{عدد}[6]:موردهای اضافهٔ بالا و پایین پنجره
attr=fixed-size{بولی}[]:همه هم‌قد (بدون اندازه‌گیری)؛ اگر محتوایی جا نشود خودش اندازه می‌گیرد
attr=gap{عدد (px)}[0]:فاصلهٔ موردها
attr=height / label{اندازهٔ CSS / متن}[--k-vlist-height / فهرست n موردی]:
api=element.items / element.renderItem:
api=element.scrollToIndex(i, align):
api=kashi-end-reached:نزدیک آخر فهرست؛ detail: { count }
<kashi-virtual-list> attrs=[estimate-size,fixed-size,gap,overscan,height,label] props=[items,renderItem] onByDefault=[fixed-size]

### infinite-scroll
tags=kashi-infinite-scroll
import=@kashi-ui/elements/lists.js src=packages/elements/src/lists.ts
note: با رسیدن به پایین `kashi-load-more` می‌آید: `loading` بگذارید، موردهای تازه را به `element.list` اضافه کنید و `loading` را بردارید؛ آخر کار `has-more` را بردارید.
```html
<kashi-infinite-scroll has-more max-height="16rem" label="خبرها">
  <article class="k-card" style="padding: 1rem">خبر ۱</article>
  <article class="k-card" style="padding: 1rem">خبر ۲</article>
</kashi-infinite-scroll>
```
attr=has-more / loading{بولی}[]:
attr=error{متن}[]:خطا با «تلاش دوباره»؛ خالی برای پیام پیش‌فرض
attr=mode{auto | button}[auto]:
attr=root-margin / max-height / end-message / label{}[320px / / همهٔ موارد نمایش داده شد.]:
api=kashi-load-more:detail: { count }
api=element.list:فهرستی که موردهای تازه به آن اضافه می‌شوند
<kashi-infinite-scroll> attrs=[has-more,loading,error,mode,root-margin,max-height,end-message,label,role-items]

### scheduler
tags=kashi-scheduler
import=@kashi-ui/elements/work.js src=packages/elements/src/work.ts
note: خانهٔ خالی با کلیک یا Enter رویداد `kashi-slot` می‌فرستد و کلیدهای جهت بین خانه‌ها می‌روند؛ کلیک روی رویداد `kashi-event`.
```html
<kashi-scheduler date="2026-11-30" now="2026-11-30T11:20:00" start-hour="9" end-hour="17" events='[{"id":"1","title":"جلسهٔ تیم","start":"2026-11-30T10:00:00","end":"2026-11-30T11:00:00","description":"اتاق ۲"},{"id":"2","title":"دمو برای مشتری","start":"2026-12-01T13:00:00","end":"2026-12-01T14:30:00","color":"var(--k-chart-3)"}]'></kashi-scheduler>
```
attr=heading-level{۱ تا ۶}[2]:سطح عنوان بازهٔ زمانی، تا با ساختار عنوان‌های صفحه جور شود
attr=events{JSON}[]:[{ id, title, start, end, color?, description? }]
attr=date / view{YYYY-MM-DD / week | day}[امروز / week]:روز و نما
attr=start-hour / end-hour / step{عدد / دقیقه}[8 / 20 / 30]:ساعت‌های جدول و طول خانه
attr=holidays{false}[]:بدون رنگ تعطیل
attr=now / hour-height{ISO / اندازهٔ CSS}[اکنون / 3.5rem]:خط «اکنون» و ارتفاع هر ساعت
api=kashi-slot:detail: { start }
api=kashi-event:detail: { event }
api=kashi-date-change / kashi-view-change:detail: { date } / { view }
<kashi-scheduler> attrs=[events,date,view,start-hour,end-hour,step,holidays,now,hour-height,digits,heading-level] props=[date,events,view] onByDefault=[holidays]

### gallery
tags=kashi-gallery
import=@kashi-ui/elements/media.js src=packages/elements/src/media.ts
note: فرزندان `<img>` تصویرهای کوچک‌اند؛ `data-full` تصویر بزرگ و `data-caption` زیرنویس. در نمایش تمام‌صفحه کلیدهای جهت، Home و End، کشیدن انگشت و بزرگ‌نمایی کار می‌کنند.
```html
<kashi-gallery columns="3" aspect="4 / 3">
  <img src="/og.png" alt="کاشی" data-caption="کاشی، دیزاین‌سیستم فارسی">
  <img src="/og.png" alt="کاشی ۲">
  <img src="/og.png" alt="کاشی ۳">
</kashi-gallery>
```
attr=columns / aspect{عدد / نسبت}[خودکار / 1 / 1]:ستون‌ها و نسبت تصویرهای کوچک
attr=max{عدد}[]:بقیه با «+n» روی آخری
attr=loop / thumbnails{بولی / false}[]:از آخر به اول و بدون نوار تصویرهای کوچک
attr=images{JSON}[]:به‌جای فرزندان: [{ src, alt, caption?, thumb? }]
api=element.openAt(index):باز کردن نمایش تمام‌صفحه
api=kashi-open / kashi-change / kashi-close:detail: { index }
<kashi-gallery> attrs=[images,columns,aspect,max,loop,label,thumbnails] props=[images] onByDefault=[thumbnails]

### qr-code
tags=kashi-qr-code
import=@kashi-ui/elements/media.js src=packages/elements/src/media.ts
note: بدون کتابخانه و به شکل SVG؛ فارسی هم با UTF-8. عنصر `slot="logo"` وسط کد می‌نشیند.
```html
<kashi-qr-code value="https://kashi.sepantapouya.com" size="160"></kashi-qr-code>
```
attr=value{متن}[]:متن یا نشانی
attr=size / margin{پیکسل / خانه}[160 / 4]:اندازه و حاشیهٔ خالی
attr=level{L | M | Q | H}[M]:سطح تصحیح خطا؛ با لوگو H
attr=rounded / label{false / متن}[]:گوشهٔ تیز و نام دسترس‌پذیر
<kashi-qr-code> attrs=[value,size,level,margin,rounded,label] props=[value] model=value events=[kashi-change] onByDefault=[rounded]

### rich-text
tags=kashi-rich-text
import=@kashi-ui/elements/rich-text.js src=packages/elements/src/rich-text.ts
note: HTML داخل عنصر مقدار اولیه است و پیش از نمایش پاک‌سازی می‌شود. Shift+Space نیم‌فاصله، Ctrl+K پیوند؛ جهت هر بند جدا عوض می‌شود.
```html
<kashi-rich-text label="توضیح محصول" name="description" style="max-width: 36rem"><p>این کتاب <strong>چاپ دوم</strong> است.</p></kashi-rich-text>
```
attr=label / placeholder{متن}[بنویسید…]:برچسب و متن خالی
attr=value / name{HTML / متن}[]:مقدار و نام فرم (HTML پاک‌شده ارسال می‌شود)
attr=tools{فهرست با فاصله}[همه]:مثلاً «bold italic | link»
attr=min-height / show-count{اندازهٔ CSS / false}[8rem]:ارتفاع و شمارش کلمه
attr=hint / error / disabled{}[]:راهنما، خطا و غیرفعال
api=kashi-change:detail: { value, text }
api=element.value / element.text:HTML پاک‌شده و متن ساده
<kashi-rich-text> attrs=[label,aria-label,placeholder,tools,min-height,show-count,name,hint,error,disabled,value] props=[value] model=value events=[kashi-change] onByDefault=[show-count]

### form
tags=kashi-form
import=@kashi-ui/elements/validate.js src=packages/elements/src/validate.ts
note: روی هر فیلد `data-rules` بنویسید (`data-message` پیام دلخواه). هنگام ارسال خلاصهٔ خطاها بالای فرم می‌آید، اولین فیلد نادرست فوکوس می‌گیرد و هر خطا با اصلاح همان فیلد می‌رود.
```html
<kashi-form>
  <form style="display: grid; gap: 1rem; max-width: 24rem">
    <kashi-input label="نام و نام خانوادگی" name="name" data-rules="required minLength:3"></kashi-input>
    <kashi-national-id label="کد ملی" name="nationalId" data-rules="required nationalId"></kashi-national-id>
    <kashi-checkbox label="قوانین را می‌پذیرم" name="agree" data-rules="required"></kashi-checkbox>
    <button class="k-btn k-btn--primary">ثبت‌نام</button>
  </form>
</kashi-form>
```
attr=data-rules{required، email، minLength:n، maxLength:n، min:n، max:n، pattern:…، nationalId، legalId، mobile، landline، card، iban، postalCode، match:نام}[]:روی هر فیلد؛ اولین خطا نمایش داده می‌شود
attr=validate-on{blur | change | submit}[blur]:زمان بررسی
attr=summary{false}[]:بدون خلاصهٔ خطاها
api=kashi-submit:فرم درست است؛ detail: { values }. با preventDefault ارسال معمولی انجام نمی‌شود
api=validate() / values / setError(name, msg) / clear():بررسی، مقدارها، خطای سرور و پاک کردن
api=addRule(name, fn):قاعدهٔ دلخواه: (value, values) => پیام یا null
<kashi-form> attrs=[validate-on,summary] onByDefault=[summary]

### bank-card
tags=kashi-bank-card
import=@kashi-ui/elements/cards.js src=packages/elements/src/cards.ts
```html
<kashi-bank-card number="6037991234567893" holder="عطیه عبائیان" expiry="08/05" style="max-width: 22rem"></kashi-bank-card>
```
attr=number{شمارهٔ کارت}[]:بانک از شش رقم اول تشخیص داده می‌شود
attr=iban{شمارهٔ شبا}[]:زیر شمارهٔ کارت، با یا بدون IR
attr=holder / expiry{متن}[]:نام دارنده و تاریخ انقضا
attr=masked{بولی}[]:پنهان کردن ارقام میانی شمارهٔ کارت
attr=variant{tile | aurora | holo | metal | minimal | damavand | shamsa | geometric | banknote | poster | night | vertical}[tile]:طرح کارت
attr=logo / digits{false / fa | latin}[]:بدون لوگو و خط ارقام
<kashi-bank-card> attrs=[number,iban,holder,expiry,masked,logo,digits,variant] onByDefault=[logo]

### receipt
tags=kashi-receipt
import=@kashi-ui/elements/cards.js src=packages/elements/src/cards.ts
note: محتوای خود عنصر دکمه‌های پایین رسید است.
```html
<kashi-receipt status="success" amount="1250000" merchant="فروشگاه کاشی" tracking-code="583920174" card-number="6037991234567893" date="2026-11-30T10:24:00" style="max-width: 24rem">
  <a class="k-btn k-btn--primary k-btn--block" href="#">بازگشت به فروشگاه</a>
</kashi-receipt>
```
attr=heading-level{۱ تا ۶}[2]:سطح عنوان رسید، تا با ساختار عنوان‌های صفحه جور شود
attr=status{success | failed | pending}[success]:وضعیت
attr=amount / unit{عدد / toman | rial}[— / toman]:مبلغ، با مبلغ به حروف
attr=heading / description{متن}[بر اساس وضعیت]:عنوان و توضیح
attr=merchant / tracking-code / reference-id{متن}[]:پذیرنده، کد پیگیری (با دکمهٔ کپی) و شمارهٔ مرجع
attr=card-number / date{شماره / ISO}[]:کارت پوشانده با لوگوی بانک و تاریخ شمسی
attr=rows{JSON}[]:ردیف‌های دیگر: [["عنوان", "مقدار"]]
<kashi-receipt> attrs=[status,amount,unit,heading,description,merchant,tracking-code,reference-id,card-number,date,rows,digits,heading-level]

### date-tile
tags=kashi-date-tile
import=@kashi-ui/elements/cards.js src=packages/elements/src/cards.ts
```html
<kashi-date-tile date="2026-03-21"></kashi-date-tile>
<kashi-date-tile date="2026-11-30" size="sm"></kashi-date-tile>
```
attr=date{YYYY-MM-DD}[امروز]:تاریخ
attr=holidays / gregorian{false}[]:بدون مناسبت تعطیل و بدون معادل میلادی
attr=size{sm | md | lg}[md]:اندازه
<kashi-date-tile> attrs=[date,holidays,gregorian,size,digits] onByDefault=[gregorian,holidays]

### business-hours
tags=kashi-business-hours
import=@kashi-ui/elements/hours.js src=packages/elements/src/hours.ts
note: پیش‌فرض شنبه تا چهارشنبه ۹ تا ۱۷ و پنجشنبه ۹ تا ۱۳؛ با `name` هفت روز به شکل JSON در فرم ارسال می‌شود (اگر بازه‌ها درست باشند).
```html
<kashi-business-hours name="hours" style="max-width: 40rem"></kashi-business-hours>
```
attr=value{JSON}[پیش‌فرض]:[{ open, ranges: [{ from, to }] }] برای شنبه تا جمعه
attr=label{متن}[ساعت کاری]:عنوان
attr=step / max-ranges{دقیقه / عدد}[30 / 3]:گام ↑↓ و بیشترین بازه در روز
attr=summary / now{false / ISO}[]:بدون خلاصه و مرجع «الان باز است»
attr=name / digits / disabled{}[]:نام فرم، ارقام و غیرفعال
api=kashi-change:detail: { value, valid }
api=element.value / element.valid:هفت روز و درستی بازه‌ها
<kashi-business-hours> attrs=[value,label,step,max-ranges,summary,now,name,digits,disabled] props=[value] model=value events=[kashi-change] onByDefault=[summary]
