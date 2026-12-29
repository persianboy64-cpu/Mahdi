/*
 * یادداشت معماری: وابستگی‌های مشترک کنترل‌های KashiInput و تقویم/ساعت آریا.
 * منبع تابع toDate: third_party/kashi/packages/elements/src/parts.ts در feat/kashi-base.
 * فقط helperهای موردنیاز کنترل‌های منتقل‌شده نگهداری می‌شوند؛ سورس third_party فقط‌خواندنی است.
 * تغییرات بعدی در این فایل نیازمند تأیید جداگانه است.
 */
import { fromISODate } from "@kashi-ui/persian";

/** عدد از ویژگی؛ خالی یا نامعتبر یعنی fallback */
export function numAttr(el: Element, name: string, fallback: number): number;
export function numAttr(el: Element, name: string, fallback?: number): number | undefined;
export function numAttr(el: Element, name: string, fallback?: number) {
  const v = el.getAttribute(name);
  if (v === null || v.trim() === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** تاریخ از رشتهٔ ISO یا Date؛ منطق عیناً از helper مرجع Kashi کپی شده است. */
export function toDate(v: unknown): Date | null {
  // تاریخ بیرون از تقویم شمسی هم «ندارد» است: ۰۰۰۱-۰۱-۰۱ پیش‌فرض .NET
  if (v instanceof Date) return v.getFullYear() >= 562 && v.getFullYear() <= 3797 ? v : null;
  if (typeof v !== "string" && typeof v !== "number") return null;
  // «2026-03-21» همان روز به وقت کاربر است؛ new Date آن را نیمه‌شب UTC می‌گیرد و در آمریکا یک روز عقب می‌افتد
  return toDate((typeof v === "string" && fromISODate(v.trim())) || new Date(v));
}
