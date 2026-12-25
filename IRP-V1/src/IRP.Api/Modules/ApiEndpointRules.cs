/* وضعیت: ماژول مستقل API آریا؛ مسیرها و رفتار فعلی حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Diagnostics;
using System.Reflection;
using System.Collections.Concurrent;
using System.Text.Json;
using ClosedXML.Excel;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Authorization;
using IRP.Api;

namespace IRP.Api.Modules;

internal static class ApiEndpointRules
{
    internal static string NormalizeLoadType(string? value) => System.Text.RegularExpressions.Regex.Replace((value ?? "").Normalize(System.Text.NormalizationForm.FormKC).Replace("ي", "ی").Replace("ك", "ک").Trim(), @"\s+", " ");
    internal static string ScaleHeaderKey(string value) => (value??"").Trim().Replace("ي","ی").Replace("ك","ک").Replace("‌"," ").ToLowerInvariant();
    internal static string ScaleMatchKey(string cargo,string pella) => string.Join("|",new[]{cargo,pella}.Select(x=>System.Text.RegularExpressions.Regex.Replace((x??"").Normalize(System.Text.NormalizationForm.FormKC).Replace("ي","ی").Replace("ك","ک").Trim(),"\\s+"," ")).Select(x=>x.ToUpperInvariant()));
    internal static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    internal static string? NormalizeIban(string? value) {
        var normalized = string.IsNullOrWhiteSpace(value) ? null : new string(value.Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant();
        if (normalized is not null && !System.Text.RegularExpressions.Regex.IsMatch(normalized, @"^IR[0-9]{24}$"))
            throw new ArgumentException("شماره شبا باید با IR شروع شود و ۲۴ رقم داشته باشد.");
        return normalized;
    }
    internal static string? ValidateContractor(ContractorInput input) {
        if (string.IsNullOrWhiteSpace(input.Name) || input.Name.Trim().Length > 200) return "نام پیمانکار الزامی است و حداکثر ۲۰۰ نویسه می‌تواند باشد.";
        if (input.Address?.Length > 500 || input.Phone?.Length > 40 || input.NationalId?.Length > 20 || input.BankName?.Length > 100 || input.AccountNumber?.Length > 50) return "طول یکی از فیلدهای اطلاعات پیمانکار بیش از حد مجاز است.";
        if (!string.IsNullOrWhiteSpace(input.NationalId) && !System.Text.RegularExpressions.Regex.IsMatch(input.NationalId.Trim(), @"^[0-9۰-۹٠-٩]{10}$")) return "کد ملی باید ۱۰ رقم باشد.";
        if (input.ContractStartDate is DateOnly start && input.ContractEndDate is DateOnly end && end < start) return "تاریخ پایان قرارداد نمی‌تواند قبل از تاریخ شروع باشد.";
        try { _ = NormalizeIban(input.Iban); } catch (ArgumentException ex) { return ex.Message; }
        return null;
    }
    internal static async Task<bool> ContractorAllowsOperationAsync(IrpDb db, Contractor contractor, DateOnly operationDate) {
        if (contractor.ContractStartDate is DateOnly start && operationDate < start) return false;
        if (contractor.ContractEndDate is DateOnly end && operationDate > end) return false;
        var hasHistory = await db.ContractorStatusHistories.AnyAsync(x => x.ContractorId == contractor.Id);
        if (!hasHistory) return contractor.IsActive;
        var status = await db.ContractorStatusHistories.Where(x => x.ContractorId == contractor.Id && x.EffectiveFrom <= operationDate)
            .OrderByDescending(x => x.EffectiveFrom).ThenByDescending(x => x.Id).FirstOrDefaultAsync();
        return status?.IsActive ?? false;
    }
}
