const KEY = "darts_visit_passes_v2";
let visits = [];
try { visits = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { visits = []; }
visits.forEach(v => v.devices.forEach(d => { if (d.status === "PENDING") d.status = "OUT"; }));
let currentPassId = null, loadedPassId = null, scanner = null, qrScanner = null;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const save = () => localStorage.setItem(KEY, JSON.stringify(visits));

/* Read the first matching field inside an element. Accepts several field names,
   so the script works whether the HTML uses deviceType/model/serial
   or asset_category/asset_name/serial_number. Never throws. */
function fv(root, ...names) {
    for (const n of names) {
        const el = root.querySelector(`[name="${n}"]`);
        if (el) return String(el.value ?? "").trim();
    }
    return "";
}
document.querySelectorAll('[name="asset_identifier"]').forEach(x => x.required = true);
const person = v => ((v.name || "") + " " + (v.surname || "")).trim() || v.fullName || "";
const gv = id => ($(id)?.value || "").trim();

function toast(msg) {
    const t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    t.style.display = "block";
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.classList.remove("show"); t.style.display = ""; }, 3200);
}
function showBanner(message, type) {
    const b = $("statusBanner");
    if (!b) return;
    if (!message) { b.textContent = ""; b.className = "banner"; b.style.display = "none"; return; }
    b.textContent = message; b.className = "banner " + type; b.style.display = "block";
}
function page(id) {
    document.querySelectorAll(".page").forEach(x => x.classList.toggle("active", x.id === id));
    document.querySelectorAll(".nav-link").forEach(x => x.classList.toggle("active", x.dataset.page === id));
    const titles = { registerPage: "Register new user", userRegister: "Register my devices", myPass: "My QR pass", adminScan: "Scan user QR pass", adminRecords: "Visit records" };
    if ($("pageTitle")) $("pageTitle").textContent = titles[id] || "Digital Asset Register";
    $("sidebar")?.classList.remove("open");
    if (id === "adminRecords") renderRecords();
}
document.querySelectorAll("[data-page]").forEach(b => b.onclick = () => page(b.dataset.page));
if ($("menuBtn")) $("menuBtn").onclick = () => $("sidebar").classList.toggle("open");

function renumber() {
    [...$("deviceList").children].forEach((el, i) => {
        const b = el.querySelector(".device-heading b"); if (b) b.textContent = "Device " + (i + 1);
        const r = el.querySelector(".remove-device"); if (r) r.disabled = $("deviceList").children.length === 1;
    });
}
$("addDevice").onclick = () => {
    const copy = $("deviceList").firstElementChild.cloneNode(true);
    copy.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));   // no duplicate ids
    copy.querySelectorAll("label[for]").forEach(x => x.removeAttribute("for"));
    copy.querySelectorAll("input").forEach(x => x.value = "");
    copy.querySelectorAll("select").forEach(x => x.selectedIndex = 0);
    $("deviceList").appendChild(copy);
    renumber();
};
$("deviceList").addEventListener("click", e => {
    if (e.target.classList.contains("remove-device") && !e.target.disabled) { e.target.closest(".device-entry").remove(); renumber(); }
});

/* ---------- Register + generate QR pass ---------- */
const form = $("visitForm");
form.noValidate = true;   // so our own message always shows instead of a hidden browser bubble
form.addEventListener("submit", e => {
    e.preventDefault();
    try {
        form.querySelectorAll("input").forEach(x => { if (x.type !== "hidden") x.value = x.value.trim(); });

        const bad = form.querySelector(":invalid");
        if (bad) {
            const lbl = bad.closest(".field,label")?.querySelector("label")?.textContent.replace("*", "").trim() || "a required field";
            const hint = bad.id === "idNumber" ? " (must be exactly 13 digits)" : "";
            showBanner("Please fill in: " + lbl + hint, "error");
            toast("Please fill in: " + lbl + hint);
            bad.scrollIntoView({ behavior: "smooth", block: "center" });
            bad.focus();
            return;
        }

        const entries = [...$("deviceList").querySelectorAll(".device-entry")];
        const devices = entries.map(el => ({
            type: fv(el, "deviceType", "asset_category"),
            model: fv(el, "model", "asset_name"),
            serial: fv(el, "serial", "serial_number", "asset_identifier"),
            identifier: fv(el, "asset_identifier"),
            descriptor: fv(el, "asset_descriptor"),
            description: fv(el, "description") || fv(el, "asset_descriptor"),
            status: "OUT", events: []
        }));
        const id = "PASS-" + Math.random().toString(36).slice(2, 8).toUpperCase();
        const visit = {
            id, personNumber: gv("personNumber"), department: gv("department"), phone: gv("phone"),
            id_num: gv("idNumber"), name: gv("firstName"), surname: gv("surname"), email: gv("email"),
            direction: $("direction")?.value || "IN",
            createdAt: new Date().toISOString(), devices
        };
        visits.push(visit);
        currentPassId = id;
        save();
        try { renderPass(); } catch (err) { console.error(err); }   // a QR-library problem must not block registration
        form.reset();
        $("deviceList").innerHTML = entries[0].outerHTML; renumber();
        setDirection(visit.direction);
        showBanner("");
        toast("Your devices are registered. Your QR pass is ready.");
        page("myPass");
    } catch (err) {
        console.error(err);
        showBanner("Registration failed: " + err.message, "error");
        toast("Registration failed: " + err.message);
    }
});
function renderPass() {
    const v = visits.find(x => x.id === currentPassId);
    if (!v) return;
    $("userQr").innerHTML = "";
    if (window.QRCode) {
        new QRCode($("userQr"), { text: v.id, width: 190, height: 190, correctLevel: QRCode.CorrectLevel.H });
    } else {
        $("userQr").innerHTML = '<p>The QR library could not load (check your internet connection). Show this Pass ID to security: <b>' + esc(v.id) + '</b></p>';
    }
    $("passStatus").textContent = "Registered · Show this pass to security";
    $("passIdDisplay").textContent = "PASS ID: " + v.id;
    $("printPass").disabled = false;
    $("myDeviceSummary").className = "device-summary";
    $("myDeviceSummary").innerHTML = v.devices.map((d, i) => `<div class="summary-device summary-item"><b>${i + 1}. ${esc(d.type)} — ${esc(d.model)}</b><br><span>Identifier: ${esc(d.serial)} · Status: ${esc(d.status)}</span></div>`).join("");
}
$("printPass").onclick = () => window.print();

/* ---------- Security: load a pass, log IN / OUT ---------- */
function loadPass(raw) {
    let id = String(raw || "").trim();
    try { const p = JSON.parse(id); if (p && (p.passId || p.id)) id = p.passId || p.id; } catch (e) { }
    const v = visits.find(x => x.id.toLowerCase() === id.toLowerCase()); loadedPassId = v?.id || null;
    if (!v) {
        $("adminPassDetails").innerHTML = '<div class="empty-state">Pass not found. Ask the user to register their devices and show the latest QR pass.</div>'; return;
    }
    $("adminPassDetails").innerHTML = `<div class="person-card summary-item"><b>${esc(person(v))}</b><br>${v.id_num ? "ID Number: " + esc(v.id_num) + "<br>" : ""}${v.email ? "Email: " + esc(v.email) + "<br>" : ""}Employee / visitor no: ${esc(v.personNumber || "Not supplied")}<br>Department: ${esc(v.department || "Not supplied")}<br>Contact: ${esc(v.phone || "Not supplied")}<br>Pass: ${esc(v.id)}<br>Registered: ${new Date(v.createdAt).toLocaleString()}</div><p class="muted"><b>${v.devices.length} device(s)</b> — compare each item with the physical device before recording it.</p>` + v.devices.map((d, i) => `<div class="admin-device"><div class="admin-device-top"><div><h4>${i + 1}. ${esc(d.type)} — ${esc(d.model)}</h4><p>Identifier / serial: ${esc(d.serial)}</p><p>Description: ${esc(d.description || "Not supplied")}</p></div><span class="status ${d.status === "IN" ? "status-in in" : "status-out out"}">${d.status === "IN" ? "INSIDE" : "OUTSIDE"}</span></div><div class="device-buttons" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="button button-primary" data-action="IN" data-index="${i}" ${d.status === "IN" ? "disabled" : ""}>Log IN</button><button class="button button-outline" data-action="OUT" data-index="${i}" ${d.status !== "IN" ? "disabled" : ""}>Log OUT</button></div></div>`).join("");
    $("adminPassDetails").querySelectorAll("[data-action]").forEach(b => b.onclick = () => recordDevice(v.id, Number(b.dataset.index), b.dataset.action));
}
async function postMovement(v, d, action) {
    const fd = new FormData();
    const add = (k, val) => fd.append(k, val ?? "");
    add("direction", action); add("asset_category", d.type); add("id_num", v.id_num); add("name", v.name); add("surname", v.surname);
    add("email", v.email); add("asset_identifier", d.identifier || d.serial); add("asset_descriptor", d.descriptor || d.description);
    add("asset_name", d.model); add("serial_number", d.serial); add("description", d.description);
    add("pass_id", v.id); add("person_number", v.personNumber); add("department", v.department); add("phone", v.phone);
    try {
        const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 8000);
        const r = await fetch("save_asset.php", { method: "POST", body: fd, signal: ctrl.signal });
        clearTimeout(timer);
        return { ok: r.ok, message: await r.text() };
    } catch (err) {
        return { ok: false, message: "Could not reach server. Check that Apache is running." };
    }
}
async function recordDevice(id, index, action) {
    const v = visits.find(x => x.id === id), d = v?.devices[index]; if (!d) return;
    if (action === "OUT" && d.status !== "IN") { toast("This device must be logged IN first."); return; }
    if (action === "IN" && d.status === "IN") { toast("This device is already inside."); return; }
    d.status = action;
    d.events.push({ action, date: new Date().toISOString() });
    save();
    loadPass(id);
    renderRecords();
    const r = await postMovement(v, d, action);
    toast(r.ok ? `${d.model} logged ${action}.` : `${d.model} logged ${action} on this device, but the server did not save it.`);
}
$("findPass").onclick = () => loadPass($("manualPassId").value);
$("manualPassId").addEventListener("keydown", e => { if (e.key === "Enter") loadPass(e.target.value); });
async function startScan() {
    if (!window.Html5Qrcode) { toast("Scanner library did not load. Check your internet connection."); return; }
    if (!scanner) scanner = new Html5Qrcode("reader");
    try {
        await scanner.start({ facingMode: "environment" },
            { fps: 10, qrbox: { width: 230, height: 230 } }, text => {
                scanner.stop().catch(() => { }); $("manualPassId").value = text;
                loadPass(text); toast("QR pass scanned.");
            }, () => { });
        toast("Camera started. Scan the user's QR pass.");
    } catch (e) {
        toast("Camera could not start. Allow permission and use HTTPS or localhost.");
    }
}
$("startScan").onclick = startScan;
$("stopScan").onclick = async () => { if (scanner) { try { if (scanner.isScanning) await scanner.stop(); toast("Camera stopped."); } catch (e) { } } };

function renderRecords() {
    const q = ($("recordSearch").value || "").toLowerCase();
    const rows = visits.filter(v => [v.id, person(v), ...v.devices.map(d => d.model + " " + d.serial)].join(" ").toLowerCase().includes(q));
    $("recordsTable").innerHTML = rows.length ? rows.map(v => { const inside = v.devices.filter(d => d.status === "IN").length, out = v.devices.filter(d => d.status === "OUT").length; return `<tr><td><b>${esc(v.id)}</b></td><td>${esc(person(v))}</td><td>${v.devices.length}</td><td>${inside}</td><td>${out}</td><td>${new Date(v.createdAt).toLocaleString()}</td></tr>` }).join("") : '<tr><td colspan="6" class="empty">No visit records found.</td></tr>';
}
$("recordSearch").oninput = renderRecords; renderRecords();

/* ---------- Direction toggle + asset QR scan + demo fill (used by the buttons on the register page) ---------- */
function setDirection(dir) {
    if ($("direction")) $("direction").value = dir;
    if ($("btnIn")) $("btnIn").className = dir === "IN" ? "dir-btn active-in" : "dir-btn";
    if ($("btnOut")) $("btnOut").className = dir === "OUT" ? "dir-btn active-out" : "dir-btn";
}
function targetDevice() {
    const entries = [...document.querySelectorAll(".device-entry")];
    return entries.find(e => !fv(e, "asset_identifier", "serial", "serial_number")) || entries[entries.length - 1];
}
function setField(entry, names, value) {
    for (const n of names) { const el = entry.querySelector(`[name="${n}"]`); if (el) { el.value = value; return; } }
}
function openQRScanner() {
    if ($("qrScannerBox")) $("qrScannerBox").style.display = "block";
    if (!window.Html5QrcodeScanner) { toast("QR scanner library could not load."); return; }
    if (!qrScanner) qrScanner = new Html5QrcodeScanner("qr-reader", { fps: 10, qrbox: 220 }, false);
    qrScanner.render(text => {
        setField(targetDevice(), ["asset_identifier", "serial", "serial_number"], text);
        showBanner("QR scanned! Asset identifier filled: " + text, "success");
        closeQRScanner();
    }, () => { });
}
function closeQRScanner() {
    if ($("qrScannerBox")) $("qrScannerBox").style.display = "none";
    if (qrScanner) { qrScanner.clear().catch(() => { }); qrScanner = null; }
}
function simulateQRScan() {
    const e = targetDevice();
    setField(e, ["deviceType", "asset_category"], "Laptop");
    setField(e, ["model", "asset_name"], "MacBook Pro 14-inch");
    setField(e, ["serial", "serial_number"], "QR-9941-MBP");
    setField(e, ["asset_identifier"], "QR-9941-MBP");
    setField(e, ["asset_descriptor"], "MacBook Pro 14-inch");
    showBanner("QR Code scanned! Asset details filled automatically.", "success");
    closeQRScanner();
}

/* ---------- Register New User & Session ---------- */
const USERS_KEY = "darts_users_v1";
const SESSION_KEY = "darts_current_user_v1";

function getUsers() {
    try { return JSON.parse(localStorage.getItem(USERS_KEY) || "[]"); } catch (e) { return []; }
}
function saveUsers(list) {
    localStorage.setItem(USERS_KEY, JSON.stringify(list));
}
function getCurrentUser() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (e) { return null; }
}
function setCurrentUser(user) {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(SESSION_KEY);
    renderCurrentUserUI();
}
function applyUserToVisitForm(user) {
    if (!user || !form) return;
    const map = {
        firstName: user.firstName,
        surname: user.surname,
        email: user.email,
        phone: user.phone,
        department: user.department,
        personNumber: user.personNumber,
        idNumber: user.idNumber
    };
    Object.entries(map).forEach(([id, val]) => {
        const el = $(id);
        if (el && val && !el.value.trim()) el.value = val;
    });
}
function renderCurrentUserUI() {
    const u = getCurrentUser();
    const badge = $("currentUserBadge");
    const logoutBtn = $("logoutUserBtn");
    if (badge) {
        badge.textContent = u ? `Signed in: ${esc(u.firstName)} ${esc(u.surname)} (${esc(u.email)})` : "Guest mode";
    }
    if (logoutBtn) {
        logoutBtn.style.display = u ? "inline-flex" : "none";
    }
}

const regForm = $("registerUserForm");
if (regForm) {
    regForm.noValidate = true;
    regForm.addEventListener("submit", e => {
        e.preventDefault();
        regForm.querySelectorAll("input").forEach(x => { if (x.type !== "hidden") x.value = x.value.trim(); });

        const firstName = gv("regFirstName");
        const surname = gv("regSurname");
        const email = gv("regEmail").toLowerCase();
        const phone = gv("regPhone");
        const department = gv("regDepartment");
        const personNumber = gv("regPersonNumber");
        const idNumber = gv("regIdNumber");
        const password = $("regPassword")?.value || "";
        const confirmPassword = $("regConfirmPassword")?.value || "";

        if (!firstName || !surname || !email) {
            showBanner("Please enter first name, surname, and email.", "error");
            toast("First name, surname, and email are required.");
            return;
        }
        if (password.length < 6) {
            showBanner("Password must be at least 6 characters.", "error");
            toast("Password must be at least 6 characters.");
            return;
        }
        if (password !== confirmPassword) {
            showBanner("Passwords do not match.", "error");
            toast("Passwords do not match.");
            return;
        }

        const users = getUsers();
        if (users.some(u => u.email.toLowerCase() === email)) {
            showBanner("An account with this email is already registered.", "error");
            toast("Email already registered.");
            return;
        }

        const newUser = {
            id: "USR-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
            firstName,
            surname,
            email,
            phone,
            department,
            personNumber,
            idNumber,
            password,
            createdAt: new Date().toISOString()
        };

        users.push(newUser);
        saveUsers(users);
        setCurrentUser(newUser);
        applyUserToVisitForm(newUser);
        regForm.reset();
        showBanner(`Account created for ${newUser.firstName} ${newUser.surname}.`, "success");
        toast("New user registered.");
        if ($("userRegister")) page("userRegister");
    });
}

if ($("logoutUserBtn")) {
    $("logoutUserBtn").onclick = () => {
        setCurrentUser(null);
        toast("Signed out.");
    };
}

renderCurrentUserUI();
applyUserToVisitForm(getCurrentUser());