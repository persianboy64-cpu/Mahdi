/* وضعیت: پل اتصال گزارش‌های آریا به موتور نمودار مشترک؛ انتقال ساختاری بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */

/* وضعیت: پل داده‌ی گزارش به چارت‌ساز؛ فقط داده‌های جدول گزارش ماهانه را منتقل می‌کند. */
function openAryaChartBuilder(){
 const table=document.querySelector('#contractorMonthlyRows')?.closest('table');
 const header=table?.querySelector('thead tr');
 const body=[...document.querySelectorAll('#contractorMonthlyRows tr')].filter(row=>row.cells.length>1);
 const columns=[0,1,2,3,7,8,9];
 const rows=[header,...body].filter(row=>row&&row.cells.length>=10).map(row=>columns.map(index=>{
  const value=row.cells[index].textContent.trim().replace(/[\r\n\t]/g,' ');
  return index===0?value:value.replace(/[٬,\s]/g,'');
 }).join('\t'));
 try{if(rows.length>1)localStorage.setItem('arya-chart-data',rows.join('\n'));else localStorage.removeItem('arya-chart-data')}catch(error){}
 window.location.assign('/chart-builder.html');
}
