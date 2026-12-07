/* =========================================================================
   DARTS — Digital Asset Register System
   script.js
   -------------------------------------------------------------------------
   Front-end controller for index.html.

   It takes the values from the registration form and POSTs them to the
   PHP endpoint (checkin.php) which writes the visit + asset into MySQL.

   Field mapping (HTML  ->  checkin.php)
   ---------------------------------------------------------------
   #idNumber          ->  id_num
   #firstName         ->  name
   #surname           ->  surname
   #email             ->  email
   #phone             ->  phone              (required by the API!)
   device[asset_category]   -> asset_category   (extra, kept for records)
   device[asset_name]       -> asset_name       (extra, kept for records)
   device[asset_identifier] -> asset_identifier (required)
   device[asset_descriptor] -> asset_descriptor (required)
   #personNumber      ->  person_number     (extra)
   #department        ->  department        (extra)
   generated passId   ->  pass_id           (extra)
   ========================================================================= */

"use strict";

/* =========================================================================
   1. API CONFIGURATION  <-- the only place you normally need to touch
   ========================================================================= */
const API = {
  /* If checkin.php sits in the SAME folder as index.html, leave base "".
     If it lives in  /api/checkin.php  set base: "api/".
     For a full URL use e.g. base: "http://localhost/DARTS/api/". */
  base: "http://10.196.0.128:8000/public/api/",

  /* POST — creates the Asset_Control row (EntryTime, ExitTime = NULL) */
  checkin: "checkin.php",

  /* Optional: only used by the "Record OUT" / "Sign out" buttons.
     Create checkout.php later (set ExitTime = NOW()) — if it does not
     exist the app still works and simply keeps the state on the device. */
  checkout: "checkout.php"
};

/* Local mirror of every pass (needed for the QR pass + records screens) */
const STORAGE_KEY = "darts_visit_records_v1";

/* =========================================================================
   2. SMALL HELPERS
   ========================================================================= */
const $  = (id) => document.getElementById(id);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const getRecords  = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
};
const saveRecords = (records) => localStorage.setItem(STORAGE_KEY, JSON.stringify(records));

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

/* A scanned QR payload is JSON: {"type":"DARTS_PASS","passId":"PASS-1234"}.
   Accepts raw text or JSON and always returns a plain pass ID string. */
function normalizePassId(raw) {
  let id = String(raw ?? "").trim();
  try {
    const parsed = JSON.parse(id);
    if (parsed && parsed.passId) id = String(parsed.passId);
  } catch { /* plain text — ignore */ }
  return id;
}

function apiUrl(key) {
  return API.base + API[key];
}

let toastTimer = null;
function toast(message) {
  const box = $("toast");
  if (!box) return;
  box.textContent = message;
  box.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.style.display = "none"; }, 4000);
}

function showBanner(message, type = "success") {
  const banner = $("statusBanner");
  if (!banner) return;
  if (!message) { banner.textContent = ""; banner.className = "banner"; return; }
  banner.textContent = message;
  banner.className = "banner " + type;   /* .banner.success / .banner.error */
}

/* =========================================================================
   3. THE API CALL — this is what actually stores data in the database
   ========================================================================= */
function extractMessage(payload, rawText, status) {
  if (payload && typeof payload === "object") {
    const candidates = [
      payload.message,
      payload.error,
      payload.data && payload.data.message,
      payload.data && payload.data.error
    ].filter((v) => typeof v === "string" && v.trim() !== "");
    if (candidates.length) return candidates[0];
  }
  const text = String(rawText || "").trim();
  if (text && text.length < 300 && !text.startsWith("<")) return text;
  return status >= 400 ? "Request failed (HTTP " + status + ")." : "Request completed.";
}

/**
 * Sends ONE device to checkin.php (or checkout.php).
 * @returns {Promise<{ok:boolean, message:string, assetId:number|null,
 *                    offline?:boolean, missing?:boolean}>}
 */
async function postMovement(record, device, direction) {
  const key = direction === "OUT" ? "checkout" : "checkin";

  if (!API[key]) {
    return {
      ok: false, offline: true,
      message: "No " + key + " endpoint configured — saved on this device only."
    };
  }

  /* checkin.php reads $_POST, so FormData (multipart) is the safest body. */
  const body = new FormData();
  body.append("id_num",           record.id_num);
  body.append("name",             record.name);
  body.append("surname",          record.surname);
  body.append("email",            record.email);
  body.append("phone",            record.phone);
  body.append("person_number",    record.personNumber || "");
  body.append("department",       record.department || "");
  body.append("pass_id",          record.passId);
  body.append("full_name",        record.fullName);
  body.append("direction",        direction);
  body.append("asset_category",   device.asset_category || "");
  body.append("asset_name",       device.asset_name || "");
  body.append("asset_identifier", device.asset_identifier);
  body.append("asset_descriptor", device.asset_descriptor);
  body.append("serial_number",    device.serial_number || "");

  let response;
  try {
    response = await fetch(apiUrl(key), {
      method: "POST",
      headers: { "Accept": "application/json" },
      body
    });
  } catch (error) {
    console.error("DARTS network error:", error);
    return {
      ok: false, offline: true,
      message: "Could not reach the server. Check Apache/PHP is running and the API path is correct."
    };
  }

  /* Read once as text, then try to parse as JSON (json_ok / json_fail). */
  const rawText = await response.text();
  let payload = null;
  try { payload = rawText ? JSON.parse(rawText) : null; } catch { payload = null; }

  /* Endpoint simply not deployed yet (e.g. checkout.php) */
  if (response.status === 404 || response.status === 405) {
    return {
      ok: false, missing: true,
      message: "The server has no '" + API[key] + "' endpoint yet — saved on this device only."
    };
  }

  const message = extractMessage(payload, rawText, response.status);

  if (!response.ok) {
    return { ok: false, message };   /* e.g. 409 "Asset is already checked in."
                                        422 "Missing required fields: ..."  */
  }

  const assetId =
    (payload && payload.data && payload.data.asset_id) ??
    (payload && payload.asset_id) ?? null;

  return { ok: true, message, assetId };
}

/* =========================================================================
   4. NAVIGATION / SHELL
   ========================================================================= */
const PAGE_TITLES = {
  userRegister: "Register my devices",
  myPass:       "My QR pass",
  adminScan:    "Scan user QR pass",
  adminRecords: "Visit records"
};

function showPage(pageId) {
  $$(".page").forEach((page) => page.classList.toggle("active", page.id === pageId));
  $$(".nav-link").forEach((btn) => btn.classList.toggle("active", btn.dataset.page === pageId));

  const title = $("pageTitle");
  if (title) title.textContent = PAGE_TITLES[pageId] || "Digital Asset Register";

  const sidebar = $("sidebar");
  if (sidebar) sidebar.classList.remove("open");

  if (pageId === "adminRecords") renderRecords();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* =========================================================================
   5. DEVICE REPEATER (add / remove device blocks)
   ========================================================================= */
const deviceEntries = () => $$(".device-entry");

function updateDeviceHeadings() {
  const entries = deviceEntries();
  entries.forEach((entry, index) => {
    const heading = entry.querySelector(".device-heading b");
    if (heading) heading.textContent = "Device " + (index + 1);

    const remove = entry.querySelector(".remove-device");
    if (remove) remove.disabled = entries.length === 1;
  });
}

function addDeviceEntry() {
  const template = deviceEntries()[0];
  if (!template) return;

  const copy = template.cloneNode(true);
  copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  copy.querySelectorAll("label[for]").forEach((label) => label.removeAttribute("for"));
  copy.querySelectorAll("input").forEach((input) => { input.value = ""; });
  copy.querySelectorAll("select").forEach((select) => { select.selectedIndex = 0; });

  $("deviceList").appendChild(copy);
  updateDeviceHeadings();

  const firstField = copy.querySelector("select, input");
  if (firstField) firstField.focus();
}

function collectDevices() {
  return deviceEntries().map((entry) => {
    const value = (name) => {
      const field = entry.querySelector('[name="' + name + '"]');
      return field ? field.value.trim() : "";
    };
    const identifier = value("asset_identifier");

    return {
      asset_category:   value("asset_category"),
      asset_name:       value("asset_name"),
      asset_identifier: identifier,
      asset_descriptor: value("asset_descriptor"),
      serial_number:    value("serial_number") || identifier,
      direction:        "IN"
    };
  });
}

/* =========================================================================
   6. REGISTRATION SUBMIT  ->  checkin.php
   ========================================================================= */
async function handleRegistration(event) {
  event.preventDefault();
  const form = event.currentTarget;
  showBanner("");

  /* Trim everything before validating */
  form.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"]')
      .forEach((el) => { el.value = el.value.trim(); });

  if (!form.reportValidity()) {
    showBanner("Please complete all required fields marked with * correctly.", "error");
    return;
  }

  /* --- client-side checks that mirror the API validation --------------- */
  const idNum = ($("idNumber")?.value || "").trim();
  if (!/^\d{13}$/.test(idNum)) {
    showBanner("The ID number must be exactly 13 digits (South African ID).", "error");
    $("idNumber")?.focus();
    return;
  }

  const phone = ($("phone")?.value || "").trim();
  if (!phone) {                       /* checkin.php requires 'phone' */
    showBanner("A contact number is required before the server will accept the registration.", "error");
    $("phone")?.focus();
    return;
  }

  const devices = collectDevices();
  const incomplete = devices.findIndex(
    (d) => !d.asset_category || !d.asset_name || !d.asset_identifier || !d.asset_descriptor
  );
  if (incomplete !== -1) {
    showBanner("Device " + (incomplete + 1) + " is missing required information.", "error");
    return;
  }

  const name    = ($("firstName")?.value || "").trim();
  const surname = ($("surname")?.value || "").trim();

  const record = {
    passId:       "PASS-" + Date.now().toString().slice(-8),
    fullName:     (name + " " + surname).trim(),
    id_num:       idNum,
    name:         name,
    surname:      surname,
    email:        ($("email")?.value || "").trim(),
    personNumber: ($("personNumber")?.value || "").trim(),
    department:   ($("department")?.value || "").trim(),
    phone:        phone,
    devices:      devices,
    registered:   new Date().toLocaleString()
  };

  /* --- send every device to the API ------------------------------------ */
  const submitBtn    = form.querySelector('button[type="submit"]');
  const originalText = submitBtn ? submitBtn.textContent : "";
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Saving to database…"; }

  const results = [];
  for (const device of devices) {
    /* sequential on purpose: keeps the DB log order predictable */
    results.push(await postMovement(record, device, "IN"));
  }

  if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = originalText; }

  const savedDevices = devices.filter((_, i) => results[i].ok);
  const failedCount  = devices.length - savedDevices.length;

  /* Keep the server asset ids for later check-out calls */
  savedDevices.forEach((device) => {
    const index = devices.indexOf(device);
    if (results[index].assetId) device.asset_id = results[index].assetId;
  });

  /* --- nothing stored at all: stay on the form so the user can retry ---- */
  if (savedDevices.length === 0) {
    const reason = results.find((r) => !r.ok);
    showBanner(reason ? reason.message : "The server rejected the registration.", "error");
    toast("Registration was not saved. Please try again.");
    return;
  }

  /* --- at least one device stored: create the pass ---------------------- */
  record.devices = savedDevices;

  const records = getRecords();
  records.push(record);
  saveRecords(records);

  renderPass(record);

  form.reset();
  $$(".device-entry").slice(1).forEach((entry) => entry.remove());
  updateDeviceHeadings();

  showPage("myPass");

  if (failedCount === 0) {
    showBanner(
      "All " + devices.length + " device(s) were saved to the database. Your QR pass is ready.",
      "success"
    );
    toast("Saved to database. QR pass generated.");
  } else {
    const firstFailure = results.find((r) => !r.ok);
    showBanner(
      savedDevices.length + " device(s) saved, " + failedCount + " failed: " +
      (firstFailure ? firstFailure.message : ""),
      "error"
    );
    toast("Some devices were not saved — see the message above.");
  }
}

/* =========================================================================
   7. MY QR PASS
   ========================================================================= */
function renderPass(record) {
  if (!record) return;

  const status = $("passStatus");
  if (status) status.textContent = "Registered for " + record.fullName;

  const passIdDisplay = $("passIdDisplay");
  if (passIdDisplay) passIdDisplay.textContent = "PASS ID: " + record.passId;

  const qrBox = $("userQr");
  if (qrBox) {
    qrBox.innerHTML = "";
    const payload = JSON.stringify({ type: "DARTS_PASS", passId: record.passId });

    if (typeof QRCode !== "undefined") {
      new QRCode(qrBox, {
        text: payload,
        width: 190,
        height: 190,
        correctLevel: QRCode.CorrectLevel.M
      });
    } else {
      qrBox.innerHTML =
        '<p>QR library could not load. Check your internet connection.</p>';
    }
  }

  const summary = $("myDeviceSummary");
  if (summary) {
    summary.className = "device-summary";
    summary.innerHTML = record.devices.length
      ? record.devices.map((device, index) => `
          <div class="summary-item">
            <b>Device ${index + 1}: ${escapeHtml(device.asset_name)}</b><br>
            Type: ${escapeHtml(device.asset_category)}<br>
            Serial / tag: ${escapeHtml(device.serial_number)}<br>
            Identifier: ${escapeHtml(device.asset_identifier)}<br>
            Description: ${escapeHtml(device.asset_descriptor)}
          </div>`).join("")
      : '<div class="empty-state">No devices on this pass.</div>';
  }

  const printBtn = $("printPass");
  if (printBtn) printBtn.disabled = false;
}

/* =========================================================================
   8. ADMIN: LOAD A PASS FROM QR / MANUAL ENTRY
   ========================================================================= */
function findRecord(passId) {
  const needle = normalizePassId(passId).toLowerCase();
  if (!needle) return null;
  return getRecords().find((r) => String(r.passId).toLowerCase() === needle) || null;
}

function loadPass(raw) {
  const container = $("adminPassDetails");
  if (!container) return null;

  const passId = normalizePassId(raw);
  if (!passId) {
    container.innerHTML = '<div class="empty-state">Scan a QR code or enter a pass ID.</div>';
    return null;
  }

  const record = findRecord(passId);
  if (!record) {
    container.innerHTML =
      '<div class="empty-state">No pass found for “' + escapeHtml(passId) +
      '”. Check the pass ID or ask the user to register first.</div>';
    return null;
  }

  const manual = $("manualPassId");
  if (manual) manual.value = record.passId;

  container.innerHTML =
    '<div class="summary-item">' +
      '<b>' + escapeHtml(record.fullName) + '</b><br>' +
      'ID Number: ' + escapeHtml(record.id_num) + '<br>' +
      'Email: ' + escapeHtml(record.email) + '<br>' +
      'Employee / visitor no.: ' + escapeHtml(record.personNumber || "Not provided") + '<br>' +
      'Department: ' + escapeHtml(record.department || "Not provided") + '<br>' +
      'Contact: ' + escapeHtml(record.phone || "Not provided") + '<br>' +
      '<b>' + escapeHtml(record.passId) + '</b>' +
    '</div>' +
    record.devices.map((device, index) => {
      const inside = device.direction === "IN";
      return '<div class="admin-device">' +
        '<b>Device ' + (index + 1) + ': ' + escapeHtml(device.asset_name) + '</b><br>' +
        'Type: ' + escapeHtml(device.asset_category) + '<br>' +
        'Serial / tag: ' + escapeHtml(device.serial_number) + '<br>' +
        'Identifier: ' + escapeHtml(device.asset_identifier) + '<br>' +
        'Description: ' + escapeHtml(device.asset_descriptor) + '<br>' +
        'Current status: ' +
          '<span class="status ' + (inside ? "in" : "out") + '">' +
            (inside ? "INSIDE" : "OUTSIDE") +
          '</span>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
          '<button class="button button-primary" data-pass-id="' + escapeHtml(record.passId) +
            '" data-index="' + index + '" data-dir="IN">Record IN</button>' +
          '<button class="button button-outline" data-pass-id="' + escapeHtml(record.passId) +
            '" data-index="' + index + '" data-dir="OUT">Record OUT</button>' +
        '</div>' +
      '</div>';
    }).join("");

  return record;
}

/* =========================================================================
   9. ADMIN: RECORD A MOVEMENT (calls checkin.php / checkout.php)
   ========================================================================= */
async function recordMovement(passId, index, direction, options = {}) {
  const records = getRecords();
  const record  = records.find((r) => r.passId === passId);
  if (!record) {
    if (!options.silent) toast("Pass not found.");
    return { ok: false, message: "Pass not found." };
  }

  const device = record.devices[index];
  if (!device) {
    if (!options.silent) toast("Device not found on this pass.");
    return { ok: false, message: "Device not found." };
  }

  if (device.direction === direction) {
    if (!options.silent) {
      toast("Device " + (index + 1) + " is already marked " +
            (direction === "IN" ? "inside" : "outside") + ".");
    }
    return { ok: true, unchanged: true };
  }

  const result = await postMovement(record, device, direction);

  /* Update the local mirror when the server accepted it — or when there is
     simply no server endpoint, so the guard can keep working offline. */
  if (result.ok || result.offline || result.missing) {
    device.direction    = direction;
    device.lastMovement = new Date().toLocaleString();
    if (result.assetId) device.asset_id = result.assetId;
    saveRecords(records);
  }

  loadPass(record.passId);
  renderRecords();

  if (!options.silent) {
    if (result.ok) {
      toast("Saved to database — device " + (index + 1) + " marked " + direction + ".");
    } else if (result.offline || result.missing) {
      toast("Device " + (index + 1) + " updated on this device only — " + result.message);
    } else {
      toast(result.message);
    }
  }

  return result;
}

/* Bulk sign-in / sign-out for the "manual pass ID" buttons */
async function signAll(direction) {
  const input = $("manualPassId");
  const record = loadPass(input ? input.value : "");
  if (!record) { toast("Enter or scan a valid pass ID first."); return; }

  const pending = record.devices
    .map((_, index) => index)
    .filter((index) => record.devices[index].direction !== direction);

  if (pending.length === 0) {
    toast("All devices are already " + (direction === "IN" ? "checked in" : "checked out") + ".");
    return;
  }

  let saved = 0;
  let failed = 0;

  for (const index of pending) {
    const result = await recordMovement(record.passId, index, direction, { silent: true });
    if (result.ok) saved++; else failed++;
  }

  loadPass(record.passId);
  renderRecords();

  if (failed === 0) {
    toast(saved + " device(s) saved to the database (" + direction + ").");
  } else {
    toast(saved + " saved, " + failed + " failed. Check the device list for details.");
  }
}

/* =========================================================================
   10. ADMIN: VISIT RECORDS TABLE
   ========================================================================= */
function renderRecords() {
  const table = $("recordsTable");
  if (!table) return;

  const query = (($("recordSearch")?.value) || "").trim().toLowerCase();

  const records = getRecords().filter((record) => {
    if (!query) return true;
    const haystack = [
      record.passId, record.fullName, record.id_num, record.email,
      ...record.devices.map((d) =>
        d.asset_name + " " + d.asset_category + " " + d.asset_identifier + " " + d.asset_descriptor)
    ].join(" ").toLowerCase();
    return haystack.includes(query);
  });

  if (records.length === 0) {
    table.innerHTML =
      '<tr><td colspan="6" class="empty">No matching visit records yet.</td></tr>';
    return;
  }

  table.innerHTML = records.map((record) => {
    const inside  = record.devices.filter((d) => d.direction === "IN").length;
    const outside = record.devices.length - inside;

    return '<tr>' +
      '<td>' + escapeHtml(record.passId) + '</td>' +
      '<td>' + escapeHtml(record.fullName) +
        '<br><small class="muted">' + escapeHtml(record.id_num) + '</small></td>' +
      '<td>' + record.devices.length + '</td>' +
      '<td><span class="status in">' + inside + '</span></td>' +
      '<td><span class="status out">' + outside + '</span></td>' +
      '<td>' + escapeHtml(record.registered) + '</td>' +
    '</tr>';
  }).join("");
}

/* =========================================================================
   11. ADMIN: CAMERA SCANNER
   ========================================================================= */
let adminScanner = null;

async function stopAdminScanner(silent = false) {
  if (!adminScanner) {
    if (!silent) toast("The camera is not running.");
    return;
  }
  try {
    await adminScanner.stop();
    await adminScanner.clear();
  } catch { /* already stopped */ }
  adminScanner = null;
  if (!silent) toast("Camera stopped.");
}

async function startAdminScanner() {
  if (typeof Html5Qrcode === "undefined") {
    toast("QR scanner library could not load. Check your internet connection.");
    return;
  }

  if (adminScanner) {
    try { await adminScanner.stop(); } catch { /* ignore */ }
    adminScanner = null;
  }

  adminScanner = new Html5Qrcode("reader");

  try {
    await adminScanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      async (decodedText) => {
        const record = loadPass(decodedText);
        toast(record ? "QR pass scanned: " + record.passId : "QR scanned, but no matching pass was found.");
        await stopAdminScanner(true);
      },
      () => { /* per-frame decode errors — ignore */ }
    );
  } catch (error) {
    console.error("DARTS camera error:", error);
    adminScanner = null;
    toast("Could not start the camera. Allow camera access and use HTTPS or localhost.");
  }
}

/* =========================================================================
   12. INITIALISATION
   ========================================================================= */
function init() {
  /* --- navigation ------------------------------------------------------ */
  $$(".nav-link").forEach((btn) =>
    btn.addEventListener("click", () => showPage(btn.dataset.page)));

  $("menuBtn")?.addEventListener("click", () =>
    $("sidebar")?.classList.toggle("open"));

  /* --- device repeater -------------------------------------------------- */
  $("addDevice")?.addEventListener("click", addDeviceEntry);

  $("deviceList")?.addEventListener("click", (event) => {
    const btn = event.target.closest(".remove-device");
    if (!btn || btn.disabled) return;
    btn.closest(".device-entry")?.remove();
    updateDeviceHeadings();
  });

  /* --- fields the API insists on --------------------------------------- */
  const phone = $("phone");
  if (phone) phone.required = true;
  $$('.device-entry [name="asset_identifier"]').forEach((el) => { el.required = true; });

  /* --- registration form ------------------------------------------------ */
  $("visitForm")?.addEventListener("submit", handleRegistration);

  /* --- pass ------------------------------------------------------------- */
  $("printPass")?.addEventListener("click", () => window.print());

  /* --- admin: manual pass entry ---------------------------------------- */
  const manualInput = $("manualPassId");
  manualInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); loadPass(manualInput.value); }
  });
  manualInput?.addEventListener("change", () => loadPass(manualInput.value));

  $("signInBtn")?.addEventListener("click", () => signAll("IN"));
  $("signOutBtn")?.addEventListener("click", () => signAll("OUT"));

  /* --- admin: per-device IN/OUT buttons (event delegation) -------------- */
  $("adminPassDetails")?.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-dir]");
    if (!btn) return;
    recordMovement(btn.dataset.passId, Number(btn.dataset.index), btn.dataset.dir);
  });

  /* --- admin: camera ---------------------------------------------------- */
  $("startScan")?.addEventListener("click", startAdminScanner);
  $("stopScan")?.addEventListener("click", () => stopAdminScanner(false));

  /* --- records search --------------------------------------------------- */
  $("recordSearch")?.addEventListener("input", renderRecords);

  /* --- restore state on reload ------------------------------------------ */
  updateDeviceHeadings();

  const records = getRecords();
  if (records.length > 0) renderPass(records[records.length - 1]);
  renderRecords();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}