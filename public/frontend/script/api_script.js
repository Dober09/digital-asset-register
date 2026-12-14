/* =====================================================================
   DARS — api_script.js
   Wires index.html (User + Admin/Security portal) to the PHP API.
   ===================================================================== */
const API_BASE = window.ENV?.API_BASE

const state = {
  user: null,
  latestRegistration: null,
  scanner: null,
  scanning: false,
  records: [],
};

const pageTitles = {
  userRegister: "Register my devices",
  myPass: "My QR pass",
  adminScan: "Scan user QR pass",
  adminRecords: "Visit records",
  adminUsers: "User Management"
};

/* ------------------------------ helpers ------------------------------ */
const qs  = (sel, root = document) => root.querySelector(sel);
const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}
function shorten(s, n) {
  s = String(s || "");
  return s.length > n ? s.slice(0, n) + "…" : s;
}
function unwrap(payload) {
  if (!payload) return {};
  if (payload.data && typeof payload.data === "object") return payload.data;
  return payload;
}
function apiMessage(payload, fallback) {
  if (!payload) return fallback;
  return payload.message || payload.error || unwrap(payload).message || fallback;
}

let redirected = false;
function handleUnauthorized() {
  if (redirected) return;
  redirected = true;
  localStorage.removeItem("loggedInUser");
  if (!/login\.html$/i.test(window.location.pathname)) {
    setTimeout(() => (window.location.href = "login.html"), 100);
  }
}

async function apiGet(endpoint, params) {
  const url = new URL(`${API_BASE}/${endpoint}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v != null) url.searchParams.set(k, v);
    });
  }
  const res = await fetch(url, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  let payload = null;
  try { payload = await res.json(); } catch {}
  if (res.status === 401) handleUnauthorized();
  return { ok: res.ok, status: res.status, payload };
}

async function apiPost(endpoint, data) {
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(data ?? {}),
  });
  let payload = null;
  try { payload = await res.json(); } catch {}
  if (res.status === 401) handleUnauthorized();
  return { ok: res.ok, status: res.status, payload };
}

function toast(text) {
  const el = qs("#toast");
  if (!el) return;
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 3200);
}

function showBanner(text, type = "info") {
  const el = qs("#statusBanner");
  if (!el) return;
  el.textContent = text;
  el.className = `banner ${type}`;
  el.style.display = "block";
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => (el.style.display = "none"), 6000);
}

function setFormBusy(form, busy) {
  const btn = form.querySelector('button[type="submit"]');
  if (!btn) return;
  btn.disabled = busy;
  if (busy) {
    btn.dataset.label = btn.textContent;
    btn.textContent = "Please wait…";
  } else if (btn.dataset.label) {
    btn.textContent = btn.dataset.label;
  }
}

/* ---------------------------- page routing ---------------------------- */
function switchPage(pageId) {
  qsa(".page").forEach(p => p.classList.toggle("active", p.id === pageId));
  qsa(".nav-link").forEach(b =>
    b.classList.toggle("active", b.dataset.page === pageId)
  );
  const t = qs("#pageTitle");
  if (t) t.textContent = pageTitles[pageId] || pageId;

  if (pageId === "myPass" && isUserRole()) loadMyPass();
  if (pageId === "adminRecords" && isStaffRole()) loadRecords();

  qs("#sidebar")?.classList.remove("open");
}

const isUserRole  = () => ["worker", "visitor"].includes(state.user?.role);
const isStaffRole = () => ["security", "admin"].includes(state.user?.role);

/* --------------------------- user / role UI --------------------------- */
function getUserFromStorage() {
  try { return JSON.parse(localStorage.getItem("loggedInUser") || "null"); }
  catch { return null; }
}

function renderUserChip(user) {
  const chip = qs(".user-chip");
  if (!chip) return;

  const fullName =
    [user.name, user.surname].filter(Boolean).join(" ") || user.email || "User";
  const initials = (user.name || user.email || "?").charAt(0).toUpperCase();
  const roleLabel = (user.role || "user").toUpperCase();

  chip.innerHTML = `
    <span class="avatar">${escapeHtml(initials)}</span>
    <span>
      <b>${escapeHtml(fullName)}</b>
      <small>${escapeHtml(roleLabel)}</small>
    </span>
    <button id="logoutBtn" class="button button-outline"
            style="margin-left:10px;padding:6px 10px;font-size:12px">Logout</button>
  `;
  qs("#logoutBtn")?.addEventListener("click", logout);
}

async function logout() {
  try { await apiPost("logout.php", {}); } catch {}
  localStorage.removeItem("loggedInUser");
  window.location.href = "login.html";
}

function applyRoleUI() {
  const user = state.user;
  const userVisible  = isUserRole();
  const staffVisible = isStaffRole();

  qsa(".role-label").forEach(label => {
    const t = (label.textContent || "").toUpperCase();
    if (t.includes("USER"))  label.style.display = userVisible  ? "" : "none";
    if (t.includes("ADMIN")) label.style.display = staffVisible ? "" : "none";
  });

  qsa(".nav-link").forEach(btn => {
    const p = btn.dataset.page;
    if (p === "userRegister" || p === "myPass")
      btn.style.display = userVisible ? "" : "none";
    if (p === "adminScan" || p === "adminRecords")
      btn.style.display = staffVisible ? "" : "none";
  });

  const landing = userVisible ? "userRegister" : "adminScan";
  switchPage(landing);

  if (userVisible) loadMyPass();
}

/* ------------------------- asset registration ------------------------ */
let deviceCounter = 0;

function renumberDevices() {
  const entries = qsa("#deviceList .device-entry");
  entries.forEach((entry, i) => {
    const b = entry.querySelector(".device-heading b");
    if (b) b.textContent = `Device ${i + 1}`;
    const rm = entry.querySelector(".remove-device");
    if (rm) rm.disabled = entries.length <= 1;
  });
}

function addDeviceEntry() {
  const list = qs("#deviceList");
  const first = list?.querySelector(".device-entry");
  if (!list || !first) return;

  const clone = first.cloneNode(true);
  clone.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
  clone.querySelectorAll("input").forEach(el => (el.value = ""));
  clone.querySelectorAll("select").forEach(el => (el.selectedIndex = 0));

  const rm = clone.querySelector(".remove-device");
  if (rm) {
    rm.disabled = false;
    rm.addEventListener("click", removeDeviceEntry);
  }
  list.appendChild(clone);
  deviceCounter++;
  renumberDevices();
}

function removeDeviceEntry(e) {
  const entry = e.currentTarget.closest(".device-entry");
  const list = qs("#deviceList");
  if (!entry || !list || list.children.length <= 1) return;
  entry.remove();
  renumberDevices();
}

function collectAssets() {
  const entries = qsa("#deviceList .device-entry");
  const assets = [];

  entries.forEach((el, i) => {
    const category  = el.querySelector('[name="asset_category"]')?.value.trim() || "";
    const name      = el.querySelector('[name="asset_name"]')?.value.trim() || "";
    const serial    = el.querySelector('[name="asset_identifier"]')?.value.trim() || "";
    const descriptor= el.querySelector('[name="asset_descriptor"]')?.value.trim() || "";

    if (!name || !serial || !descriptor) {
      throw new Error(`Device ${i + 1}: complete name, serial and description.`);
    }

    assets.push({
      name: category ? `${category} — ${name}` : name,
      serial_number: serial,
      description: descriptor,
    });
  });

  return assets;
}

async function handleVisitSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;

  let assets;
  try { assets = collectAssets(); }
  catch (err) { showBanner(err.message, "error"); return; }

  if (!assets.length) { showBanner("Add at least one device.", "error"); return; }

  setFormBusy(form, true);
  try {
    const { ok, payload } = await apiPost("register_asset.php", { assets });
    if (!ok) {
      showBanner(apiMessage(payload, "Registration failed."), "error");
      return;
    }
    const d = unwrap(payload);
    showBanner("Devices registered. Your QR pass is ready.", "success");

    // Reset the form
    form.reset();
    qsa("#deviceList .device-entry").forEach((entry, i) => {
      if (i > 0) entry.remove();
    });
    renumberDevices();

    // Navigate to QR pass — loadMyPass() will re-fetch fresh state from the server
    switchPage("myPass");
    toast(`QR created: ${shorten(d.qr_code, 12)}`);
  } catch (err) {
    console.error(err);
    showBanner("Cannot reach the server. Try again.", "error");
  } finally {
    setFormBusy(form, false);
  }
}

/* ------------------------------ My pass ------------------------------ */
function renderQr(qrCode) {
  const box = qs("#userQr");
  if (!box) return;
  box.innerHTML = "";
  // eslint-disable-next-line no-undef
  new QRCode(box, {
    text: qrCode,
    width: 220,
    height: 220,
    colorDark: "#0b1f3a",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.H,
  });
  const idEl = qs("#passIdDisplay");
  if (idEl) idEl.textContent = `PASS ID: ${qrCode}`;
  const btn = qs("#printPass");
  if (btn) btn.disabled = false;
}

function renderDeviceSummary(reg) {
  const el = qs("#myDeviceSummary");
  if (!el) return;

  if (!reg || !reg.assets || !reg.assets.length) {
    el.className = "device-summary empty-state";
    el.textContent = "Register your devices first to see them here.";
    return;
  }

  el.className = "device-summary";
  el.innerHTML = reg.assets
    .map(a => `
      <div class="device-card" style="padding:10px;border-bottom:1px solid #e6e6e6">
        <b>${escapeHtml(a.name)}</b><br>
        <small>Serial: ${escapeHtml(a.serial_number)}</small>
        ${a.description ? `<p style="margin:4px 0 0">${escapeHtml(a.description)}</p>` : ""}
      </div>`)
    .join("");
}

async function loadMyPass() {
  if (!isUserRole()) return;

  const { ok, payload } = await apiGet("my_assets.php");
  if (!ok) return;

  const regs = unwrap(payload).registrations || [];
  if (!regs.length) {
    qs("#passStatus").textContent = "No pass created yet";
    const box = qs("#userQr");
    if (box) box.innerHTML =
      '<div class="qr-placeholder">▣</div><p>Your QR code will appear here after registration.</p>';
    qs("#passIdDisplay").textContent = "PASS ID: —";
    qs("#printPass").disabled = true;
    renderDeviceSummary(null);
    return;
  }

  const reg = regs[0]; // latest
  state.latestRegistration = reg;

  renderQr(reg.qr_code);
  renderDeviceSummary(reg);

  const statusEl = qs("#passStatus");
  if (statusEl) {
    statusEl.textContent = reg.valid_today
      ? `Valid today · ${reg.status === "in" ? "Inside" : "Outside"}`
      : `Expired — registered ${new Date(reg.registered_at).toLocaleDateString()}`;
  }
}

/* ---------------------------- admin scan ---------------------------- */
async function startScan() {
  if (state.scanning) return;
  const reader = qs("#reader");
  if (!reader) return;
  reader.innerHTML = "";

  try {
    // eslint-disable-next-line no-undef
    state.scanner = new Html5Qrcode("reader");
    state.scanning = true;
    await state.scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 250, height: 250 } },
      (decodedText) => onScanSuccess(decodedText),
      () => {}
    );
  } catch (err) {
    state.scanning = false;
    state.scanner = null;
    alert("Could not start camera: " + err);
  }
}

async function stopScan() {
  if (!state.scanner || !state.scanning) return;
  try { await state.scanner.stop(); await state.scanner.clear(); } catch {}
  state.scanner = null;
  state.scanning = false;
  const reader = qs("#reader");
  if (reader) reader.innerHTML = "";
}

async function onScanSuccess(decodedText) {
  await stopScan();
  const qr = decodedText.trim();
  const detail = await fetchRegistrationDetail(qr);
  if (!detail) return;
  renderAdminDetails(detail);

  const scan = await apiPost("scan.php", { qr_code: qr });
  if (!scan.ok) {
    toast(apiMessage(scan.payload, "Scan failed."));
    return;
  }
  const d = unwrap(scan.payload);
  toast(d.message || (d.direction === "in" ? "Checked in." : "Checked out."));

  const fresh = await fetchRegistrationDetail(qr);
  if (fresh) renderAdminDetails(fresh);
  loadRecords();
}

async function fetchRegistrationDetail(qrCode) {
  const { ok, payload } = await apiGet("registration_detail.php", { qr_code: qrCode });
  if (!ok) {
    const msg = apiMessage(payload, "Pass not found.");
    renderAdminDetails(null, msg);
    toast(msg);
    return null;
  }
  return unwrap(payload);
}

function renderAdminDetails(detail, errorMessage) {
  const el = qs("#adminPassDetails");
  if (!el) return;

  if (!detail) {
    el.className = "empty-state";
    el.textContent =
      errorMessage ||
      "No pass loaded. Scan a user's QR code or enter the pass ID.";
    return;
  }

  const reg  = detail.registration || {};
  const asst = detail.assets || [];
  const mv   = detail.movements || [];
  const statusText =
    reg.status === "in" ? "Inside" : reg.status === "out" ? "Outside" : "Pending";

  el.className = "";
  el.innerHTML = `
    <div class="detail-card" style="padding:12px;border:1px solid #e6e6e6;border-radius:8px;margin-bottom:12px">
      <h4 style="margin:0 0 4px">${escapeHtml(reg.owner_name || "")}</h4>
      <p class="muted" style="margin:0 0 8px">
        ${escapeHtml(reg.owner_email || "")} · ${escapeHtml(reg.owner_role || "")}
      </p>
      <p style="margin:2px 0"><b>Pass ID:</b> ${escapeHtml(reg.qr_code || "")}</p>
      <p style="margin:2px 0"><b>Status:</b> ${escapeHtml(statusText)}</p>
      <p style="margin:2px 0"><b>Registered:</b> ${reg.registered_at ? new Date(reg.registered_at).toLocaleString() : ""}</p>
      ${reg.valid_today ? "" : `<p style="color:#c0392b;margin:6px 0 0">⚠ This pass is from another day.</p>`}
    </div>

    <h4 style="margin:8px 0 4px">Devices (${asst.length})</h4>
    <div class="table-wrap">
      <table><thead><tr><th>Name</th><th>Serial</th><th>Description</th></tr></thead>
      <tbody>
        ${asst.map(a => `
          <tr>
            <td>${escapeHtml(a.name)}</td>
            <td>${escapeHtml(a.serial_number)}</td>
            <td>${escapeHtml(a.description || "")}</td>
          </tr>`).join("") || '<tr><td colspan="3">No devices.</td></tr>'}
      </tbody></table>
    </div>

    <h4 style="margin:12px 0 4px">Movement history (${mv.length})</h4>
    <div class="table-wrap">
      <table><thead><tr><th>Direction</th><th>When</th><th>By</th></tr></thead>
      <tbody>
        ${mv.map(m => `
          <tr>
            <td>${m.direction === "in" ? "IN" : "OUT"}</td>
            <td>${new Date(m.scanned_at).toLocaleString()}</td>
            <td>${escapeHtml(m.scanner || "")}</td>
          </tr>`).join("") || '<tr><td colspan="3">No movements yet.</td></tr>'}
      </tbody></table>
    </div>
  `;
}

async function manualScan(direction) {
  const qrCode = (qs("#manualPassId")?.value || "").trim();
  if (!qrCode) { toast("Enter a pass ID."); return; }

  const detail = await fetchRegistrationDetail(qrCode);
  if (!detail) return;
  renderAdminDetails(detail);

  const status = detail.registration?.status;
  if (direction === "in" && status === "in") { toast("Already checked in."); return; }
  if (direction === "out" && status !== "in") { toast("Not currently inside."); return; }

  const scan = await apiPost("scan.php", { qr_code: qrCode });
  if (!scan.ok) { toast(apiMessage(scan.payload, "Scan failed.")); return; }

  const d = unwrap(scan.payload);
  toast(d.message || (d.direction === "in" ? "Checked in." : "Checked out."));

  const fresh = await fetchRegistrationDetail(qrCode);
  if (fresh) renderAdminDetails(fresh);
  loadRecords();
}

/* ----------------------------- records ----------------------------- */
const assetCountCache = new Map();

async function getAssetCount(qrCode) {
  if (assetCountCache.has(qrCode)) return assetCountCache.get(qrCode);
  const { ok, payload } = await apiGet("registration_detail.php", { qr_code: qrCode });
  const count = ok ? (unwrap(payload).assets || []).length : "—";
  assetCountCache.set(qrCode, count);
  return count;
}

async function loadRecords() {
  if (!isStaffRole()) return;
  const tbody = qs("#recordsTable");
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6" class="empty">Loading…</td></tr>';

  const { ok, payload } = await apiGet("movements.php", { limit: 200 });
  if (!ok) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty">Could not load records.</td></tr>';
    return;
  }
  state.records = unwrap(payload).movements || [];
  renderRecords();
}

function renderRecords() {
  const tbody = qs("#recordsTable");
  if (!tbody) return;

  const search = (qs("#recordSearch")?.value || "").toLowerCase();

  // Group by registration
  const groups = new Map();
  for (const m of state.records) {
    const key = m.registration_id;
    if (!groups.has(key)) {
      groups.set(key, {
        qr_code: m.qr_code,
        owner: m.owner,
        registered_at: m.registered_at,
        scans: 0,
        latest: null,
      });
    }
    const g = groups.get(key);
    g.scans++;
    if (!g.latest || new Date(m.scanned_at) > new Date(g.latest.scanned_at)) {
      g.latest = m;
    }
  }

  let rows = Array.from(groups.values());
  if (search) {
    rows = rows.filter(r =>
      (r.qr_code || "").toLowerCase().includes(search) ||
      (r.owner || "").toLowerCase().includes(search)
    );
  }

  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty">No visit records yet.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const inside = r.latest?.direction === "in";
    return `
      <tr>
        <td>${escapeHtml(shorten(r.qr_code, 14))}</td>
        <td>${escapeHtml(r.owner || "")}</td>
        <td class="devices-cell" data-qr="${escapeHtml(r.qr_code)}">…</td>
        <td>${inside ? "✔" : "—"}</td>
        <td>${!inside ? "✔" : "—"}</td>
        <td>${r.registered_at ? new Date(r.registered_at).toLocaleDateString() : ""}</td>
      </tr>`;
  }).join("");

  // Non-blocking device counts (cached)
  qsa("#recordsTable .devices-cell").forEach(async cell => {
    const count = await getAssetCount(cell.dataset.qr);
    cell.textContent = count;
  });
}

/* ------------------------------- init ------------------------------- */
document.addEventListener("DOMContentLoaded", async () => {
  // Only run on the portal (index.html)
  if (!qs("#pageTitle")) return;

  const user = getUserFromStorage();
  if (!user) { window.location.href = "login.html"; return; }

  state.user = user;
  renderUserChip(user);
  applyRoleUI();

  // Form + interactions
  qs("#visitForm")?.addEventListener("submit", handleVisitSubmit);
  qs("#addDevice")?.addEventListener("click", addDeviceEntry);
  qsa(".remove-device").forEach(b => b.addEventListener("click", removeDeviceEntry));
  renumberDevices();

  qs("#startScan")?.addEventListener("click", startScan);
  qs("#stopScan")?.addEventListener("click", stopScan);
  qs("#signInBtn")?.addEventListener("click", () => manualScan("in"));
  qs("#signOutBtn")?.addEventListener("click", () => manualScan("out"));
  qs("#printPass")?.addEventListener("click", () => window.print());
  qs("#menuBtn")?.addEventListener("click", () => qs("#sidebar")?.classList.toggle("open"));
  qsa(".nav-link").forEach(btn =>
    btn.addEventListener("click", () => switchPage(btn.dataset.page))
  );
  qs("#recordSearch")?.addEventListener("input", renderRecords);
  qs("#createUserForm")
  ?.addEventListener("submit", handleCreateUser);

  qs("#userSearch")
  ?.addEventListener("input", renderUsers);

  if (state.user.role === "admin")
  {
      loadUsers();
  }
});

/* ----------------------------- user management ----------------------------- */
async function handleCreateUser(e)
{
  e.preventDefault();

  const payload = {
    name: document.getElementById("name").value.trim(),
    surname: document.getElementById("surname").value.trim(),
    email: document.getElementById("email").value.trim(),
    employee_number:
      document.getElementById("employeeNumber").value.trim(),
    phone:
      document.getElementById("phone").value.trim(),
    role:
      document.getElementById("role").value,
    department:
      document.getElementById("department").value.trim(),
    password:
      document.getElementById("password").value
  };

  try
  {
    const { ok, payload: response } =
        await apiPost("create_user.php", payload);
    if (!ok)
    {
        toast(
            apiMessage(response,
            "Failed to create user.")
        );
        return;
    }

    toast("User created successfully.");

    e.target.reset();

    loadUsers();
  }
  catch (err)
  {
      console.error(err);
      toast("Server connection failed.");
  }
}

async function loadUsers()
{
  const tbody =
    document.getElementById("userTableBody");

  if (!tbody)
    return;

  tbody.innerHTML =
    `<tr>
        <td colspan="7" class="empty">
            Loading...
        </td>
    </tr>`;

  const { ok, payload } =
    await apiGet("list_users.php");

  if (!ok)
  {
    tbody.innerHTML =
    `<tr>
        <td colspan="7" class="empty">
            Unable to load users.
        </td>
    </tr>`;
    return;
  }

  const users = unwrap(payload).users || [];

  if (!users.length)
  {
    tbody.innerHTML =
    `<tr>
        <td colspan="7" class="empty">
            No users found.
        </td>
    </tr>`;
    return;
  }

  tbody.innerHTML = users.map(user => `
    <tr>
      <td>${escapeHtml(user.employee_number)}</td>
      <td>${escapeHtml(user.name)}
          ${escapeHtml(user.surname)}
      </td>
      <td>${escapeHtml(user.email)}</td>
      <td>${escapeHtml(user.role)}</td>
      <td>${escapeHtml(user.department || "")}</td>
      <td>
          ${user.isActive ? "Active" : "Inactive"}
      </td>
      <td>
          <button
              class="button button-outline reset-pass-btn"
              data-id="${user.user_id}">
              Reset Password
          </button>
      </td>
    </tr>
  `).join("");
}

let allUsers = [];

async function loadUsers()
{
    const tbody =
        document.getElementById("userTableBody");

    if (!tbody)
        return;

    const { ok, payload } =
        await apiGet(
            "list_users.php"
        );

    if (!ok)
        return;

    allUsers =
        unwrap(payload).users || [];

    renderUsers();
}

function renderUsers()
{
    const tbody =
        document.getElementById(
            "userTableBody"
        );

    const search =
        (document.getElementById("userSearch")
        ?.value || "")
        .toLowerCase();

    const filtered =
        allUsers.filter(user =>
            user.Name.toLowerCase().includes(search) ||
            user.Surname.toLowerCase().includes(search) ||
            user.Email.toLowerCase().includes(search) ||
            user.EmployeeNumber.toLowerCase().includes(search)
        );

    if (!filtered.length)
    {
        tbody.innerHTML =
        `<tr>
            <td colspan="7" class="empty">
                No users found.
            </td>
        </tr>`;

        return;
    }

    tbody.innerHTML =
        filtered.map(user => `
            <tr>
                <td>${escapeHtml(user.EmployeeNumber)}</td>
                <td>${escapeHtml(user.Name)} ${escapeHtml(user.Surname)}</td>
                <td>${escapeHtml(user.Email)}</td>
                <td>${escapeHtml(user.Title)}</td>
                <td>${escapeHtml(user.Department || '')}</td>
                <td>
                    ${user.IsActive ? 'Active' : 'Inactive'}
                </td>
                <td>
                    -
                </td>
            </tr>
        `).join('');
}