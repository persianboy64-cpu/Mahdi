using System;
using System.Collections.Generic;
using System.Data;
using System.Threading.Tasks;
using Microsoft.Data.SqlClient;

namespace ModernControlsWpf
{
    public class ComboItem
    {
        public int Id { get; set; }
        public string Name { get; set; }
        public bool CanEdit { get; set; }
        public bool CanDelete { get; set; }
    }

    public class SqlItemStore
    {
        private readonly string _cs;
        public SqlItemStore(string connectionString) { _cs = connectionString; }

        public async Task<List<ComboItem>> SearchAsync(string filter)
        {
            var list = new List<ComboItem>();
            using (var cn = new SqlConnection(_cs))
            using (var cmd = new SqlCommand(
                "SELECT TOP (100) Id, Name, IsLocked FROM dbo.Items " +
                "WHERE @f = N'' OR CHARINDEX(@f, Name) > 0 ORDER BY Name", cn))
            {
                cmd.Parameters.Add("@f", SqlDbType.NVarChar, 200).Value = filter;
                await cn.OpenAsync();
                using (var r = await cmd.ExecuteReaderAsync())
                    while (await r.ReadAsync())
                        list.Add(new ComboItem
                        {
                            Id = r.GetInt32(0),
                            Name = r.GetString(1),
                            CanEdit = !r.GetBoolean(2),
                            CanDelete = !r.GetBoolean(2)
                        });
            }
            return list;
        }

        public async Task<int> AddAsync(string name)
        {
            return (int)await RunAsync(
                "INSERT dbo.Items (Name) OUTPUT INSERTED.Id VALUES (@name)", 0, name);
        }

        public Task UpdateAsync(int id, string name)
        {
            return RunAsync("UPDATE dbo.Items SET Name=@name OUTPUT INSERTED.Id WHERE Id=@id AND IsLocked=0", id, name);
        }

        public Task DeleteAsync(int id)
        {
            return RunAsync("DELETE dbo.Items OUTPUT DELETED.Id WHERE Id=@id AND IsLocked=0", id, "");
        }

        private async Task<object> RunAsync(string sql, int id, string name)
        {
            try
            {
                using (var cn = new SqlConnection(_cs))
                using (var cmd = new SqlCommand(sql, cn))
                {
                    cmd.Parameters.Add("@id", SqlDbType.Int).Value = id;
                    cmd.Parameters.Add("@name", SqlDbType.NVarChar, 200).Value = name;
                    await cn.OpenAsync();
                    object result = await cmd.ExecuteScalarAsync();
                    if (result == null)
                        throw new InvalidOperationException("این مورد قفل است یا کاربر دیگری آن را حذف کرده است.");
                    return result;
                }
            }
            catch (SqlException ex) when (ex.Number == 2601 || ex.Number == 2627)
            {
                throw new InvalidOperationException("این نام قبلاً ثبت شده است.");
            }
            catch (SqlException ex) when (ex.Number == 547)
            {
                throw new InvalidOperationException("این مورد در بخش دیگری استفاده شده و قابل حذف نیست.");
            }
        }
    }
}
