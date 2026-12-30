// وضعیت مرحله D: Seeder مخرب فقط در Development، روی loopback و دیتابیس صریحاً مجازشده با نام arya_test_* اجرا می‌شود؛ روی دیتابیس عملیاتی fail-closed است. تغییر بعدی نیازمند تأیید مالک پروژه است.
using System.Net;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace IRP.Api;

internal static class AryaTestDataSeeder
{
    private const string SeedMarkerType = "test-seed";
    private const string SeedMarkerUser = "arya-test-seeder";
    private const string CargoType = "کلینکر";
    private const string PellaName = "پله ۱";
    private const string BaseName = "مبنای کلینکر";
    private const string BaseCategoryName = "حمل مواد معدنی";

    public static async Task RunIfEnabledAsync(IServiceProvider services, IConfiguration configuration)
    {
        if (!configuration.GetValue<bool>("ARYA_TEST_DATA_SEED_ON_START"))
            return;

        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IrpDb>();
        var environment = scope.ServiceProvider.GetRequiredService<IHostEnvironment>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("AryaTestDataSeeder");

        // این Seeder شامل DELETE چندین جدول است؛ صرف فعال‌کردن متغیر اجرا مجوز کافی نیست.
        var connectionString = db.Database.GetConnectionString();
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("اجرای Seeder آزمایشی بدون connection string مجاز نیست.");

        var connection = new NpgsqlConnectionStringBuilder(connectionString);
        var isLoopback = string.Equals(connection.Host, "localhost", StringComparison.OrdinalIgnoreCase)
            || (IPAddress.TryParse(connection.Host, out var address) && IPAddress.IsLoopback(address));
        var databaseName = connection.Database ?? string.Empty;
        var isNamedTestDatabase = databaseName.StartsWith("arya_test_", StringComparison.OrdinalIgnoreCase);
        var explicitlyAllowedDatabase = string.Equals(
            configuration["ARYA_TEST_DATABASE"], databaseName, StringComparison.Ordinal);

        if (!environment.IsDevelopment() || !isLoopback || !isNamedTestDatabase || !explicitlyAllowedDatabase)
            throw new InvalidOperationException(
                "Seeder مخرب فقط در محیط Development و روی loopback با دیتابیس arya_test_* که نام آن دقیقاً در ARYA_TEST_DATABASE تأیید شده باشد اجرا می‌شود.");

        if (await db.OperationAuditEntries.AsNoTracking().AnyAsync(x =>
                x.EntityType == SeedMarkerType && x.Action == "completed" && x.Username == SeedMarkerUser))
        {
            logger.LogInformation("ARYA_TEST_DATA_SEED_ALREADY_COMPLETED");
            return;
        }

        var start = new DateOnly(2026, 8, 23);
        var end = new DateOnly(2026, 12, 23);
        const int deviceCount = 50;
        const int dailyWeightCount = 200;
        const int dailyHourCount = 200;
        var totalDays = end.DayNumber - start.DayNumber + 1;

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
        await using var transaction = await db.Database.BeginTransactionAsync();

        // فقط داده‌های عملیاتی و فهرست‌های آزمایشی پاک می‌شوند؛ کاربران و تنظیمات برنامه حفظ می‌شوند.
        await db.OperationAuditEntries.ExecuteDeleteAsync();
        await db.FinancialTransactions.ExecuteDeleteAsync();
        await db.RawScaleRecords.ExecuteDeleteAsync();
        await db.WeightOperations.ExecuteDeleteAsync();
        await db.HourOperations.ExecuteDeleteAsync();
        await db.FuelOperations.ExecuteDeleteAsync();
        await db.FuelPurchases.ExecuteDeleteAsync();
        await db.Rates.ExecuteDeleteAsync();
        await db.BaseMappings.ExecuteDeleteAsync();
        await db.Pellas.ExecuteDeleteAsync();
        await db.BaseCategories.ExecuteDeleteAsync();
        await db.Devices.ExecuteDeleteAsync();
        await db.ContractorStatusHistories.ExecuteDeleteAsync();
        await db.Contractors.ExecuteDeleteAsync();
        await db.FuelTypes.ExecuteDeleteAsync();

        var contractors = Enumerable.Range(1, 5)
            .Select(i => new Contractor
            {
                Name = $"پیمانکار آزمایشی {i:00}",
                Address = "اطلاعات آزمایشی",
                Phone = $"090000000{i:00}",
                ContractStartDate = start,
                ContractEndDate = end,
                IsActive = true
            }).ToList();
        db.Contractors.AddRange(contractors);
        await db.SaveChangesAsync();

        var devices = new List<Device>(deviceCount);
        for (var i = 0; i < 40; i++)
        {
            var number = i + 1;
            var plate = $"TRK-{number:000}";
            devices.Add(new Device
            {
                Code = $"TRK-{number:000}",
                Name = $"کامیون آزمایشی {number:00}",
                Type = "کامیون",
                WorkRole = "بارگیرنده",
                ContractorId = contractors[i % contractors.Count].Id,
                IdentityMode = "plate",
                LicensePlate = plate,
                LicensePlateNormalized = DevicePlateNormalizer.Normalize(plate),
                OwnerName = "مالک آزمایشی",
                IsActive = true
            });
        }

        for (var i = 0; i < 10; i++)
        {
            var number = i + 1;
            var isLoader = i < 5;
            devices.Add(new Device
            {
                Code = $"LOD-{number:000}",
                Name = $"{(isLoader ? "لودر" : "بیل مکانیکی")} آزمایشی {number:00}",
                Type = isLoader ? "لودر" : "بیل مکانیکی",
                WorkRole = "بارکننده",
                ContractorId = contractors[(i + 40) % contractors.Count].Id,
                IdentityMode = "name",
                OwnerName = "مالک آزمایشی",
                IsActive = true
            });
        }

        db.Devices.AddRange(devices);
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var category = new BaseCategory { Name = BaseCategoryName, IsActive = true };
        var pella = new Pella { Name = PellaName, IsActive = true };
        var fuelNames = new[]
        {
            "سوخت دولتی از شرکت نفت",
            "سوخت دولتی از جایگاه خاص",
            "سوخت آزاد"
        };
        db.BaseCategories.Add(category);
        db.Pellas.Add(pella);
        db.FuelTypes.AddRange(fuelNames.Select(name => new FuelTypeDefinition { Name = name, IsActive = true }));
        await db.SaveChangesAsync();

        db.BaseMappings.Add(new BaseMapping
        {
            CargoType = CargoType,
            Pella = PellaName,
            MatchKey = $"{CargoType}|{PellaName}",
            BaseName = BaseName,
            BaseCategoryId = category.Id
        });
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var carriers = devices.Take(40).ToArray();
        var loaders = devices.Skip(40).Take(10).ToArray();
        var fuelByDevice = devices.ToDictionary(x => x.Code, x => fuelNames[(Array.IndexOf(devices.ToArray(), x) % fuelNames.Length)]);
        var slotStarts = new[]
        {
            new TimeOnly(6, 0), new TimeOnly(8, 0),
            new TimeOnly(10, 0), new TimeOnly(13, 0)
        };

        for (var dayIndex = 0; dayIndex < totalDays; dayIndex++)
        {
            var date = start.AddDays(dayIndex);
            var dailyFuelTotals = new Dictionary<string, decimal>(StringComparer.Ordinal);
            var fuelRows = new List<FuelOperation>(deviceCount);

            for (var deviceIndex = 0; deviceIndex < devices.Count; deviceIndex++)
            {
                var device = devices[deviceIndex];
                var fuelType = fuelByDevice[device.Code];
                var consumption = device.WorkRole == "بارگیرنده"
                    ? 30m + ((dayIndex + deviceIndex) % 6) * 2m
                    : 18m + ((dayIndex + deviceIndex) % 5) * 2m;
                var purchase = consumption * 2m;

                fuelRows.Add(new FuelOperation
                {
                    OperationDate = date,
                    DeviceCode = device.Code,
                    FuelType = fuelType,
                    Consumption = consumption,
                    Purchase = purchase
                });
                dailyFuelTotals[fuelType] = dailyFuelTotals.GetValueOrDefault(fuelType) + purchase;
            }

            var weightRows = new List<WeightOperation>(dailyWeightCount);
            for (var i = 0; i < dailyWeightCount; i++)
            {
                var carrier = carriers[i % carriers.Length];
                var loader = loaders[(i * 7 + dayIndex) % loaders.Length];
                var weight = 18m + ((i + dayIndex) % 13) * 0.75m;
                weightRows.Add(new WeightOperation
                {
                    OperationDate = date,
                    OperationTime = new TimeOnly(6 + (i % 10) / 5, (i % 5) * 12),
                    CargoType = CargoType,
                    Origin = "معدن",
                    Pella = PellaName,
                    Destination = "کارخانه سیمان",
                    DeviceCode = carrier.Code,
                    LoadingDeviceCode = loader.Code,
                    BaseName = BaseName,
                    BaseCategoryName = BaseCategoryName,
                    Weight = weight,
                    Services = 1,
                    UnitRate = 0m,
                    Amount = 0m,
                    SourceReference = "ARYA_TEST_SEED_1405"
                });
            }

            var hourRows = new List<HourOperation>(dailyHourCount);
            for (var i = 0; i < dailyHourCount; i++)
            {
                var device = devices[i % devices.Count];
                var slot = slotStarts[(i / devices.Count) % slotStarts.Length];
                var endTime = slot.AddHours(2);
                hourRows.Add(new HourOperation
                {
                    OperationDate = date,
                    DeviceCode = device.Code,
                    StartTime = slot,
                    EndTime = endTime,
                    BreakHours = 0m,
                    WorkType = "عادی",
                    IsApproved = true,
                    Notes = "داده آزمایشی آریا",
                    RegularHours = 2m,
                    OvertimeHours = 0m,
                    Amount = 0m
                });
            }

            var purchaseRows = dailyFuelTotals.Select(x => new FuelPurchase
            {
                OperationDate = date,
                FuelType = x.Key,
                Quantity = x.Value,
                UnitPrice = 0m,
                TotalAmount = 0m,
                Supplier = "تأمین آزمایشی مخزن",
                Notes = "ورودی مخزن برابر دو برابر مصرف روزانه"
            }).ToList();

            db.WeightOperations.AddRange(weightRows);
            db.HourOperations.AddRange(hourRows);
            db.FuelOperations.AddRange(fuelRows);
            db.FuelPurchases.AddRange(purchaseRows);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();
        }

        db.OperationAuditEntries.Add(new OperationAuditEntry
        {
            EntityType = SeedMarkerType,
            EntityId = 1,
            Action = "completed",
            Username = SeedMarkerUser,
            OccurredAtUtc = DateTime.UtcNow,
            AfterJson = System.Text.Json.JsonSerializer.Serialize(new
            {
                startDate = start,
                endDate = end,
                days = totalDays,
                devices = deviceCount,
                weightOperations = totalDays * dailyWeightCount,
                hourOperations = totalDays * dailyHourCount,
                fuelOperations = totalDays * deviceCount,
                fuelPurchaseRatio = 2
            })
        });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        });

        logger.LogInformation(
            "ARYA_TEST_DATA_SEED_COMPLETED Days={Days} Devices={Devices} WeightRows={WeightRows} HourRows={HourRows} FuelRows={FuelRows}",
            totalDays, deviceCount, totalDays * dailyWeightCount, totalDays * dailyHourCount, totalDays * deviceCount);
    }
}
