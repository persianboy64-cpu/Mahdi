// وضعیت: ورودی پنجره‌های پیام فقط با کنترل‌های Modern Controls 2 نمایش داده می‌شود؛ تغییر این بخش نیازمند تأیید است.
using System.Windows.Forms;

namespace AryaContractorManagement;

public static partial class FormMessageBox
{
    public static bool Prompt(IWin32Window? owner, string message, string caption, string defaultValue, out string value)
    {
        using var dialog = new WebDialogForm(
            PersianDigits(message), PersianDigits(caption), MessageBoxButtons.OKCancel, MessageBoxIcon.Question,
            prompt: true, defaultValue: PersianDigits(defaultValue));
        var result = owner is null ? dialog.ShowDialog() : dialog.ShowDialog(owner);
        value = result == DialogResult.OK ? dialog.InputValue : string.Empty;
        return result == DialogResult.OK;
    }
}
