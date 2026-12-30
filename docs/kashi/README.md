# مرجع Kashi برای پروژه آریا

> وضعیت این پوشه: **استخراج فهرست رسمی و راهنمای مرجع انجام شده؛ استخراج جزئیات کامل API تک‌تک کنترل‌ها هنوز انجام نشده است.**
>
> این فایل‌ها از مستندات عمومی رسمی Kashi تهیه شده‌اند، نه از اجرای مستقیم ابزارهای MCP در این نشست. هیچ prop، رویداد یا رفتار ناموجودی حدس زده نشده است.

## منابع رسمی

- [صفحه اصلی مستندات فارسی](https://kashi.sepantapouya.com/docs/)
- [فهرست متنی رسمی برای دستیارهای هوش مصنوعی (llms.txt)](https://kashi.sepantapouya.com/llms.txt)
- [مستندات کامل یک‌جا (llms-full.txt)](https://kashi.sepantapouya.com/llms-full.txt)
- [راهنمای رسمی Kashi MCP](https://kashi.sepantapouya.com/docs/ai/)
- [فهرست کامپوننت‌ها در مستندات انگلیسی](https://kashi.sepantapouya.com/en/docs/components/)
- [راهنمای وب‌کامپوننت‌ها](https://kashi.sepantapouya.com/docs/web-components/)
- [مخزن رسمی Kashi](https://github.com/Sepantapouya/Kashi)

## اطلاعات پایه

طبق مستندات رسمی، Kashi یک Design System متن‌باز و RTL-first برای محصولات فارسی است. بسته‌های اصلی معرفی‌شده عبارت‌اند از:

- `@kashi-ui/react`: کامپوننت‌های React با TypeScript.
- `@kashi-ui/css`: استایل مشترک کامپوننت‌ها و فونت.
- `@kashi-ui/elements`: وب‌کامپوننت‌ها برای HTML و فریم‌ورک‌های دیگر.
- `@kashi-ui/tokens`: توکن‌های طراحی.
- `@kashi-ui/persian`: ابزارهای تاریخ شمسی، ارقام و اعتبارسنجی فارسی.
- `@kashi-ui/schemas`: اسکیماهای Zod و Yup.
- `@kashi-ui/icons`: آیکون‌ها در شش سبک.
- `@kashi-ui/tailwind`: اتصال توکن‌ها به Tailwind.
- `@kashi-ui/mcp`: سرور MCP برای دستیارهای هوش مصنوعی.

روش پایه نصب React در مستندات:

```bash
npm i @kashi-ui/react @kashi-ui/css
```

CSS یک بار در ریشه برنامه وارد می‌شود و ریشه سند برای رابط فارسی با `lang="fa"` و `dir="rtl"` تنظیم می‌شود. برای HTML بدون React، مستندات استفاده از CSS و وب‌کامپوننت‌های `<kashi-*>` را توضیح می‌دهند.

## فهرست رسمی کنترل‌ها

این فهرست از `llms.txt` رسمی Kashi گردآوری شده است. هر نام به صفحه مرجع رسمی خودش پیوند دارد. وجود یک مورد در این فهرست به معنی مناسب‌بودن آن برای آریا یا تأیید API آن برای نسخه مورد استفاده آریا نیست.

### نمایش و چیدمان

- [Accordion, AccordionItem](https://kashi.sepantapouya.com/docs/components/accordion/)
- [Avatar, AvatarGroup](https://kashi.sepantapouya.com/docs/components/avatar/)
- [Badge](https://kashi.sepantapouya.com/docs/components/badge/)
- [Card, CardHeader, CardTitle, CardDescription, CardBody, CardFooter](https://kashi.sepantapouya.com/docs/components/card/)
- [Divider, Kbd](https://kashi.sepantapouya.com/docs/components/divider/)
- [Persona](https://kashi.sepantapouya.com/docs/components/persona/)
- [Splitter](https://kashi.sepantapouya.com/docs/components/splitter/)
- [Timeline](https://kashi.sepantapouya.com/docs/components/timeline/)

### نمودار و شاخص

- [ActivityRings](https://kashi.sepantapouya.com/docs/components/activity-rings/)
- [BarChart, BarList, LineChart, PieChart, ProportionBar, Sparkline](https://kashi.sepantapouya.com/docs/components/charts/)
- [Gauge](https://kashi.sepantapouya.com/docs/components/gauge/)
- [Meter](https://kashi.sepantapouya.com/docs/components/meter/)
- [Progress, Spinner](https://kashi.sepantapouya.com/docs/components/progress/)
- [StatCard, StatGrid](https://kashi.sepantapouya.com/docs/components/stat-card/)

### بازخورد و پنجره

- [Alert](https://kashi.sepantapouya.com/docs/components/alert/)
- [Banner](https://kashi.sepantapouya.com/docs/components/banner/)
- [BottomSheet](https://kashi.sepantapouya.com/docs/components/bottom-sheet/)
- [Dialog](https://kashi.sepantapouya.com/docs/components/dialog/)
- [Drawer](https://kashi.sepantapouya.com/docs/components/drawer/)
- [EmptyState](https://kashi.sepantapouya.com/docs/components/empty-state/)
- [HoverCard](https://kashi.sepantapouya.com/docs/components/hover-card/)
- [Popover](https://kashi.sepantapouya.com/docs/components/popover/)
- [Result](https://kashi.sepantapouya.com/docs/components/result/)
- [Skeleton](https://kashi.sepantapouya.com/docs/components/skeleton/)
- [Toaster](https://kashi.sepantapouya.com/docs/components/toast/)
- [Tooltip](https://kashi.sepantapouya.com/docs/components/tooltip/)
- [Tour](https://kashi.sepantapouya.com/docs/components/tour/)

### فروشگاه و معرفی

- [AnnouncementBar](https://kashi.sepantapouya.com/docs/components/announcement-bar/)
- [PricingCard, PricingGrid](https://kashi.sepantapouya.com/docs/components/pricing-card/)
- [ProductCard, ProductGrid](https://kashi.sepantapouya.com/docs/components/product-card/)
- [SiteFooter](https://kashi.sepantapouya.com/docs/components/site-footer/)
- [Testimonial](https://kashi.sepantapouya.com/docs/components/testimonial/)

### گفتگو و هوش مصنوعی

- [ApprovalCard](https://kashi.sepantapouya.com/docs/components/approval-card/)
- [ChatComposer](https://kashi.sepantapouya.com/docs/components/chat-composer/)
- [ChatThread, ChatMessage, ChatDivider, TypingIndicator](https://kashi.sepantapouya.com/docs/components/chat/)
- [CodeBlock](https://kashi.sepantapouya.com/docs/components/code-block/)
- [EmojiPicker](https://kashi.sepantapouya.com/docs/components/emoji-picker/)
- [MentionInput](https://kashi.sepantapouya.com/docs/components/mention-input/)
- [MessageFeedback](https://kashi.sepantapouya.com/docs/components/message-feedback/)
- [Reasoning](https://kashi.sepantapouya.com/docs/components/reasoning/)
- [Citation, Sources](https://kashi.sepantapouya.com/docs/components/sources/)
- [StreamingText](https://kashi.sepantapouya.com/docs/components/streaming-text/)
- [ToolCall](https://kashi.sepantapouya.com/docs/components/tool-call/)

### رسانه و بارکد

- [AudioPlayer, AudioRecorder](https://kashi.sepantapouya.com/docs/components/audio/)
- [Barcode](https://kashi.sepantapouya.com/docs/components/barcode/)
- [Carousel](https://kashi.sepantapouya.com/docs/components/carousel/)
- [Gallery, Lightbox](https://kashi.sepantapouya.com/docs/components/gallery/)
- [QRCode](https://kashi.sepantapouya.com/docs/components/qr-code/)

### ناوبری

- [Breadcrumb](https://kashi.sepantapouya.com/docs/components/breadcrumb/)
- [CommandPalette](https://kashi.sepantapouya.com/docs/components/command-palette/)
- [ContextMenu, MenuItem, MenuSeparator](https://kashi.sepantapouya.com/docs/components/context-menu/)
- [DropdownMenu, MenuItem, SubMenu, MenuSeparator, MenuLabel](https://kashi.sepantapouya.com/docs/components/dropdown-menu/)
- [Navbar](https://kashi.sepantapouya.com/docs/components/navbar/)
- [NavigationBar](https://kashi.sepantapouya.com/docs/components/navigation-bar/)
- [Pagination](https://kashi.sepantapouya.com/docs/components/pagination/)
- [SideNav](https://kashi.sepantapouya.com/docs/components/side-nav/)
- [Stepper](https://kashi.sepantapouya.com/docs/components/stepper/)
- [TableOfContents](https://kashi.sepantapouya.com/docs/components/table-of-contents/)
- [Tabs, TabList, Tab, TabPanel](https://kashi.sepantapouya.com/docs/components/tabs/)

### دکمه و کنش

- [ButtonGroup, Button](https://kashi.sepantapouya.com/docs/components/button-group/)
- [Button](https://kashi.sepantapouya.com/docs/components/button/)
- [CopyButton](https://kashi.sepantapouya.com/docs/components/copy-button/)
- [Fab, FabMenu, MenuItem](https://kashi.sepantapouya.com/docs/components/fab/)
- [Link](https://kashi.sepantapouya.com/docs/components/link/)
- [SplitButton, MenuItem, SubMenu, MenuSeparator](https://kashi.sepantapouya.com/docs/components/split-button/)
- [Toggle, ToggleGroup](https://kashi.sepantapouya.com/docs/components/toggle-group/)
- [Toolbar, ToolbarGroup, ToolbarSeparator, ToolbarSpacer, Menubar](https://kashi.sepantapouya.com/docs/components/toolbar/)

### انتخاب و جستجو

- [Cascader](https://kashi.sepantapouya.com/docs/components/cascader/)
- [ChipGroup](https://kashi.sepantapouya.com/docs/components/chips/)
- [ColorPicker](https://kashi.sepantapouya.com/docs/components/color-picker/)
- [Combobox](https://kashi.sepantapouya.com/docs/components/combobox/)
- [FilterBuilder](https://kashi.sepantapouya.com/docs/components/filter-builder/)
- [MultiSelect](https://kashi.sepantapouya.com/docs/components/multi-select/)
- [SearchSuggest](https://kashi.sepantapouya.com/docs/components/search-suggest/)
- [SegmentedControl](https://kashi.sepantapouya.com/docs/components/segmented-control/)
- [Select](https://kashi.sepantapouya.com/docs/components/select/)
- [SwatchGroup](https://kashi.sepantapouya.com/docs/components/swatch-group/)
- [TagInput](https://kashi.sepantapouya.com/docs/components/tag-input/)
- [TransferList](https://kashi.sepantapouya.com/docs/components/transfer-list/)
- [TreeSelect](https://kashi.sepantapouya.com/docs/components/tree-select/)
- [DateWheelPicker, TimeWheelPicker, WheelPicker](https://kashi.sepantapouya.com/docs/components/wheel-picker/)

### فرم و ورودی

- [Checkbox](https://kashi.sepantapouya.com/docs/components/checkbox/)
- [DateTimePicker](https://kashi.sepantapouya.com/docs/components/date-time-picker/)
- [FileUpload](https://kashi.sepantapouya.com/docs/components/file-upload/)
- [useForm و اعتبارسنجی فرم](https://kashi.sepantapouya.com/docs/components/form/)
- [ImageCropper](https://kashi.sepantapouya.com/docs/components/image-cropper/)
- [InfoLabel](https://kashi.sepantapouya.com/docs/components/info-label/)
- [InlineEdit](https://kashi.sepantapouya.com/docs/components/inline-edit/)
- [Input, Textarea](https://kashi.sepantapouya.com/docs/components/input/)
- [NumberInput](https://kashi.sepantapouya.com/docs/components/number-input/)
- [PasswordStrength](https://kashi.sepantapouya.com/docs/components/password-strength/)
- [Radio](https://kashi.sepantapouya.com/docs/components/radio/)
- [Rating](https://kashi.sepantapouya.com/docs/components/rating/)
- [RichTextEditor](https://kashi.sepantapouya.com/docs/components/rich-text/)
- [SignaturePad](https://kashi.sepantapouya.com/docs/components/signature-pad/)
- [Slider](https://kashi.sepantapouya.com/docs/components/slider/)
- [Switch](https://kashi.sepantapouya.com/docs/components/switch/)

### جدول و داده

- [DataImport](https://kashi.sepantapouya.com/docs/components/data-import/)
- [DescriptionList](https://kashi.sepantapouya.com/docs/components/description-list/)
- [DiffViewer](https://kashi.sepantapouya.com/docs/components/diff-viewer/)
- [InfiniteScroll](https://kashi.sepantapouya.com/docs/components/infinite-scroll/)
- [JsonViewer](https://kashi.sepantapouya.com/docs/components/json-viewer/)
- [List, ListItem](https://kashi.sepantapouya.com/docs/components/list/)
- [OrgChart](https://kashi.sepantapouya.com/docs/components/org-chart/)
- [PivotTable](https://kashi.sepantapouya.com/docs/components/pivot-table/)
- [DataTable](https://kashi.sepantapouya.com/docs/components/table/)
- [TreeView](https://kashi.sepantapouya.com/docs/components/tree-view/)
- [VirtualList](https://kashi.sepantapouya.com/docs/components/virtual-list/)

### کار و همکاری

- [EventCalendar](https://kashi.sepantapouya.com/docs/components/event-calendar/)
- [Gantt](https://kashi.sepantapouya.com/docs/components/gantt/)
- [Kanban](https://kashi.sepantapouya.com/docs/components/kanban/)
- [NotificationCenter, NotificationList](https://kashi.sepantapouya.com/docs/components/notifications/)
- [Scheduler](https://kashi.sepantapouya.com/docs/components/scheduler/)
- [SortableList](https://kashi.sepantapouya.com/docs/components/sortable/)

### ابزارهای فارسی

- [ActivityHeatmap](https://kashi.sepantapouya.com/docs/persian/activity-heatmap/)
- [AddressForm](https://kashi.sepantapouya.com/docs/persian/address/)
- [AppointmentPicker](https://kashi.sepantapouya.com/docs/persian/appointment/)
- [BankCard](https://kashi.sepantapouya.com/docs/persian/bank-card/)
- [BusinessHours, WeekdayPicker](https://kashi.sepantapouya.com/docs/persian/business-hours/)
- [Countdown](https://kashi.sepantapouya.com/docs/persian/countdown/)
- [DatePicker, Calendar](https://kashi.sepantapouya.com/docs/persian/date-picker/)
- [DateRangePicker](https://kashi.sepantapouya.com/docs/persian/date-range/)
- [DateTile](https://kashi.sepantapouya.com/docs/persian/date-tile/)
- [PersianInput](https://kashi.sepantapouya.com/docs/persian/input/)
- [Invoice](https://kashi.sepantapouya.com/docs/persian/invoice/)
- [IranMap](https://kashi.sepantapouya.com/docs/persian/iran-map/)
- [Money](https://kashi.sepantapouya.com/docs/persian/money/)
- [MonthPicker](https://kashi.sepantapouya.com/docs/persian/month-picker/)
- [OtpInput](https://kashi.sepantapouya.com/docs/persian/otp/)
- [PriceRange](https://kashi.sepantapouya.com/docs/persian/price-range/)
- [ProvinceSelect](https://kashi.sepantapouya.com/docs/persian/province/)
- [PaymentReceipt](https://kashi.sepantapouya.com/docs/persian/receipt/)
- [PersianTextarea](https://kashi.sepantapouya.com/docs/persian/text-fix/)
- [TimePicker, TimeClock](https://kashi.sepantapouya.com/docs/persian/time-picker/)
- [ابزارهای فارسی عمومی](https://kashi.sepantapouya.com/docs/persian/utilities/)
- [اسکیماهای Zod و Yup](https://kashi.sepantapouya.com/docs/schemas/)

## مسیر استخراج جزئیات

راهنمای رسمی MCP هشت ابزار معرفی می‌کند:

| ابزار | کاربرد |
|---|---|
| `kashi_list_docs` | فهرست صفحه‌های مستندات، کنترل‌ها، فیلدهای فارسی و راهنماها |
| `kashi_search_docs` | جستجو در مستندات فارسی و انگلیسی |
| `kashi_get_docs` | دریافت مستندات کامل یک کامپوننت شامل props، نمونه‌های React و HTML، CSS variables و دسترس‌پذیری |
| `kashi_search_icons` | جستجوی آیکون |
| `kashi_get_icon` | دریافت کد آیکون |
| `kashi_get_tokens` | دریافت توکن‌های طراحی |
| `kashi_create_theme` | ساخت تم برند |
| `kashi_persian` | ابزارهای اعتبارسنجی و تبدیل داده فارسی |

نمونه پیکربندی‌ای که مستند رسمی Kashi برای VS Code و GitHub Copilot در محیط ویرایشگر ارائه می‌کند، در `.vscode/mcp.json` با کلید `servers` است. این با پیکربندی Repository Settings برای Copilot Cloud Agent یکسان فرض نمی‌شود؛ برای اجرای Cloud Agent باید پیکربندی MCP مخزن در تنظیمات GitHub نیز بررسی شود.

## وضعیت استخراج و محدودیت‌ها

| بخش | وضعیت |
|---|---|
| شناسایی منابع رسمی | انجام شد |
| ثبت فهرست کنترل‌ها و مسیر مستندات | انجام شد |
| شناسایی ابزارهای MCP | انجام شد از روی راهنمای رسمی |
| اجرای واقعی Kashi MCP در این نشست | انجام نشده |
| دریافت جزئیات کامل props/events هر کنترل از MCP | در انتظار اجرای MCP |
| ثبت نمونه‌های HTML/React برای تمام کنترل‌ها | در انتظار استخراج جزئیات |
| ثبت CSS variables اختصاصی هر کنترل | در انتظار استخراج جزئیات |
| تطبیق نسخه با نسخه مصرفی آریا | نیازمند بررسی نسخه نصب‌شده/هدف |
| تغییر کد اجرایی آریا | انجام نشده و خارج از محدوده این مرحله |

### اختلاف شمارش در صفحات رسمی

صفحه معرفی کامپوننت‌ها در مستندات انگلیسی عدد ۱۱۶ را نمایش می‌دهد؛ صفحه نصب/رجیستری shadcn تعداد ۱۶۱ مورد را ذکر می‌کند. این دو عدد بدون بررسی تعریف «کامپوننت» و تفاوت رجیستری/صفحه‌های نمایشی قابل مقایسه مستقیم نیستند؛ بنابراین این مرجع هیچ‌کدام را به‌عنوان شمار نهایی API مستقل اعلام نمی‌کند.

## قواعد استفاده در آریا

1. پیش از استفاده از هر کنترل، صفحه رسمی همان کنترل و API دقیق نسخه هدف خوانده شود.
2. نام prop، نوع، مقدار پیش‌فرض، رویداد و رفتار نباید از روی نام یا نمونه مشابه حدس زده شود.
3. نمونه React و Web Component دو API جدا هستند؛ آن‌ها را با یکدیگر مخلوط نکنید.
4. در صورت استفاده از HTML/Web Components، attributes و events همان بخش وب‌کامپوننت صفحه رسمی ملاک است.
5. این پوشه فقط مرجع مطالعه است و مجوز تغییر یا بازنویسی کد Kashi یا آریا محسوب نمی‌شود.
6. تا زمان تأیید نسخه هدف و دریافت مستندات تفصیلی، هیچ کنترل Kashi در آریا ادغام نشود.

## تاریخچه

- ۱۴۰۵/۱۰/۰۷: فهرست رسمی `llms.txt`، راهنمای AI/MCP و معرفی سیستم طراحی بررسی و این فهرست مرجع ثبت شد.
