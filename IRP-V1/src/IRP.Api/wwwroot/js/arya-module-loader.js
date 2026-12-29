/* وضعیت: بارگذار مستقل کتابخانهٔ arya-*؛ Modern Controls فقط در صورت وجود و مستقل از کتابخانهٔ جدید بارگذاری می‌شود. */
(function(){ "use strict";
  var request = new XMLHttpRequest();
  request.open("GET", "/modules/manifest.json?v=1.0.48", false);
  request.send(null);
  if (request.status < 200 || request.status >= 300) throw new Error("بارگذاری فهرست ماژول‌های آریا ناموفق بود.");
  var manifest = JSON.parse(request.responseText);
  var modules = manifest && manifest.modules || {};
  var legacy = modules.modernControls;
  var custom = modules.aryaControls;
  var textBox = modules.aryaTextBox;
  function valid(path) { return typeof path === "string" && path.charAt(0) === "/" && !/[<>"']/.test(path); }
  if (legacy) {
    if (![legacy.textStylesheet,legacy.stylesheet,legacy.themeStylesheet,legacy.script,legacy.compatScript,legacy.textScript].every(valid)) throw new Error("تعریف کنترل‌های قدیمی آریا معتبر نیست.");
    document.write('<link rel="stylesheet" href="'+legacy.textStylesheet+'">');
    document.write('<link rel="stylesheet" href="'+legacy.stylesheet+'">');
    document.write('<link rel="stylesheet" href="'+legacy.themeStylesheet+'">');
    document.write('<script src="'+legacy.script+'" defer><'+'/script>');
    document.write('<script src="'+legacy.compatScript+'" defer><'+'/script>');
    document.write('<script src="'+legacy.textScript+'" defer><'+'/script>');
  }
  if (textBox && textBox.enabled !== false) {
    if (![textBox.script, textBox.stylesheet].every(valid)) throw new Error("تعریف TextBox مستقل آریا معتبر نیست.");
    document.write('<link rel="stylesheet" href="'+textBox.stylesheet+'">');
    document.write('<script src="'+textBox.script+'" defer><'+'/script>');
  }
  if (custom && custom.enabled) {
    if (![custom.script,custom.stylesheet,custom.themeStylesheet].every(valid)) throw new Error("تعریف کتابخانهٔ مستقل کنترل‌های آریا معتبر نیست.");
    document.write('<link rel="stylesheet" href="'+custom.stylesheet+'">');
    document.write('<link rel="stylesheet" href="'+custom.themeStylesheet+'">');
    document.write('<script type="module" src="'+custom.script+'"><'+'/script>');
  }
})();