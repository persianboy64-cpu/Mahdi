/*
 * Arya KashiInput dependency copy — numAttr از Kashi ۲.۴۴.۰
 * منبع: third_party/kashi/packages/elements/src/parts.ts
 * SHA: 847aa90cbe27abd1cd93f13b67a0deebb49d5b57
 * فقط تابع موردنیاز TextBox کپی شده؛ منطق تابع بدون تغییر است.
 */
/** عدد از ویژگی؛ خالی یا نامعتبر یعنی fallback */
export function numAttr(el: Element, name: string, fallback: number): number;
export function numAttr(el: Element, name: string, fallback?: number): number | undefined;
export function numAttr(el: Element, name: string, fallback?: number) {
  const v = el.getAttribute(name);
  if (v === null || v.trim() === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

