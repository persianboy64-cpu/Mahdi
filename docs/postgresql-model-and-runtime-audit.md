# وضعیت: ممیزی مدل داده و مسیر اجرای دیتابیس آریا؛ این سند فقط گزارش بررسی است و تغییر در کد عملیاتی را مجاز نمی‌کند.

## دامنه بررسی
شاخه `database-postgresql-unification`، فایل‌های:
- `IRP-V1/src/IRP.Api/Data.cs`
- `IRP-V1/src/IRP.Api/Program.cs`
- `IRP-V1/src/IRP.Api/IRP.Api.csproj`
- `IRP-V1/src/IRP.Api/SqliteSchemaCompatibility.cs`
- `IRP-V1/src/IRP.Desktop/MainWindow.cs`
- `IRP-V1/src/IRP.Desktop/Program.cs`
- فهرست پوشه‌های API و Desktop

این بررسی بر پایه محتوای فایل‌های GitHub است؛ build یا اجرای دیتابیس در این گام انجام نشده است.

## 1. مدل EF Core
در `Data.cs` تعداد 17 مجموعه DbSet شناسایی شد:

| DbSet | جدول پیش‌فرض EF |
|---|---|
| Contractors | Contractors |
| ContractorStatusHistories | ContractorStatusHistories |
| Devices | Devices |
| Rates | Rates |
| WeightOperations | WeightOperations |
| BaseMappings | BaseMappings |
| Pellas | Pellas |
| BaseCategories | BaseCategories |
| RawScaleRecords | RawScaleRecords |
| HourOperations | HourOperations |
| FuelOperations | FuelOperations |
| FuelPurchases | FuelPurchases |
| FuelTypes | FuelTypes |
| FinancialTransactions | FinancialTransactions |
| Users | Users |
| CompanySettings | CompanySettings |
| OperationAuditEntries | OperationAuditEntries |

تنظیمات صریح مدل شامل unique indexها برای نام پیمانکار، نام کاربری، کد دستگاه، پلاک نرمال‌شده (فیلترشده)، کلید مبنا، نام پله، نام دسته‌بندی و نوع سوخت است. همچنین precision برای وزن، نرخ، مبلغ، ساعت و مقادیر سوخت تنظیم شده است.

**نکته مهم:** در مدل فعلی فقط رابطه navigation صریح مشاهده‌شده، ارتباط Device به Contractor است. برای سایر فیلدهای شناسه‌ای مانند ContractorId در تاریخچه وضعیت و BaseCategoryId در BaseMapping، باید تصمیم درباره FK واقعی و رفتار حذف قبل از ساخت migration روشن شود. ایجاد FK بدون بررسی داده‌های فعلی می‌تواند migration را شکست دهد.

## 2. وضعیت migration
- پوشه `IRP-V1/src/IRP.Api/Migrations` در شاخه بررسی‌شده وجود ندارد (درخواست محتوا پاسخ 404 داد).
- در پروژه API بسته EF Core Design وجود دارد، اما وجود ابزار/فایل migration نسخه‌بندی‌شده تأیید نشد.
- startup همچنان `EnsureCreatedAsync()` را اجرا می‌کند.
- در `Program.cs` تعداد 8 فراخوانی `ExecuteSqlRawAsync` وجود دارد که بخشی از DDL و indexهای schema را در startup اجرا می‌کنند.
- در نتیجه، ساخت migration پایه از روی مدل به‌تنهایی امن نیست: باید ابتدا با DDL دستی و schema موجود تطبیق داده شود تا از حذف ستون‌ها، تغییر نوع یا ساخت دوباره جدول‌ها جلوگیری شود.

## 3. شکاف کلیدی بین API و Desktop
در `MainWindow.cs` برنامه دسکتاپ هنگام اجرای سرویس محلی این تنظیمات را اعمال می‌کند:
- `IRP_STORAGE=sqlite`
- `ConnectionStrings__Irp=Data Source=.../arya.db`
- در حالت LAN، آدرس سرویس روی `0.0.0.0:5187` bind می‌شود، اما provider و فایل دیتابیس همچنان SQLite محلی هستند.

بنابراین، با وجود موفقیت CI برای PostgreSQL، مسیر اجرای Desktop فعلی هنوز SQLite است. همچنین bind شدن API روی شبکه به‌تنهایی به معنی دیتابیس مشترک LAN نیست؛ در مسیر فعلی فایل دیتابیس روی همان میزبان سرویس قرار دارد. معماری LAN باید به‌صورت صریح تعیین کند که یک میزبان مرکزی PostgreSQL دارد و کلاینت‌ها به API مرکزی متصل می‌شوند، یا مدل دیگری مدنظر است.

## 4. وضعیت سازگاری SQLite
در `SqliteSchemaCompatibility.cs`:
- 11 دستور `CREATE TABLE IF NOT EXISTS` برای جداول/ساختارهای SQLite شناسایی شد.
- 37 فراخوانی `EnsureColumnAsync` برای افزودن ستون‌های سازگاری شناسایی شد.
- کد از `Microsoft.Data.Sqlite`، `PRAGMA` و syntax مخصوص SQLite استفاده می‌کند.
- این فایل باید در مرحله نهایی حذف شود، اما فقط بعد از آماده شدن ابزار انتقال داده و اثبات مهاجرت موفق؛ حذف زودهنگام مسیر ارتقای نصب‌های قدیمی را از بین می‌برد.

## 5. یافته‌ها و اولویت
| شناسه | شدت | یافته | اقدام لازم |
|---|---|---|---|
| DB-007 | بحرانی | Desktop صریحاً SQLite را انتخاب می‌کند، حتی در مسیر LAN | طراحی و پیاده‌سازی سرویس PostgreSQL محلی/مرکزی و قرارداد اتصال |
| DB-008 | بحرانی | schema با EnsureCreated و DDL دستی startup مدیریت می‌شود | تطبیق کامل مدل و DDL و سپس migrations |
| DB-009 | زیاد | 17 DbSet وجود دارد ولی migration پایه و snapshot تأیید نشد | ایجاد migration پس از تثبیت مدل |
| DB-010 | زیاد | برخی شناسه‌ها در مدل FK صریح ندارند | بررسی orphan data و تصمیم FK/رفتار حذف پیش از migration |
| DB-011 | زیاد | سازگاری SQLite شامل 37 افزودن ستون و DDL مستقل است | طراحی انتقال نسخه‌دار و حفظ داده پیش از حذف کد |
| DB-012 | زیاد | bind شبکه در Desktop با SQLite محلی همراه است | تعریف معماری LAN و تست کلاینت‌های چندگانه به API مرکزی |

## 6. تصمیمات فنی مورد نیاز در همین شاخه
پیشنهاد فنی برای ادامه:
1. ابتدا migrationهای PostgreSQL را در یک دیتابیس CI خالی بسازیم و تمام 17 جدول و indexها را از مدل تثبیت‌شده ایجاد کنیم.
2. سپس schema ساخته‌شده با DDL موجود در startup مقایسه شود و اختلاف‌ها به migrationهای بعدی منتقل شوند.
3. قبل از افزودن FK، queryهای orphan-check برای `ContractorStatusHistories.ContractorId` و `BaseMappings.BaseCategoryId` و هر شناسه مرجع دیگر اجرا شوند.
4. ابزار انتقال SQLite جدا از API ساخته شود؛ ابتدا فقط report/dry-run، سپس انتقال به PostgreSQL خالی.
5. PostgreSQL محلی Windows و PostgreSQL مرکزی LAN باید lifecycle، اتصال و پشتیبان‌گیری مشخص و جداگانه داشته باشند.
6. تا پایان آزمون انتقال، مسیر SQLite فعلی حفظ شود.

## نتیجه این مرحله
ممیزی ساختار مدل و اجرای Desktop تکمیل و در این سند ثبت شد. هیچ فایل کد عملیاتی، تنظیمات اجرایی، دیتابیس یا نصاب تغییر نکرده است. این مرحله هنوز migration یا انتقال داده را اجرا نکرده است.


## 7. نتیجه اجرای CodeQL در CI
اجرای CodeQL شماره 14 برای commit `7bf41dba2b5f788a40f6d1c1d28a3772c4c9d4f5` با وضعیت failure پایان یافت. بررسی لاگ job علت را روشن کرد:
- CodeQL در حالت `autobuild` تلاش کرد پروژه `IRP.Updater.csproj` را روی runner لینوکسی بسازد.
- ساخت آن پروژه با خطای `NETSDK1100` شکست خورد؛ برای ساخت پروژه Windows روی Linux باید `EnableWindowsTargeting=true` تنظیم شود.
- سپس auto-detect نتوانست build method مناسبی پیدا کند.
- علاوه بر آن، لاگ می‌گوید Code Scanning در تنظیمات این مخزن فعال نیست؛ بنابراین حتی پس از اصلاح build، بارگذاری نتیجه CodeQL بدون فعال‌سازی Code Scanning از تنظیمات مخزن تأیید نخواهد شد.
- این شکست، نشانه آسیب‌پذیری قطعی در کد نیست؛ شکست پیکربندی/ساخت تحلیل امنیتی است.
- هشدار CodeQL Action v3 نیز اعلام می‌کند این نسخه در دسامبر 2026 منسوخ می‌شود و باید به v4 ارتقا یابد.

اقدام اصلاحی پیشنهادی:
1. تغییر CodeQL به build دستی و ساخت فقط پروژه‌های C# موردنظر با `-p:EnableWindowsTargeting=true` در runner Linux، یا انتقال تحلیل به runner Windows.
2. ارتقای CodeQL Actions از v3 به v4.
3. فعال‌سازی Code Scanning در تنظیمات مخزن توسط مالک؛ این تنظیم از طریق تغییر فایل workflow به‌تنهایی قابل انجام نیست.
4. اجرای مجدد و بررسی خروجی نهایی تحلیل.

وضعیت این مورد: **باز**. در این مرحله workflow امنیتی تغییر نکرده است؛ چون تنظیمات امنیتی مخزن و دامنه پروژه‌های مورد تحلیل باید به‌صورت جداگانه و قابل بازبینی اصلاح شوند.


## 8. ممیزی فقط‌خواندنی orphanها در PostgreSQL CI
برای عملی‌کردن بررسی روابطی که در مدل EF Core هنوز FK صریح ندارند، یک اسکریپت فقط‌خواندنی اضافه شد:
- فایل: `scripts/postgresql-relationship-audit.sql`
- بررسی وجود چهار جدول `Contractors`، `ContractorStatusHistories`، `BaseMappings` و `BaseCategories`.
- شمارش و رد کردن رکوردهای یتیم در `ContractorStatusHistories.ContractorId`.
- شمارش و رد کردن رکوردهای یتیم در `BaseMappings.BaseCategoryId` (فقط مقادیر غیر NULL).
- اسکریپت هیچ INSERT/UPDATE/DELETE/DDL اجرا نمی‌کند.

این اسکریپت به workflow `.github/workflows/arya-quality-gates.yml` افزوده شد تا پس از readiness موفق API روی PostgreSQL آزمایشی CI اجرا شود. اگر جدول لازم وجود نداشته باشد یا orphan پیدا شود، job با خطا متوقف می‌شود.

**وضعیت اجرا:** برای commit `6d94161183fe1142ea4748837e9be5d82156a6f7` اجرای workflow کنترل کیفیت شماره 20 با شناسه `51098960437` در زمان بررسی در وضعیت queued/pending بود؛ بنابراین نتیجه این تست هنوز موفق یا ناموفق اعلام نمی‌شود. نتیجه باید پس از پایان job از GitHub Actions خوانده شود.

**محدودیت:** CI از دیتابیس تازه و آزمایشی استفاده می‌کند و در این مرحله رکوردهای واقعی نصب‌های SQLite را بررسی نمی‌کند. اسکریپت فعلاً دو رابطه شناخته‌شده را کنترل می‌کند و جایگزین بررسی کامل همه روابط/قیود نیست.


## 9. نتیجه نهایی اجرای PostgreSQL Quality Gates روی commit ac7f471
اجرای PR شماره 23 با شناسه `51100095375` در GitHub Actions با نتیجه **success** پایان یافت. جزئیات job:
- PostgreSQL 16 service container با موفقیت healthy شد.
- API با connection string آزمایشی PostgreSQL بالا آمد و endpoint آمادگی پاسخ `{"status":"ready","database":"connected"}` داد.
- اسکریپت `scripts/postgresql-relationship-audit.sql` اجرا شد و خروجی `relationship-orphan-audit-passed` ثبت شد.
- API و Desktop build شدند؛ هیچ خطای build وجود نداشت.
- اعتبارسنجی Web/PWA و Service Worker/offline queue نیز موفق بود.

**تفسیر محدود نتیجه orphan audit:** این CI روی دیتابیس تازه و خالی اجرا شده است. موفقیت آن ثابت می‌کند اسکریپت و ساختار جدول‌های آزمایشی قابل اجرا هستند و در آن دیتابیس orphan شناسایی نشده؛ اما درباره وجود یا نبود orphan در دیتابیس‌های واقعی SQLite کاربران نتیجه‌ای نمی‌دهد و جایگزین انتقال آزمایشی داده نیست.

## 10. نکات تکمیلی از بازخوانی مستقیم Data.cs و لاگ CI
- در `Data.cs`، کلاس `Device` دارای navigation به `Contractor` است؛ اما `ContractorStatusHistory.ContractorId` فاقد navigation و پیکربندی صریح `HasOne/HasForeignKey` است.
- همچنین `BaseMapping.BaseCategoryId` فاقد navigation و پیکربندی صریح FK است. بنابراین این دو شناسه در مدل فعلی به‌تنهایی تضمین‌کننده FK در schema EF نیستند؛ تصمیم درباره FK، nullable بودن و رفتار حذف باید قبل از migration ثبت شود.
- در اجرای موفق CI، هشدار کامپایل API با کد `CS0168` در `Program.cs:428` درباره متغیر استفاده‌نشده `ex` دیده شد.
- در Build دسکتاپ هشدار `CS8603` در `MainWindow.cs:915` درباره احتمال بازگشت null و هشدارهای تعارض نسخه `WindowsBase` دیده شد. Build با صفر خطا موفق بود، اما این هشدارها برای رسیدگی مستقل باقی می‌مانند.
- هشدار deprecation مربوط به Node.js 20 برای برخی actionها نیز در لاگ دیده شد؛ این مورد باید در نگهداری workflowها پیگیری شود.

## وضعیت CI امنیت و بسته‌بندی در PR
در زمان آخرین بازبینی پس از پایان Quality Gates:
- CodeQL run `51100095048` هنوز در مرحله `analyze` و در وضعیت in_progress بود؛ نتیجه امنیتی نهایی هنوز تأیید نشده است.
- Windows workflow run `51100095004` در حال ساخت نصاب بود. مراحل publish API، smoke test SQLite/RBAC/backup، publish Desktop و Online Installer موفق شده بودند؛ مراحل نهایی ساخت EXE، Delta و artifact هنوز تکمیل نشده بودند.
- این اجرا با رویداد `pull_request` شروع شده است. مرحله انتشار Release در workflow فقط برای رویداد `push` تعریف شده؛ بنابراین اجرای PR مجاز به انتشار نسخه جدید نیست. PR شماره 1 همچنان باید draft و ادغام‌نشده باقی بماند.

## نتیجه به‌روزشده
Quality Gates مربوط به PostgreSQL، orphan audit آزمایشی، Build API/Desktop و اعتبارسنجی Web/PWA موفق شده‌اند. با این حال، CodeQL و بسته‌بندی Windows در آخرین مشاهده هنوز در حال اجرا بودند. هیچ migration نسخه‌بندی‌شده، انتقال SQLite به PostgreSQL، حذف provider SQLite یا تغییر مسیر اجرای Desktop انجام نشده است.


## 11. Migration پایه نسخه‌بندی‌شده ایجاد و اعتبارسنجی شد
- کارخانه طراحی‌زمان EF Core در `IRP-V1/src/IRP.Api/IrpDbDesignTimeFactory.cs` اضافه شد.
- Migration پایه `20261222155518_InitialPostgresSchema` به همراه Designer و ModelSnapshot در پوشه `IRP-V1/src/IRP.Api/Migrations` تولید و در شاخه کاری ثبت شد.
- Migration شامل ۱۷ جدول برنامه و جدول تاریخچه EF Core است.
- تولید SQL idempotent و Build API پس از تولید Migration موفق بود.
- Artifact خروجی SQL با نام `arya-postgresql-initial-migration-sql` برای ۱۴ روز در اجرای scaffold نگهداری می‌شود.

## 12. راه‌اندازی Migration و پذیرش ساختار PostgreSQL قدیمی
- فایل `PostgreSqlMigrationBootstrap.cs` اضافه شد.
- برای دیتابیس PostgreSQL تازه یا دارای تاریخچه معتبر، API از `MigrateAsync()` استفاده می‌کند.
- برای ساختار قدیمی فاقد تاریخچه Migration، API مسیر جداگانه‌ای دارد: تشخیص ساختار، اجرای DDL سازگاری موجود، کنترل وجود ۱۷ جدول، بررسی orphanها و اطمینان از کلیدهای خارجی Device و ContractorStatusHistory؛ سپس فقط پس از موفقیت این کنترل‌ها شناسه Migration پایه در `__EFMigrationsHistory` ثبت می‌شود.
- اگر ساختار ناقص، تاریخچه ناشناخته یا داده یتیم پیدا شود، پذیرش خودکار متوقف می‌شود؛ هیچ ردیف داده‌ای برای عبور از کنترل‌ها حذف نمی‌شود.
- مسیر SQLite فعلاً همچنان `EnsureCreatedAsync` و `SqliteSchemaCompatibility` را به‌کار می‌برد.

## 13. نتایج آزمون‌های واقعی PostgreSQL
اجرای `Arya PostgreSQL Migration Integration` شماره ۷، شناسه `51104005565`، با نتیجه **success** پایان یافت:
- Migration پایه روی PostgreSQL 16 تمیز اعمال شد.
- ۱۷ جدول برنامه و یک رکورد تاریخچه Migration تأیید شد.
- اسکریپت بررسی رابطه‌ها و orphanها موفق شد.
- درج و حذف Contractor همراه با حذف آبشاری تاریخچه وضعیت موفق شد.
- آزمون پذیرش ساختار قدیمی فاقد تاریخچه Migration موفق شد؛ این آزمون با کپی schema-only یک دیتابیس آزمایشی و حذف داده تاریخچه شبیه‌سازی شد، نه با دیتابیس واقعی کاربران.
- API Build موفق شد.
همچنین اجرای `Arya Quality Gates` شماره ۵۶، شناسه `51104004935`، با نتیجه **success** پایان یافت: Build API، اجرای API و آمادگی اتصال روی PostgreSQL از مسیر Migration، audit رابطه‌ها، Build دسکتاپ و اعتبارسنجی Web/PWA موفق بودند.

## 14. وضعیت CodeQL
- گردش‌کار CodeQL به v4 ارتقا یافته و API و پروژه‌های Windows به‌صورت صریح build می‌شوند.
- چون قابلیت Code Scanning در تنظیمات مخزن فعال نیست، بارگذاری مستقیم SARIF به GitHub مجاز نیست. برای جلوگیری از نمایش نتیجه امنیتی کاذب، تحلیل اجرا و SARIF به‌صورت Artifact ذخیره می‌شود.
- Artifact تحلیل روی commit `119dfe09bd55721dbdd12b76647a432ba9d04931` بررسی شد و صفر نتیجه CodeQL داشت. اجرای جدیدتر روی commit `2a5d84c5d1fe3d1f6ff1308695bce66cde463ffa` در زمان این گزارش هنوز در حال اجرا بود؛ نتیجه آن هنوز اعلام نمی‌شود.
- برای نمایش هشدارها در Security/Code Scanning مخزن، مالک باید Code Scanning را در Settings مخزن فعال کند.

## 15. موانع باقی‌مانده برای PostgreSQL-only
- `IRP.Api.csproj` هنوز به `Microsoft.EntityFrameworkCore.Sqlite` و `SQLitePCLRaw.bundle_e_sqlite3` وابسته است.
- `MainWindow.cs` دسکتاپ هنوز `IRP_STORAGE=sqlite` و فایل `arya.db` را تنظیم می‌کند؛ در حالت LAN نیز API محلی با SQLite محلی اجرا می‌شود و دیتابیس مشترک PostgreSQL ایجاد نمی‌شود.
- `SqliteSchemaCompatibility.cs` و `scripts/smoke-test-offline.ps1` هنوز مسیر SQLite دارند.
- گردش‌کار Windows هنوز بسته آفلاین را با توضیح ذخیره داده در `arya.db` می‌سازد و کپی فایل‌های `arya.db`، `-wal` و `-shm` را برای پشتیبان پیش از بروزرسانی انجام می‌دهد.
- ابزار انتقال داده SQLite به PostgreSQL، تطبیق تعداد ردیف‌ها/checksum، backup/restore با `pg_dump/pg_restore` و آزمون بازیابی هنوز تکمیل نشده‌اند.
- آزمون بار حداقل ۵۰ کاربر همزمان و آزمون CRUD/تعارض داده‌ها هنوز انجام نشده است.
- در مدل EF Core، `BaseMapping.BaseCategoryId` همچنان nullable و بدون FK است. همچنین precisionهای `CompanySettings.RetentionPercent`، `HourOperation.BreakHours` و `RawScaleRecord.Weight` در مدل به‌صورت صریح تعیین نشده‌اند؛ این اختلاف‌ها پیش از Migration بعدی باید با تأیید مالک مدل تصمیم‌گیری شوند.

## وضعیت انتشار و شاخه‌ها
- تمام تغییرات این مرحله فقط در شاخه `database-postgresql-unification` هستند.
- `main` و Release رسمی `1.0.4` تغییر نکرده‌اند.
- PR شماره ۱ همچنان Draft و ادغام‌نشده است.
- هیچ نسخه جدیدی منتشر نشده است.

## 16. الحاقیه وضعیت اجرایی پس از حذف provider SQLite
**این بخش جدیدترین وضعیت شاخه را بیان می‌کند؛ بخش‌های ۱ تا ۱۵ تاریخچه ممیزی و snapshotهای قبلی هستند و برخی گزاره‌های آن‌ها با وضعیت فعلی جایگزین شده‌اند.**

### تغییرات ثبت‌شده
- IRP.Api/Program.cs: provider عملیاتی فقط Npgsql است؛ تنظیم IRP_STORAGE=sqlite یا connection string با قالب Data Source= به‌صورت صریح رد می‌شود.
- IRP.Api.csproj: ارجاع‌های Microsoft.EntityFrameworkCore.Sqlite و SQLitePCLRaw.bundle_e_sqlite3 حذف شده‌اند.
- SqliteSchemaCompatibility.cs: فایل حذف شده است.
- MainWindow.cs: شروع API محلی به PostgreSqlLocalManager متصل شده و connection string PostgreSQL محلی به API تحویل می‌شود؛ هنگام خروج، توقف کنترل‌شده PostgreSQL انجام می‌شود.
- PostgreSqlLocalManager.cs: خوشه PostgreSQL محلی را در مسیر LocalAppData ایجاد و اجرا می‌کند؛ رمزهای مدیر و برنامه با DPAPI CurrentUser محافظت می‌شوند.
- Migration افزایشی 20261222161723_PostgreSqlModelUpdate اضافه شده است؛ این migration FK اختیاری BaseMappings.BaseCategoryId به BaseCategories با رفتار Restrict و precision سه ستون عددی را اعمال می‌کند.
- پس از پذیرش schema قدیمی PostgreSQL، API اکنون migrationهای بعد از baseline را نیز اجرا می‌کند.
- workflow تولید migration از این پس تغییرات مدل را با نام یکتای زمان‌دار scaffold می‌کند.
- workflow ویندوز برای بسته‌بندی PostgreSQL 16 portable، بررسی SHA256 آرشیو، افزودن bin/lib/share و پیش‌نیاز Visual C++ تغییر کرده است.
- smoke test آفلاین از PostgreSQL استفاده می‌کند و workflow نصب، backup پیش از به‌روزرسانی را پس از توقف امن PostgreSQL از پوشه data تهیه می‌کند.
- Quality Gates شامل بررسی نبود provider SQLite در مسیرهای عملیاتی و نبود pending model changes است.
- workflow ویندوز در شاخه کاری برای تست بسته‌بندی اجرا می‌شود، اما انتشار Release فقط روی main مجاز است.

### اعتبارسنجی
- تولید Migration افزایشی روی commit 8cd1c3c9a7425e76dbd951c51faaabf894f8b4f0 با موفقیت پایان یافت و commit تولیدشده a469190e82f5f39b3d2248245bba20dbe2dabb24 است.
- workflowهای مربوط به آخرین commit در زمان ثبت این الحاقیه در GitHub Actions در صف/حال اجرا هستند؛ نتیجه نهایی build ویندوز، smoke test PostgreSQL، Quality Gates و legacy migration integration هنوز قطعی نیست و تا پایان اجرا نباید موفق اعلام شود.

### مواردی که هنوز مانع اعلام «حذف کامل و نهایی SQLite» هستند
1. تأیید موفقیت build و smoke test واقعی روی Windows با PostgreSQL portable، از جمله اجرای initdb, pg_ctl, API و CRUD.
2. تأیید اجرای migration پایه و افزایشی روی دیتابیس تمیز و اعمال migration افزایشی روی schema قدیمی.
3. بازبینی کل مخزن برای مراجع باقی‌مانده SQLite در updater، installer، مستندات و مسیرهای جانبی؛ تاریخچه ممیزی قدیمی در همین سند عمداً حفظ شده و به‌عنوان وضعیت فعلی تلقی نمی‌شود.
4. طراحی و تست ابزار انتقال داده SQLite موجود به PostgreSQL، با تطبیق تعداد ردیف‌ها و checksum؛ حذف provider به‌تنهایی داده قدیمی را منتقل نمی‌کند.
5. تکمیل و آزمون backup/restore مستقل PostgreSQL با pg_dump و pg_restore؛ backup پوشه data در نصاب فقط snapshot قبل از update است و جایگزین راهکار بازیابی کامل نیست.
6. آزمون واقعی حالت آفلاین و LAN و آزمون بار حداقل ۵۰ کاربر همزمان.

تا زمانی که موارد فوق تأیید نشده‌اند، هیچ نسخه‌ای منتشر نمی‌شود و حذف کامل SQLite اعلام نخواهد شد.

## وضعیت شاخه و انتشار
- شاخه کاری: database-postgresql-unification.
- main و Release رسمی 1.0.4 دست‌نخورده باقی مانده‌اند.
- PR شماره ۱ همچنان Draft و ادغام‌نشده است.
- هیچ نسخه جدیدی در این مرحله منتشر نشده است.
## 17. وضعیت نهایی حذف SQLite از مسیرهای عملیاتی — 2026-12-22

### موارد حذف‌شده و تأییدشده
- provider و بسته‌های EF Core SQLite از API حذف شده‌اند؛ API فقط Npgsql را ثبت می‌کند.
- فایل SqliteSchemaCompatibility.cs از مخزن حذف شده است.
- Desktop به PostgreSQL محلی متصل است و دیگر فایل arya.db یا حالت SQLite را تنظیم نمی‌کند.
- نصاب آفلاین PostgreSQL portable 16 را همراه دارد؛ smoke test ویندوز با PostgreSQL واقعی موفق شده است.
- مسیرهای smoke test، workflow ویندوز و README از SQLite به PostgreSQL تغییر کرده‌اند.
- کنترل کیفیت شماره 113 (push) و 114 (pull_request) موفق شده است؛ کنترل «نبود provider SQLite و نبود model drift» نیز موفق شد.
- Windows workflow شماره 41 با نتیجه success پایان یافت؛ API، PostgreSQL portable، smoke test، Desktop، Updater، Online Setup، ساخت EXE نصاب، Delta و artifact همگی موفق بودند. Artifact: Arya-Windows-Installer، شناسه 17567627491.
- PostgreSQL Migration Integration شماره 11 با شناسه 51108509856 موفق شد؛ دیتابیس خالی، ۱۷ جدول، روابط، پذیرش schema قدیمی و Migration افزایشی بررسی شدند.
- Arya application validation شماره 46 با نتیجه success پایان یافت.

### مرز دقیق این اعلام
SQLite دیگر provider یا مسیر اجرای برنامه نیست و کد سازگاری آن در مسیر عملیاتی حذف شده است. guard کوچکی در API باقی مانده که رشته اتصال قدیمی Data Source= را رد می‌کند؛ این guard پشتیبانی SQLite نیست.

فایل‌های دیتابیس قدیمی احتمالی در رایانه‌های نصب‌شده به‌صورت خودکار پاک نمی‌شوند؛ برنامه آن‌ها را استفاده نمی‌کند، اما حذف فایل محلی کاربر بدون تأیید جداگانه انجام نمی‌شود. ابزار واردکردن داده از فایل‌های قدیمی نیز در این مرحله ساخته نشده است.

### موارد باقی‌مانده برای پذیرش کامل PostgreSQL در تولید
- پیاده‌سازی و آزمون مستقل pg_dump/pg_restore و بازیابی واقعی.
- آزمون LAN چندکلاینتی و بار حداقل ۵۰ کاربر همزمان.
- نتیجه نهایی CodeQL run شماره 112 در زمان ثبت این بخش هنوز در حال اجرا بود.

بنابراین حذف SQLite از کد و مسیرهای عملیاتی تأیید شده است؛ اما این موضوع به‌تنهایی به معنی تکمیل همه آزمون‌های آمادگی تولید یا انتشار نسخه جدید نیست. شاخه main، Release 1.0.4 و PR شماره 1 همچنان بدون تغییر/ادغام باقی می‌مانند.