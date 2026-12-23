using System;
using System.Collections.Generic;
using System.Data;
using System.Threading.Tasks;
using Microsoft.Data.SqlClient;

namespace ModernControlsWpf
{
    public static class ChartData
    {
        // گزارش‌های خودتان را اینجا اضافه کنید؛ صفحه فقط نام گزارش را می‌فرستد، نه SQL
        public static readonly Dictionary<string, string> Queries = new Dictionary<string, string>
        {
            ["وضعیت موارد"] =
                "SELECT CASE IsLocked WHEN 1 THEN N'قفل' ELSE N'باز' END AS [وضعیت], COUNT(*) AS [تعداد] " +
                "FROM dbo.Items GROUP BY IsLocked"
        };

        // سطر اول عنوان ستون‌هاست؛ حداکثر ۱۰۰ سطر داده
        public static async Task<List<object[]>> LoadAsync(string connectionString, string name)
        {
            if (!Queries.TryGetValue(name, out var sql)) throw new InvalidOperationException("گزارش ناشناخته");
            var rows = new List<object[]>();
            using var cn = new SqlConnection(connectionString);
            using var cmd = new SqlCommand(sql, cn);
            await cn.OpenAsync();
            using var r = await cmd.ExecuteReaderAsync(CommandBehavior.SingleResult);
            var header = new object[r.FieldCount];
            for (int i = 0; i < r.FieldCount; i++) header[i] = r.GetName(i);
            rows.Add(header);
            while (rows.Count <= 100 && await r.ReadAsync())
            {
                var row = new object[r.FieldCount];
                for (int i = 0; i < r.FieldCount; i++) row[i] = r.IsDBNull(i) ? "" : r.GetValue(i);
                rows.Add(row);
            }
            return rows;
        }
    }
}
