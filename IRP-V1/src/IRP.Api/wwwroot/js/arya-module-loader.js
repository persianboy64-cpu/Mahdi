/* وضعیت: بارگذار کتابخانهٔ مستقل کنترل‌های arya-* و بارگذار موقت کنترل‌های قدیمی؛ هیچ وابستگی متقابلی میان آن‌ها وجود ندارد. */
(function(){ "use strict";
  var request = new XMLHttpRequest();
  request.open("GET", "/modules/manifest.json?v=1.0.48", false);
  request.send(null);
  if (request.status < 200 || request.status >= 300) throw new Error("بارگذاری فهرست ماژول‌های آریا ناموفق بود.");
  var manifest = JSON.parse(request.responseText);
  var modules = manifest && manifest.modules || {};
  var legacy = modules.modernControls;
  var custom = modules.aryaControls;
  function valid(path) { return typeof path === "string" && path.charAt(0) === "/" && !/[<>"']/.test(path); }
  if (!legacy || ![legacy.textStylesheet,legacy.stylesheet,legacy.themeStylesheet,legacy.script,legacy.compatScript,legacy.textScript].every(valid)) throw new Error("تعریف کنترل‌های قدیمی آریا معتبر نیست.");
  if (custom && custom.enabled && ![custom.script,custom.stylesheet,custom.themeStylesheet].every(valid)) throw new Error("تعریف کتابخانهٔ مستقل کنترل‌های آریا معتبر نیست.");
  document.write('<link rel="stylesheet" href="'+legacy.textStylesheet+'">');
  document.write('<link rel="stylesheet" href="'+legacy.stylesheet+'">');
  document.write('<link rel="stylesheet" href="'+legacy.themeStylesheet+'">');
  document.write('<script src="'+legacy.script+'" defer><'+'/script>');
  document.write('<script src="'+legacy.compatScript+'" defer><'+'/script>');
  document.write('<script src="'+legacy.textScript+'" defer><'+'/script>');
  if (custom && custom.enabled) {
    document.write('<link rel="stylesheet" href="'+custom.stylesheet+'">');
    document.write('<link rel="stylesheet" href="'+custom.themeStylesheet+'">');
    document.write('<script type="module" src="'+custom.script+'"><'+'/script>');
  }
})();