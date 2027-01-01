/* وضعیت مرحله F: آزمون مرورگری کنترل‌های آریا، ارتقای Service Worker و حضور تمام دارایی‌های یکتای manifest در کش؛ شکست فعال‌سازی با جزئیات ثبت می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
/* وضعیت Workstream C: layout تقویم و dropdown در دو عرض و دو تم آزموده و screenshotها در artifacts/kashi-layout ذخیره می‌شوند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
/* وضعیت مرحله A: آزمون DOM واقعی در 390/1280 و تم روشن/تیره؛ Action باید راست و Clear چپ باشد. */
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../src/IRP.Api/wwwroot/", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml"
};
const apiRequests = [];
const staticAssetRequests = [];
const json = (res, value) => {
  res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(value));
};
const server = createServer(async (req, res) => {
  try {
    const requestPath = (req.url || "/").split("?")[0];
    if (requestPath.startsWith("/vendor/kashi/") || requestPath.startsWith("/arya/") || requestPath === "/modules/manifest.json") {
      const entry = { path: requestPath, startedAt: Date.now(), completed: false, status: null };
      staticAssetRequests.push(entry);
      res.on("finish", () => {
        entry.completed = true;
        entry.status = res.statusCode;
        entry.elapsedMs = Date.now() - entry.startedAt;
      });
    }
    if (requestPath === "/__sw-upgrade-test__") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end("<!doctype html><html><head><meta charset=utf-8></head><body>service worker upgrade fixture</body></html>");
      return;
    }
    if (requestPath.startsWith("/api/")) apiRequests.push(requestPath);
    if (requestPath === "/health/ready") {
      json(res, { status: "ok" });
      return;
    }
    if (requestPath === "/api/auth/preview-status") {
      json(res, { enabled: false });
      return;
    }
    if (requestPath.startsWith("/api/devices")) {
      json(res, [{ id: 1, code: "E2E-DEVICE", name: "دستگاه آزمون", isActive: true, canDelete: true }]);
      return;
    }
    if (requestPath.startsWith("/api/")) {
      json(res, []);
      return;
    }
    const normalized = normalize(decodeURIComponent(requestPath)).replace(/^([.][.][/\\])+/, "");
    const file = join(root, normalized === "/" ? "index.html" : normalized);
    if (!file.startsWith(root)) throw new Error("Invalid path");
    let body = await readFile(file);
    if (requestPath === "/sw.js") {
      let source = body.toString("utf8");
      const diagnostics = [
        ["async function cacheApplicationShell() {", "async function cacheApplicationShell() { console.log('[sw-test] shell cache started');"],
        ["await cacheAssetsInBatches(cache, APP_SHELL);", "console.log('[sw-test] app shell assets:', APP_SHELL.length); await cacheAssetsInBatches(cache, APP_SHELL); console.log('[sw-test] app shell cached');"],
        ["await cacheAssetsInBatches(cache, moduleAssets);", "console.log('[sw-test] module assets:', moduleAssets.length); await cacheAssetsInBatches(cache, moduleAssets); console.log('[sw-test] module assets cached');"],
        ["const moduleAssets = Array.isArray(moduleManifest.precache) ? moduleManifest.precache : [];", "const moduleAssets = Array.isArray(moduleManifest.precache) ? moduleManifest.precache : []; console.log('[sw-test] unique module assets:', new Set(moduleAssets).size);"],
        ["for (let offset = 0; offset < assets.length; offset += batchSize) {", "for (let offset = 0; offset < assets.length; offset += batchSize) { console.log('[sw-test] cache batch start:', offset, assets.length);"],
        ["await cache.addAll(assets.slice(offset, offset + batchSize));", "await cache.addAll(assets.slice(offset, offset + batchSize)); console.log('[sw-test] cache batch done:', offset);"],
        ["self.addEventListener('install', event => {", "self.addEventListener('install', event => { console.log('[sw-test] install event');"],
        ["self.addEventListener('activate', event => {", "self.addEventListener('activate', event => { console.log('[sw-test] activate event');"],
        [".then(() => self.clients.claim()));", ".then(() => self.clients.claim()).then(() => console.log('[sw-test] clients claimed')));"]
      ];
      for (const [before, after] of diagnostics) {
        if (!source.includes(before)) throw new Error("Could not instrument service worker diagnostic point: " + before);
        source = source.replace(before, after);
      }
      body = Buffer.from(source, "utf8");
    }
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch (error) {
    const requestPath = (req.url || "/").split("?")[0];
    console.error("Application test server file/API failure:", JSON.stringify({
      path: requestPath,
      message: String(error?.message || error)
    }));
    res.writeHead(404);
    res.end();
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
const browser = await chromium.launch({ headless: true });
const screenshotsDir = fileURLToPath(new URL("../../artifacts/kashi-layout/", import.meta.url));
await mkdir(screenshotsDir, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, timezoneId: "America/Los_Angeles" });
  const errors = [];
  const failedResponses = [];
  page.on("pageerror", error => errors.push(error.stack || error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("response", response => {
    if (response.status() >= 400) {
      const failure = { status: response.status(), url: response.url() };
      failedResponses.push(failure);
      console.error("Application HTTP failure:", JSON.stringify(failure));
    }
  });
  const origin = `http://127.0.0.1:${address.port}`;
  await page.goto(origin + "/", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() =>
    !!window.AryaControls &&
    !!window.AryaTextBox &&
    ["arya-select", "arya-combobox", "arya-time-picker", "arya-checkbox", "arya-file-upload"]
      .every(tag => !!customElements.get(tag)) &&
    [...document.querySelectorAll("arya-select,arya-combobox,arya-time-picker,arya-checkbox,arya-file-upload")]
      .every(element => element._ready === true),
    { timeout: 30000 }
  );
  const result = await page.evaluate(async () => {
    const manifest = await (await fetch("/modules/manifest.json", { cache: "no-store" })).json();
    const wrappers = [...document.querySelectorAll("arya-select,arya-combobox,arya-time-picker,arya-checkbox,arya-file-upload")];
    const expected = {
      "arya-select": 28,
      "arya-combobox": 11,
      "arya-time-picker": 6,
      "arya-checkbox": 2,
      "arya-file-upload": 1
    };
    const counts = Object.fromEntries(Object.keys(expected).map(tag => [tag, document.querySelectorAll(tag).length]));
    const allKashi = wrappers.filter(element => element.localName !== "arya-time-picker").every(element =>
      element.classList.contains("arya-kashi-scope") &&
      element.firstElementChild?.localName === "kashi-" + element.localName.slice("arya-".length)
    );
    const typedInputs = [...document.querySelectorAll("[data-arya-type]")];
    const textboxFieldsWrapped = typedInputs.every(input =>
      input.parentElement?.classList.contains("arya-modern-field")
    );
    const timeFields = [...document.querySelectorAll("arya-time-picker")];
    const timeFieldsBaseTextBox = timeFields.length === 6 && timeFields.every(control =>
      control.inputElement?.parentElement?.classList.contains("arya-modern-field") &&
      !!control.inputElement.parentElement.querySelector("[data-arya-textbox-clear]") &&
      !!control.inputElement.parentElement.querySelector(".arya-time-open-btn")
    );

    const combo = document.querySelector('arya-combobox[data-arya-list="devices"]');
    const provider = window.AryaControls.listProvider;
    const providerReady = typeof provider?.load === "function";
    let providerRows = null;
    let providerError = null;
    if (providerReady) {
      try { providerRows = await provider.load("devices"); }
      catch (error) { providerError = String(error?.message || error); }
    }
    if (providerReady && combo) {
      combo._managedLoading = false;
      await combo.refreshManagedOptions();
    }
    const managedOptionsLoaded = !!combo?.options.some(option => option.value === "E2E-DEVICE");
    const comboDiagnostics = {
      key: combo?.getAttribute("data-arya-list") ?? null,
      hasControl: !!combo?._control,
      managedLoading: !!combo?._managedLoading,
      providerRows: Array.isArray(providerRows) ? providerRows.length : null,
      providerError
    };

    const weightForm = document.getElementById("weightForm");
    const time = weightForm?.querySelector('arya-time-picker[name="operationTime"]');
    if (time) time.value = "13:45";
    const timeFormValue = time ? new FormData(weightForm).get("operationTime") : null;
    weightForm?.reset();
    await new Promise(resolve => setTimeout(resolve, 0));
    const timeResetValue = time?.value ?? null;

    const checkbox = document.querySelector("arya-checkbox");
    const checkboxInput = checkbox?.firstElementChild?.querySelector("input[type=checkbox]");
    if (checkbox && checkboxInput) {
      checkbox.checked = false;
      checkboxInput.click();
    }
    const checkboxChangeWorks = checkbox?.checked === true;

    const upload = document.querySelector("arya-file-upload");
    const uploadInput = upload?.firstElementChild?.querySelector('input[type="file"]');
    let fileUploadRead = false;
    let fileUploadCleared = false;
    if (upload && uploadInput) {
      const transfer = new DataTransfer();
      transfer.items.add(new File(["sample"], "application-test.xlsx", {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      }));
      uploadInput.files = transfer.files;
      uploadInput.dispatchEvent(new Event("change", { bubbles: true }));
      fileUploadRead = upload.files[0]?.name === "application-test.xlsx";
      const ready = new Promise(resolve => upload.addEventListener("arya-ready", resolve, { once: true }));
      upload.value = "";
      await ready;
      fileUploadCleared = upload.files.length === 0;
    }

    let customDialogUsesAryaControls = false;
    if (typeof window.aryaDialog === "function") {
      const sourceControl = document.querySelector("arya-combobox");
      const pendingDialog = window.aryaDialog("confirm", "آزمون کنترل مبدأ", { sourceElement: sourceControl });
      const dialog = document.getElementById("aryaCustomDialog");
      customDialogUsesAryaControls = !!dialog?.open && !window.AryaControlsCore &&
        dialog.style.getPropertyValue("--arya-control-bg") !== "" &&
        dialog.style.backgroundColor !== "";
      dialog?.close();
      await pendingDialog;
    }

    let chartSettingsUseAryaControls = false;
    if (window.AryaChartEngine?.init) {
      const chartHost = document.createElement("div");
      document.body.append(chartHost);
      window.AryaChartEngine.init(chartHost, { type: "bar", title: "آزمون کنترل‌های نمودار" }, {
        labels: ["الف"],
        series: [[1]]
      });
      chartHost.querySelector(".arya-chart-settings-trigger")?.click();
      const chartDialog = document.getElementById("aryaChartSettingsDialog");
      const chartSelects = chartDialog?.querySelectorAll("arya-select[data-chart-setting]") || [];
      chartSettingsUseAryaControls = !!chartDialog?.open && chartSelects.length === 2 &&
        !chartDialog.querySelector(".arya-modern-combo") && !window.AryaControlsCore;
      chartDialog?.close();
      window.AryaChartEngine.destroy(chartHost);
    }

    const dateDisplays = [...document.querySelectorAll(".date-display")];
    const dateHiddenFields = [...document.querySelectorAll("[data-date-value]")];
    const dateComponents = [...document.querySelectorAll("arya-calendar-picker")];
    const appCoreSource = await (await fetch("/js/arya-app-core.js", { cache: "no-store" })).text();
    const datePickerSource = await (await fetch("/arya/arya-calendar-picker.js", { cache: "no-store" })).text();
    if (dateComponents.length !== 20 ||
        !dateComponents.every(control => typeof control.open === "function" &&
          typeof control.render === "function" && typeof control.commit === "function" &&
          typeof control.refresh === "function" && control.input?.classList.contains("date-display") &&
          control.input?.parentElement?.classList.contains("arya-modern-field")) ||
        /window\.AryaDateAdapter\s*=|datePickerPopup|renderDatePicker|openDatePicker|closeDatePicker/.test(appCoreSource) ||
        !datePickerSource.includes("window.AryaDateAdapter=") ||
        !datePickerSource.includes("class AryaCalendarPicker") ||
        !datePickerSource.includes('createElement("kashi-calendar")') ||
        /\.style\.|innerHTML/.test(datePickerSource) ||
        !datePickerSource.includes('previousMonth.dataset.dateNav = "-1"') ||
        !datePickerSource.includes('nextMonth.dataset.dateNav = "1"') ||
        !datePickerSource.includes("render()") || !datePickerSource.includes("open()")) {
      throw new Error("Date picker behavior must be owned by the independent Arya calendar component.");
    }
    const dateAdapter = window.AryaDateAdapter;
    const dateCalendarChecks = Object.entries(dateAdapter?.calendars ?? {}).map(([type, calendar]) => {
      const sampleIso = "2026-03-21";
      const parts = dateAdapter.parts(sampleIso, calendar);
      const formatted = dateAdapter.format(sampleIso, calendar);
      return {
        type,
        calendar,
        formatted,
        parsedIso: dateAdapter.parse(formatted, calendar),
        roundTripIso: dateAdapter.toISO(parts.year, parts.month, parts.day, calendar),
        monthLength: dateAdapter.monthLength(parts.year, parts.month, calendar),
        nextMonthIso: dateAdapter.addMonths(sampleIso, 1, calendar),
        nextMonthParts: dateAdapter.parts(dateAdapter.addMonths(sampleIso, 1, calendar), calendar)
      };
    });
    const dateShortYearChecks = dateAdapter ? {
      jalali: dateAdapter.parse("01/01/05", "persian"),
      gregorian: dateAdapter.parse("03/21/26", "gregory"),
      hijri: dateAdapter.parse("10/02/47", "islamic-umalqura"),
      invalidDateRejected: dateAdapter.parse("02/30/2026", "gregory") === null &&
        dateAdapter.parts("2026-02-30", "gregory") === null
    } : null;
    const dateQuickEntryChecks = dateAdapter ? (() => {
      const today = dateAdapter.parts(dateAdapter.today(), "persian");
      return {
        singleDay: dateAdapter.parse("1", "persian") === dateAdapter.toISO(today.year, today.month, 1, "persian"),
        monthDay: dateAdapter.parse("2/1", "persian") === dateAdapter.toISO(today.year, 2, 1, "persian"),
        monthDayShortYear: dateAdapter.parse("1/1/05", "persian") === dateAdapter.toISO(1405, 1, 1, "persian"),
        gregorianMonthDayShortYear: dateAdapter.parse("03/21/26", "gregory") === "2026-03-21"
      };
    })() : null;
    const jalaliLeapChecks = dateAdapter ? {
      leapMonthLength: dateAdapter.monthLength(1403, 12, "persian"),
      commonMonthLength: dateAdapter.monthLength(1404, 12, "persian"),
      leapDateIso: dateAdapter.toISO(1403, 12, 30, "persian"),
      leapDateParts: dateAdapter.parts("2025-03-20", "persian"),
      monthEndStepIso: dateAdapter.addMonths("2025-03-20", 1, "persian")
    } : null;
    const gregorianLeapChecks = dateAdapter ? {
      leapMonthLength: dateAdapter.monthLength(2024, 2, "gregory"),
      commonMonthLength: dateAdapter.monthLength(2025, 2, "gregory"),
      leapDateIso: dateAdapter.toISO(2024, 2, 29, "gregory"),
      invalidLeapDateRejected: dateAdapter.toISO(2025, 2, 29, "gregory") === null,
      monthEndStepIso: dateAdapter.addMonths("2024-01-31", 1, "gregory")
    } : null;
    const hijriReferenceChecks = dateAdapter ? {
      ramadanStartParts: dateAdapter.parts("2024-03-11", "islamic-umalqura"),
      ramadanStartIso: dateAdapter.toISO(1445, 9, 1, "islamic-umalqura"),
      ramadanLength: dateAdapter.monthLength(1445, 9, "islamic-umalqura"),
      shawwalLength: dateAdapter.monthLength(1445, 10, "islamic-umalqura"),
      invalidDayRejected: dateAdapter.toISO(1445, 10, 30, "islamic-umalqura") === null,
      monthEndStepIso: dateAdapter.addMonths("2024-04-09", 1, "islamic-umalqura")
    } : null;
    const timezoneRoundTripChecks = dateAdapter ? ["2026-03-08", "2026-11-01"].map(iso => ({
      iso,
      calendars: Object.entries(dateAdapter.calendars).map(([type, calendar]) => {
        const parts = dateAdapter.parts(iso, calendar);
        return { type, roundTripIso: parts ? dateAdapter.toISO(parts.year, parts.month, parts.day, calendar) : null };
      })
    })) : [];
    const localToday = dateAdapter?.today();
    const localTodayParts = (() => {
      const now = new Date();
      return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" +
        String(now.getDate()).padStart(2, "0");
    })();
    let datePickerConnected = false;
    let datePickerMonthNavigationWorks = false;
    let datePickerSelectionGridsWork = false;
    let datePickerKeyboardWorks = false;
    let datePickerEscapeWorks = false;
    let datePickerEscapeState = null;
    let datePickerRangeWorks = false;
    let datePickerSelectionSynced = false;
    let datePickerChangeValue = null;
    let datePickerChangeDateIso = null;
    let datePickerInputEvent = false;
    let dateFormValue = null;
    let datePickerUsesAryaGrid = false;
    let calendarModeChecks = [];
    let pickerLifecycleShared = false;
    let pickerSwitchWorks = false;
    let timePickerEscapeWorks = false;
    let timePickerOutsideWorks = false;
    document.getElementById("shell")?.classList.remove("hidden");
    document.getElementById("loginScreen")?.classList.add("hidden");
    document.querySelectorAll(".page").forEach(page => page.classList.remove("active"));
    const weightPage = document.getElementById("page-weight");
    weightPage?.classList.add("active");
    if (weightPage) {
      weightPage.style.display = "block";
      weightPage.style.visibility = "visible";
    }
    const dateInput = dateDisplays.find(input => input.dataset.dateKey &&
      document.querySelector('[data-date-value="' + input.dataset.dateKey + '"]'));
    if (dateInput && dateAdapter) {
      const hidden = document.querySelector('[data-date-value="' + dateInput.dataset.dateKey + '"]');
      dateInput.addEventListener("input", () => { datePickerInputEvent = true; });
      dateInput.closest("arya-calendar-picker").addEventListener("arya-change", event => {
        datePickerChangeValue = event.detail?.value ?? null;
        datePickerChangeDateIso = event.detail?.date instanceof Date
          ? event.detail.date.toISOString().slice(0, 10)
          : null;
      });
      const originalDisplay = dateInput.value;
      const originalHidden = hidden.value;
      const originalMin = dateInput.getAttribute("min");
      const originalMax = dateInput.getAttribute("max");
      const sampleIso = "2026-03-21";
      hidden.value = sampleIso;
      dateInput.value = dateAdapter.format(sampleIso);
      dateInput.click();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const popup = document.getElementById("datePickerPopup");
      const selectedDaySelector = '[data-date-iso="' + sampleIso + '"]';
      datePickerUsesAryaGrid = !!popup?.querySelector(".date-picker-grid");
      datePickerConnected = !!popup && !popup.classList.contains("hidden") &&
        dateInput.getAttribute("aria-expanded") === "true" &&
        datePickerUsesAryaGrid && !!popup.querySelector(selectedDaySelector);

      const currentParts = dateAdapter.parts(sampleIso);
      const monthButton = popup?.querySelector(".date-picker-month");
      monthButton?.click();
      const monthGrid = popup?.querySelector('.date-picker-selection-grid[data-mode="month"]');
      const monthGridCount = monthGrid?.querySelectorAll("[data-date-month]").length || 0;
      monthGrid?.querySelector('[data-date-month="' + currentParts.month + '"]')?.click();
      const yearButton = popup?.querySelector(".date-picker-year");
      yearButton?.click();
      const yearGrid = popup?.querySelector('.date-picker-selection-grid[data-mode="year"]');
      const yearGridCount = yearGrid?.querySelectorAll("[data-date-year]").length || 0;
      yearGrid?.querySelector('[data-date-year="' + currentParts.year + '"]')?.click();
      datePickerSelectionGridsWork = monthGridCount === 12 && yearGridCount === 31 &&
        !!popup?.querySelector(".date-picker-grid");

      const expectedMonth = currentParts.month === 12 ? 1 : currentParts.month + 1;
      const expectedYear = currentParts.month === 12 ? currentParts.year + 1 : currentParts.year;
      popup?.querySelector('[data-date-nav="1"]')?.click();
      const nextMonth = Number(popup?.querySelector(".date-picker-month")?.dataset.value);
      const nextYear = Number(popup?.querySelector(".date-picker-year")?.dataset.value);
      datePickerMonthNavigationWorks = nextMonth === expectedMonth && nextYear === expectedYear;
      popup?.querySelector('[data-date-nav="-1"]')?.click();

      const nextDay = new Date(sampleIso + "T00:00:00Z");
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      const nextDayIso = nextDay.toISOString().slice(0, 10);
      const selectedDay = popup?.querySelector(selectedDaySelector);
      selectedDay?.focus();
      selectedDay?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      datePickerKeyboardWorks = document.activeElement?.dataset.dateIso === nextDayIso;
      document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      datePickerEscapeState = {
        popupHidden: popup?.classList.contains("hidden") === true,
        expanded: dateInput.getAttribute("aria-expanded"),
        focusRestored: document.activeElement === dateInput,
        activeElementId: document.activeElement?.id || null,
        inputVisible: dateInput.getClientRects().length > 0,
        inputConnected: dateInput.isConnected,
        inputDisabled: dateInput.disabled
      };
      datePickerEscapeWorks = datePickerEscapeState.popupHidden &&
        datePickerEscapeState.expanded === "false" &&
        datePickerEscapeState.focusRestored;

      dateInput.min = sampleIso;
      dateInput.max = sampleIso;
      dateInput.click();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const nextDayIsoForRange = new Date(Date.parse(sampleIso + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
      datePickerRangeWorks = !!popup?.querySelector('[data-date-iso="' + nextDayIsoForRange + '"]:disabled') &&
        !!popup?.querySelector('[data-date-iso="' + sampleIso + '"]:not(:disabled)');
      if (originalMin === null) dateInput.removeAttribute("min"); else dateInput.setAttribute("min", originalMin);
      if (originalMax === null) dateInput.removeAttribute("max"); else dateInput.setAttribute("max", originalMax);
      dateInput.click();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      popup?.querySelector(selectedDaySelector)?.click();
      datePickerSelectionSynced = hidden.value === sampleIso &&
        dateInput.value === dateAdapter.format(sampleIso) &&
        dateInput.getAttribute("aria-expanded") === "false";
      const fieldName = hidden.name;
      dateFormValue = fieldName ? new FormData(dateInput.closest("form")).get(fieldName) : null;
      hidden.value = originalHidden;
      dateInput.value = originalDisplay;
      dateInput.setCustomValidity("");

      const originalCalendarSettings = window.AryaCalendarSettings;
      const control = dateInput.closest("arya-calendar-picker");
      for (const mode of ["gregorian", "hijri"]) {
        window.AryaCalendarSettings = () => mode;
        dateInput.value = dateAdapter.format(sampleIso, mode === "gregorian" ? "gregory" : "islamic-umalqura");
        hidden.value = sampleIso;
        control.refresh();
        control.open();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const modePopup = document.getElementById("datePickerPopup");
        const grid = modePopup?.querySelector(".date-picker-grid");
        const selectedModeDay = modePopup?.querySelector('[data-date-iso="' + sampleIso + '"]');
        const nextModeDayIso = new Date(Date.parse(sampleIso + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
        selectedModeDay?.focus();
        selectedModeDay?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
        const keyboardWorks = document.activeElement?.dataset.dateIso === nextModeDayIso;
        document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        const escapeWorks = modePopup?.classList.contains("hidden") === true &&
          dateInput.getAttribute("aria-expanded") === "false" && document.activeElement === dateInput;

        dateInput.min = sampleIso;
        dateInput.max = sampleIso;
        control.open();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const rangePopup = document.getElementById("datePickerPopup");
        const rangeWorks = !!rangePopup?.querySelector('[data-date-iso="' + sampleIso + '"]:not(:disabled)') &&
          !!rangePopup?.querySelector('[data-date-iso="' + nextModeDayIso + '"]:disabled');
        calendarModeChecks.push({
          mode,
          customGrid: !!grid,
          usesKashiCalendar: !!modePopup?.querySelector("kashi-calendar"),
          dayCount: grid?.querySelectorAll(".date-picker-day:not(.empty)").length || 0,
          keyboardWorks,
          escapeWorks,
          rangeWorks
        });
        control.close(false);
        if (originalMin === null) dateInput.removeAttribute("min"); else dateInput.setAttribute("min", originalMin);
        if (originalMax === null) dateInput.removeAttribute("max"); else dateInput.setAttribute("max", originalMax);
      }
      window.AryaCalendarSettings = originalCalendarSettings;
      dateInput.value = originalDisplay;
      hidden.value = originalHidden;
      control.refresh();

      const timeControl = document.querySelector("arya-time-picker");
      const timeInput = timeControl?.inputElement;
      pickerLifecycleShared = typeof control._textboxApi?.openPicker === "function" &&
        typeof timeControl?._textboxApi?.openPicker === "function";
      if (timeControl && timeInput && pickerLifecycleShared) {
        control.open();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await timeControl.open();
        const timePopup = timeInput.parentElement?.querySelector(".arya-time-picker-popup");
        pickerSwitchWorks = !!timePopup && document.getElementById("datePickerPopup")?.classList.contains("hidden") === true &&
          dateInput.getAttribute("aria-expanded") === "false" &&
          timeInput.getAttribute("aria-expanded") === "true";
        timePopup?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        timePickerEscapeWorks = !timeControl._popup &&
          timeInput.getAttribute("aria-expanded") === "false" &&
          document.activeElement === timeInput;
        await timeControl.open();
        document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
        timePickerOutsideWorks = !timeControl._popup &&
          timeInput.getAttribute("aria-expanded") === "false";
      }
    }

    return {
      manifestAryaEnabled: manifest.modules?.aryaControls?.enabled === true,
      manifestLegacyDisabled: manifest.modules?.modernControls === undefined,
      counts,
      expectedCounts: expected,
      allKashi,
      textboxTypeCount: typedInputs.length,
      textboxFieldsWrapped,
      timeFieldsBaseTextBox,
      legacyGlobalsAbsent: !window.ModernControls && !window.AryaModernControls && !window.AryaControlsCore,
      customDialogUsesAryaControls,
      chartSettingsUseAryaControls,
      providerReady,
      managedOptionsLoaded,
      comboDiagnostics,
      timeFormValue,
      timeResetValue,
      checkboxChangeWorks,
      fileUploadRead,
      fileUploadCleared,
      dateDisplayCount: dateDisplays.length,
      dateHiddenFieldCount: dateHiddenFields.length,
      calendarPickerElementCount: document.querySelectorAll("arya-calendar-picker").length,
      dateFieldsEnhanced: dateDisplays.every(input =>
        input.parentElement?.classList.contains("arya-modern-field") &&
        input.parentElement?.parentElement?.localName === "arya-calendar-picker" &&
        input.getAttribute("aria-haspopup") === "dialog" &&
        input.getAttribute("aria-controls") === "datePickerPopup" &&
        !!input.parentElement?.querySelector(".date-open-btn") &&
        !!input.parentElement?.querySelector("[data-arya-textbox-clear]")
      ),
      dateCalendarChecks,
      dateShortYearChecks,
      dateQuickEntryChecks,
      jalaliLeapChecks,
      gregorianLeapChecks,
      hijriReferenceChecks,
      timezoneRoundTripChecks,
      localTodayMatchesBrowser: localToday === localTodayParts,
      datePickerConnected,
      datePickerUsesAryaGrid,
      datePickerSelectionGridsWork,
      calendarModeChecks,
      datePickerMonthNavigationWorks,
      datePickerKeyboardWorks,
      datePickerEscapeWorks,
      datePickerEscapeState,
      pickerLifecycleShared,
      pickerSwitchWorks,
      timePickerEscapeWorks,
      timePickerOutsideWorks,
      datePickerRangeWorks,
      datePickerSelectionSynced,
      datePickerChangeValue,
      datePickerChangeDateIso,
      datePickerInputEvent,
      dateFormValue
    };
  });

  const requiredValidationChecks = await page.evaluate(() => {
    const textBox = window.AryaTextBox?.textbox;
    if (!textBox) return { available: false };
    const makeRequiredField = type => {
      const form = document.createElement("form");
      const input = document.createElement("input");
      input.type = "text";
      input.required = true;
      form.append(input);
      document.body.append(form);
      const api = textBox.init(input, { type, requiredAfterInteraction: true });
      if (!api) throw new Error("Base TextBox did not initialize a required " + type + " field.");
      return { form, input, api };
    };
    const untouched = makeRequiredField("date");
    const initialValid = untouched.api.validate() &&
      untouched.input.getAttribute("aria-invalid") !== "true" &&
      !untouched.input.parentElement.classList.contains("arya-invalid");
    untouched.input.focus();
    untouched.input.blur();
    const blurShowsError = untouched.input.getAttribute("aria-invalid") === "true" &&
      untouched.input.parentElement.classList.contains("arya-invalid");
    untouched.api.destroy();
    untouched.form.remove();
    const submitted = makeRequiredField("time");
    submitted.input.reportValidity();
    const submitShowsError = submitted.input.getAttribute("aria-invalid") === "true" &&
      submitted.input.parentElement.classList.contains("arya-invalid");
    submitted.api.destroy();
    submitted.form.remove();
    return { available: true, initialValid, blurShowsError, submitShowsError };
  });
  if (!requiredValidationChecks.available || !requiredValidationChecks.initialValid ||
      !requiredValidationChecks.blurShowsError || !requiredValidationChecks.submitShowsError) {
    throw new Error("Required picker validation timing failed: " + JSON.stringify(requiredValidationChecks));
  }
  result.requiredValidationChecks = requiredValidationChecks;
  const dateLayoutChecks = [];
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"]) {
      const check = await page.evaluate(async selectedTheme => {
        await document.fonts.load("16px Kashi");
        const kashiFontLoaded = document.fonts.check("16px Kashi");
        const kashiFontApplied = getComputedStyle(document.body).fontFamily.includes("Kashi");
        document.documentElement.dataset.theme = selectedTheme;
        const control = document.querySelector("arya-calendar-picker");
        const originalDateValue = control?.value ?? "";
        if (control) control.value = "2026-03-21";
        const timeControl = document.querySelector("arya-time-picker");
        const originalTimeValue = timeControl?.value ?? "";
        if (timeControl) timeControl.value = "13:45";
        control?.open();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const popup = document.getElementById("datePickerPopup");
        const rect = popup?.getBoundingClientRect();
        const style = popup ? getComputedStyle(popup) : null;
        const popupHasScope = popup?.classList.contains("arya-kashi-scope") === true;
        const kashiStylesheetLoaded = [...document.styleSheets].some(sheet => (sheet.href || "").includes("/vendor/kashi/kashi.nofont.css"));
        const kashiCalendar = popup?.querySelector("kashi-calendar");
        const calendarRoot = kashiCalendar?.querySelector(".k-calendar");
        const monthSelect = popup?.querySelector(".date-picker-month");
        const yearSelect = popup?.querySelector(".date-picker-year");
        const selectedDay = popup?.querySelector('.date-picker-day[aria-selected="true"]');
        const peerDay = popup?.querySelector('.date-picker-day[aria-selected="false"]');
        const monthRect = monthSelect?.getBoundingClientRect();
        const yearRect = yearSelect?.getBoundingClientRect();
        const selectedDayRect = selectedDay?.getBoundingClientRect();
        const peerDayRect = peerDay?.getBoundingClientRect();
        const calendarHeaderFits = !!monthSelect && !!yearSelect &&
          monthRect.width >= 80 && yearRect.width >= 58 &&
          monthSelect.scrollWidth <= monthSelect.clientWidth + 1 &&
          yearSelect.scrollWidth <= yearSelect.clientWidth + 1;
        const selectedDayNotSqueezed = !!selectedDayRect && !!peerDayRect &&
          selectedDayRect.width >= 24 && selectedDayRect.height >= 24 &&
          Math.abs(selectedDayRect.width - peerDayRect.width) <= 1 &&
          Math.abs(selectedDayRect.height - peerDayRect.height) <= 1;
        const measureField = field => {
          const input = field?.querySelector("input");
          const action = field?.querySelector(".date-open-btn,.arya-time-open-btn");
          const clear = field?.querySelector("[data-arya-textbox-clear]");
          if (!field || !input || !action || !clear) return { found: false };
          const hostRect = field.getBoundingClientRect();
          const inputRect = input.getBoundingClientRect();
          const actionRect = action.getBoundingClientRect();
          const clearRect = clear.getBoundingClientRect();
          return {
            found: true,
            height: hostRect.height,
            actionSize: [action.offsetWidth, action.offsetHeight],
            clearSize: [clear.offsetWidth, clear.offsetHeight],
            actionLeftOfInput: actionRect.right <= inputRect.left + 1,
            actionRightOfInput: actionRect.left >= inputRect.right - 1,
            clearLeftOfInput: clearRect.right <= inputRect.left + 1,
            noOverlap: !(actionRect.left < inputRect.right - 1 && actionRect.right > inputRect.left + 1) &&
              !(clearRect.left < inputRect.right - 1 && clearRect.right > inputRect.left + 1) &&
              !(actionRect.left < clearRect.right - 1 && actionRect.right > clearRect.left + 1)
          };
        };
        const fieldLayout = {
          date: measureField(control?.input?.parentElement),
          time: measureField(timeControl?.inputElement?.parentElement)
        };
        const value = {
          width: innerWidth,
          theme: selectedTheme,
          visible: !!popup && !popup.classList.contains("hidden"),
          internalControlsSafe: !!popup && popupHasScope && (popup.querySelector("kashi-calendar")
            ? popup.querySelector("kashi-calendar").hasAttribute("data-arya-internal") &&
              popup.querySelector("kashi-calendar").classList.contains("arya-kashi-scope")
            : [...popup.querySelectorAll("button,select")].every(item => item.hasAttribute("data-arya-internal"))),
          insideViewport: !!rect && rect.left >= 0 && rect.top >= 0 &&
            rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1,
          background: style?.backgroundColor || null,
          border: style?.borderColor || null,
          fieldLayout,
          calendarHeaderFits,
          selectedDayNotSqueezed,
          calendarHeaderWidths: [monthRect?.width ?? 0, yearRect?.width ?? 0],
          selectedDaySize: [selectedDayRect?.width ?? 0, selectedDayRect?.height ?? 0],
          peerDaySize: [peerDayRect?.width ?? 0, peerDayRect?.height ?? 0],
          popupHasScope,
          kashiStylesheetLoaded,
          popupDaySize: style?.getPropertyValue("--k-calendar-day-size").trim() || "",
          computedCalendarDaySize: calendarRoot ? getComputedStyle(calendarRoot).getPropertyValue("--_day").trim() : "",
          selectedDayComputedWidth: selectedDay ? getComputedStyle(selectedDay).width : "",
          kashiFontLoaded,
          kashiFontApplied
        };
        control?.close(false);
        if (control) control.value = originalDateValue;
        if (timeControl) timeControl.value = originalTimeValue;

        const dropdown = [...document.querySelectorAll("arya-select")].find(item => {
          const control = item._control;
          const trigger = control?.querySelector("button.k-select__control");
          const rect = trigger?.getBoundingClientRect();
          return !!trigger && rect.width > 0 && rect.height > 0 && !trigger.disabled &&
            !control.hasAttribute("disabled") && !control.hasAttribute("readonly") &&
            !!control.querySelector(".k-select__list") &&
            Array.from(control.options ?? []).some(option => !option.disabled);
        })
        let dropdownLayout = { found: false, visible: false, insideViewport: false, widthAdequate: false, noHorizontalOverflow: false };
        if (dropdown) {
          await dropdown.open();
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const list = dropdown._control.querySelector(".k-select__list");
          const trigger = dropdown._control.querySelector(".k-select__control");
          const listRect = list?.getBoundingClientRect();
          const triggerRect = trigger?.getBoundingClientRect();
          dropdownLayout = {
            found: !!list && !!trigger,
            visible: !!list && !list.hidden && trigger?.getAttribute("aria-expanded") === "true" && !!listRect && listRect.width > 0 && listRect.height > 0,
            insideViewport: !!listRect && listRect.left >= 0 && listRect.top >= 0 && listRect.right <= innerWidth + 1 && listRect.bottom <= innerHeight + 1,
            widthAdequate: !!listRect && !!triggerRect && listRect.width >= Math.min(triggerRect.width, 160),
            noHorizontalOverflow: !!list && list.scrollWidth <= list.clientWidth + 1,
            listSize: [listRect?.width ?? 0, listRect?.height ?? 0],
            expanded: trigger?.getAttribute("aria-expanded"),
            optionCount: dropdown._control.options?.length ?? 0
          };
          dropdown.close();
        }
        value.dropdownLayout = dropdownLayout;
        return value;
      }, theme);
      dateLayoutChecks.push(check);

      await page.evaluate(async () => {
        const control = document.querySelector("arya-calendar-picker");
        if (control) { control.value = "2026-03-21"; control.open(); }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await page.screenshot({ path: join(screenshotsDir, "calendar-" + width + "-" + theme + ".png"), fullPage: true });
      await page.evaluate(() => document.querySelector("arya-calendar-picker")?.close(false));

      await page.evaluate(async () => {
        const dropdown = [...document.querySelectorAll("arya-select")].find(item => {
          const control = item._control;
          const trigger = control?.querySelector("button.k-select__control");
          const rect = trigger?.getBoundingClientRect();
          return !!trigger && rect.width > 0 && rect.height > 0 && !trigger.disabled &&
            !control.hasAttribute("disabled") && !control.hasAttribute("readonly") &&
            !!control.querySelector(".k-select__list") &&
            (control.options ?? []).some(option => !option.disabled);
        })
        if (dropdown) await dropdown.open();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await page.screenshot({ path: join(screenshotsDir, "dropdown-" + width + "-" + theme + ".png"), fullPage: true });
      await page.evaluate(() => [...document.querySelectorAll("arya-select")].forEach(item => item.close?.()));
    }
  }
  const lightBackground = dateLayoutChecks.find(item => item.width === 390 && item.theme === "light")?.background;
  const darkBackground = dateLayoutChecks.find(item => item.width === 390 && item.theme === "dark")?.background;
  if (dateLayoutChecks.length !== 4 ||
      dateLayoutChecks.some(item =>
        !item.visible || !item.internalControlsSafe || !item.insideViewport ||
        !item.background || !item.calendarHeaderFits || !item.selectedDayNotSqueezed ||
        !item.dropdownLayout?.found || !item.dropdownLayout.visible || !item.dropdownLayout.insideViewport ||
        !item.dropdownLayout.widthAdequate || !item.dropdownLayout.noHorizontalOverflow ||
        !item.kashiFontLoaded || !item.kashiFontApplied ||
        item.background === "rgba(0, 0, 0, 0)" ||
        [item.fieldLayout?.date, item.fieldLayout?.time].some(field =>
          !field?.found || Math.abs(field.height - 40) > 1 ||
          field.actionSize[0] !== 30 || field.actionSize[1] !== 30 ||
          field.clearSize[0] !== 30 || field.clearSize[1] !== 30 ||
          !field.actionRightOfInput || !field.clearLeftOfInput || !field.noOverlap
        )
      ) ||
      lightBackground === darkBackground) {
    throw new Error("Date picker responsive/theme checks failed: " + JSON.stringify(dateLayoutChecks));
  }
  result.dateLayoutChecks = dateLayoutChecks;
  result.apiRequests = apiRequests;
  result.browserErrors = errors;
  result.failedResponses = failedResponses;
  for (const [tag, count] of Object.entries(result.expectedCounts)) {
    if (result.counts[tag] !== count) throw new Error(`Unexpected ${tag} count: ${result.counts[tag]} (expected ${count}).`);
  }
  if (!result.manifestAryaEnabled || !result.manifestLegacyDisabled || !result.allKashi ||
      result.textboxTypeCount !== 76 || !result.textboxFieldsWrapped || !result.timeFieldsBaseTextBox || !result.legacyGlobalsAbsent ||
      !result.providerReady || !result.managedOptionsLoaded || !result.customDialogUsesAryaControls || !result.chartSettingsUseAryaControls || result.timeFormValue !== "13:45" ||
      result.timeResetValue !== "" || !result.checkboxChangeWorks || !result.fileUploadRead ||
      !result.fileUploadCleared || result.dateDisplayCount !== 20 ||
      result.dateHiddenFieldCount !== 20 || result.calendarPickerElementCount !== 20 || !result.dateFieldsEnhanced ||
      result.dateCalendarChecks.length !== 3 ||
      result.dateShortYearChecks?.jalali !== "2026-03-21" ||
      result.dateShortYearChecks?.gregorian !== "2026-03-21" ||
      result.dateShortYearChecks?.hijri !== "2026-03-21" ||
      !result.dateShortYearChecks?.invalidDateRejected ||
      !Object.values(result.dateQuickEntryChecks || {}).every(Boolean) ||
      result.jalaliLeapChecks?.leapMonthLength !== 30 ||
      result.jalaliLeapChecks?.commonMonthLength !== 29 ||
      result.jalaliLeapChecks?.leapDateIso !== "2025-03-20" ||
      result.jalaliLeapChecks?.leapDateParts?.year !== 1403 ||
      result.jalaliLeapChecks?.leapDateParts?.month !== 12 ||
      result.jalaliLeapChecks?.leapDateParts?.day !== 30 ||
      result.jalaliLeapChecks?.monthEndStepIso !== "2025-04-19" ||
      result.gregorianLeapChecks?.leapMonthLength !== 29 ||
      result.gregorianLeapChecks?.commonMonthLength !== 28 ||
      result.gregorianLeapChecks?.leapDateIso !== "2024-02-29" ||
      !result.gregorianLeapChecks?.invalidLeapDateRejected ||
      result.gregorianLeapChecks?.monthEndStepIso !== "2024-02-29" ||
      result.hijriReferenceChecks?.ramadanStartParts?.year !== 1445 ||
      result.hijriReferenceChecks?.ramadanStartParts?.month !== 9 ||
      result.hijriReferenceChecks?.ramadanStartParts?.day !== 1 ||
      result.hijriReferenceChecks?.ramadanStartIso !== "2024-03-11" ||
      result.hijriReferenceChecks?.ramadanLength !== 30 ||
      result.hijriReferenceChecks?.shawwalLength !== 29 ||
      !result.hijriReferenceChecks?.invalidDayRejected ||
      result.hijriReferenceChecks?.monthEndStepIso !== "2024-05-08" ||
      result.timezoneRoundTripChecks.length !== 2 ||
      result.timezoneRoundTripChecks.some(item => item.calendars.length !== 3 ||
        item.calendars.some(calendar => calendar.roundTripIso !== item.iso)) ||
      !result.localTodayMatchesBrowser ||
      result.dateCalendarChecks.some(check =>
        check.parsedIso !== "2026-03-21" ||
        check.roundTripIso !== "2026-03-21" ||
        check.monthLength < 29 || check.monthLength > 31 ||
        !check.nextMonthParts ||
        check.nextMonthParts.month !== (check.type === "jalali" ? 2 : check.type === "gregorian" ? 4 : 11)
      ) || !result.datePickerConnected || !result.datePickerUsesAryaGrid ||
      result.calendarModeChecks?.length !== 2 ||
      result.calendarModeChecks.some(item => !item.customGrid || item.usesKashiCalendar || item.dayCount < 28 ||
        !item.keyboardWorks || !item.escapeWorks || !item.rangeWorks) ||
      !result.datePickerMonthNavigationWorks || !result.datePickerSelectionGridsWork || !result.datePickerKeyboardWorks || !result.datePickerEscapeWorks ||
      !result.pickerLifecycleShared || !result.pickerSwitchWorks || !result.timePickerEscapeWorks || !result.timePickerOutsideWorks ||
      !result.datePickerRangeWorks || !result.datePickerSelectionSynced ||
      result.datePickerChangeValue !== "2026-03-21" ||
      result.datePickerChangeDateIso !== "2026-03-21" ||
      !result.datePickerInputEvent || result.dateFormValue !== "2026-03-21") {
    throw new Error("Application Kashi integration failed: " + JSON.stringify(result));
  }
  const testPageApiStart = apiRequests.length;
  await page.goto(`http://127.0.0.1:${address.port}/controls-test.html`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() =>
    (document.getElementById("testStatus")?.textContent || "").includes("موتور کنترل‌ها آماده است"),
    { timeout: 30000 }
  );
  const controlsTestPage = await page.evaluate(() => {
    const expectedTypes = ["text", "password", "integer", "decimal", "tel", "nationalcode", "search"];
    const inputs = [...document.querySelectorAll("[data-arya-type]")];
    const tags = ["arya-calendar-picker", "arya-time-picker", "arya-select", "arya-combobox", "arya-checkbox", "arya-file-upload"];
    const combo = document.getElementById("testCombo");
    return {
      allTextboxTypesPresent: expectedTypes.every(type => inputs.some(input => input.dataset.aryaType === type)),
      textboxFieldsWrapped: inputs.every(input => input.parentElement?.classList.contains("arya-modern-field")),
      controlsPresent: tags.every(tag => !!document.querySelector(tag) && !!customElements.get(tag)),
      allCalendarModesPresent: ["persian", "gregorian", "hijri"].every(value =>
        !!document.querySelector(`#calendarMode option[value="${value}"]`)
      ),
      comboProviderReady: typeof window.AryaControls?.listProvider?.load === "function",
      comboRows: combo?._managedRows?.length ?? 0,
      timeValue: document.getElementById("testTime")?.value ?? null,
      checkboxChecked: document.getElementById("testCheckbox")?.checked ?? false,
      uploadFiles: document.getElementById("testUpload")?.files?.length ?? -1
    };
  });
  controlsTestPage.apiRequests = apiRequests.slice(testPageApiStart);
  result.controlsTestPage = controlsTestPage;
  if (!controlsTestPage.allTextboxTypesPresent || !controlsTestPage.textboxFieldsWrapped ||
      !controlsTestPage.controlsPresent || !controlsTestPage.allCalendarModesPresent ||
      !controlsTestPage.comboProviderReady || controlsTestPage.comboRows !== 3 ||
      controlsTestPage.timeValue !== "13:45:20" || !controlsTestPage.checkboxChecked ||
      controlsTestPage.uploadFiles !== 0 || controlsTestPage.apiRequests.length !== 0) {
    throw new Error("Standalone controls test page failed: " + JSON.stringify(controlsTestPage));
  }
  const serviceWorkerContext = await browser.newContext();
  const serviceWorkerPage = await serviceWorkerContext.newPage();
  const serviceWorkerConsole = [];
  const serviceWorkerRequestFailures = [];
  serviceWorkerContext.on("serviceworker", worker => {
    worker.on("console", message => serviceWorkerConsole.push(message.text()));
    worker.on("close", () => serviceWorkerConsole.push("[sw-test] worker closed"));
  });
  serviceWorkerPage.on("requestfailed", request => serviceWorkerRequestFailures.push({
    url: request.url(),
    error: request.failure()?.errorText ?? "unknown"
  }));
  let serviceWorkerUpgrade;
  try {
    await serviceWorkerPage.goto(origin + "/__sw-upgrade-test__", { waitUntil: "domcontentloaded" });
    await serviceWorkerPage.evaluate(async () => {
      const cache = await caches.open("arya-shell-old-upgrade-fixture");
      await cache.put("/__arya-old-cache-marker", new Response("stale"));
    });
    try {
      await serviceWorkerPage.evaluate(async () => {
        await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
        const activation = await Promise.race([
          navigator.serviceWorker.ready.then(() => ({ ready: true })),
          new Promise(resolve => setTimeout(() => resolve({ ready: false }), 120000))
        ]);
        if (!activation.ready) {
          const registration = await navigator.serviceWorker.getRegistration("/");
          throw new Error("Service worker activation timed out: " + JSON.stringify({
            installing: registration?.installing?.state ?? null,
            waiting: registration?.waiting?.state ?? null,
            active: registration?.active?.state ?? null,
            caches: await caches.keys()
          }));
        }
      });
    } catch (error) {
      throw new Error(String(error?.stack || error) +
        "\nService worker console: " + JSON.stringify(serviceWorkerConsole) +
        "\nService worker request failures: " + JSON.stringify(serviceWorkerRequestFailures) +
        "\nServer static asset requests: " + JSON.stringify(staticAssetRequests.slice(-120)));
    }
    await serviceWorkerPage.reload({ waitUntil: "domcontentloaded" });
    await serviceWorkerPage.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 10000 });
    const expectedModuleAssets = JSON.parse(await readFile(join(root, "modules", "manifest.json"), "utf8")).precache || [];
    serviceWorkerUpgrade = await serviceWorkerPage.evaluate(async assets => {
      const cacheNames = await caches.keys();
      const currentShellCacheName = cacheNames.find(key =>
        key.startsWith("arya-shell-") && key !== "arya-shell-old-upgrade-fixture"
      );
      const cache = currentShellCacheName ? await caches.open(currentShellCacheName) : null;
      const missingModuleAssets = [];
      for (const asset of assets) {
        const key = new URL(asset, location.origin).toString();
        if (!cache || !(await cache.match(key))) missingModuleAssets.push(asset);
      }
      return {
        controlled: !!navigator.serviceWorker.controller,
        oldCacheRetained: cacheNames.includes("arya-shell-old-upgrade-fixture"),
        currentShellCache: !!currentShellCacheName,
        moduleAssetCount: assets.length,
        uniqueModuleAssetCount: new Set(assets).size,
        missingModuleAssets
      };
    }, expectedModuleAssets);
  } finally {
    await serviceWorkerContext.close();
  }
  result.serviceWorkerUpgrade = serviceWorkerUpgrade;
  if (!serviceWorkerUpgrade.controlled || serviceWorkerUpgrade.oldCacheRetained || !serviceWorkerUpgrade.currentShellCache ||
      serviceWorkerUpgrade.moduleAssetCount !== serviceWorkerUpgrade.uniqueModuleAssetCount ||
      serviceWorkerUpgrade.missingModuleAssets.length !== 0)
    throw new Error("Service worker old-cache/offline-asset upgrade failed: " + JSON.stringify(serviceWorkerUpgrade));
  if (errors.length) throw new Error("Application browser errors: " + errors.join(" | "));
  console.log("Application Kashi integration passed:", JSON.stringify(result));
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
