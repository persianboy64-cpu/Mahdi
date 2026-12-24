/* وضعیت: بارگذار مرکزی ماژول‌های مشترک آریا؛ نسخه کنترل‌ها فقط در modules/manifest.json تعریف می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){
  "use strict";
  var request=new XMLHttpRequest();
  request.open("GET","/modules/manifest.json",false);
  request.send(null);
  if(request.status<200||request.status>=300)throw new Error("بارگذاری فهرست ماژول‌های آریا ناموفق بود.");
  var manifest=JSON.parse(request.responseText);
  var controls=manifest&&manifest.modules&&manifest.modules.modernControls;
  function validAsset(value){return typeof value==="string"&&value.charAt(0)==="/"&&!/[<>"']/.test(value);}
  if(!controls||!validAsset(controls.stylesheet)||!validAsset(controls.script))throw new Error("تعریف ماژول کنترل‌های آریا معتبر نیست.");
  document.write('<link rel="stylesheet" href="'+controls.stylesheet+'">');
  document.write('<script src="'+controls.script+'" defer><'+'/script>');
})();