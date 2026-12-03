/**const STORAGE_KEY = "darts_visit_records_v1";
let currentPassId = null;
let scanner = null;
const $ = id => document.getElementById(id);
const getRecords = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; } };
const saveRecords = records => localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
function toast(message){const box=$("toast");
box.textContent=message;box.style.display="block";
setTimeout(()=>box.style.display="none",3000);}

function page(id) {
    document.querySelectorAll(".page").forEach(x => x.classList.toggle("active", x.id === id));
    document.querySelectorAll(".nav-link").forEach(x => x.classList.toggle("active", x.dataset.page === id));
    const titles = { userRegister: "Register my devices", myPass: "My QR pass", adminScan: "Scan user QR pass", adminRecords: "Visit records" }; 
    $("pageTitle").textContent = titles[id];
    $("sidebar").classList.remove("open")
}
document.querySelectorAll(".nav-link").forEach(button=>button.addEventListener("click",()=>showPage(button.dataset.page)));
$("menuBtn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
 
function updateDeviceHeadings(){
  document.querySelectorAll(".device-entry").forEach((entry,index)=>{
    entry.querySelector(".device-heading b").textContent=`Device ${index+1}`;
    entry.querySelector(".remove-device").disabled=document.querySelectorAll(".device-entry").length===1;
  });
}
$("addDevice").onclick = () => {
    const first = $("deviceList").firstElementChild.cloneNode(true);
    first.querySelectorAll("input").forEach(x => x.value = "");
    first.querySelector("select").value = "";
    $("deviceList").appendChild(first);
    renumber();
};
$("deviceList").addEventListener("click",event=>{
  if(event.target.classList.contains("remove-device")){
    event.target.closest(".device-entry").remove();
    updateDeviceHeadings();
  }
});
function collectDevice(entry){
  const value=name=>entry.querySelector(`[name="${name}"]`).value.trim();
  return {asset_category:value("asset_category"),asset_name:value("asset_name"),serial_number:value("serial_number"),asset_identifier:value("asset_identifier"),asset_descriptor:value("asset_descriptor"),description:value("description"),direction:$("direction").value};
}
async function postMovement(record,device,direction){
  const fd=new FormData();
  fd.append("direction",direction);
  fd.append("asset_category",device.asset_category);
  fd.append("id_num",record.id_num);
  fd.append("name",record.name);
  fd.append("surname",record.surname);
  fd.append("email",record.email);
  fd.append("asset_identifier",device.asset_identifier);
  fd.append("asset_descriptor",device.asset_descriptor);
  fd.append("asset_name",device.asset_name);
  fd.append("serial_number",device.serial_number);
  fd.append("description",device.description||"");
  fd.append("pass_id",record.passId);
  fd.append("full_name",record.fullName);
  fd.append("person_number",record.personNumber||"");
  fd.append("department",record.department||"");
  fd.append("phone",record.phone||"");
  try{
    const response=await fetch("save_asset.php",{method:"POST",body:fd});
    const message=await response.text();
    return {ok:response.ok,message};
  }catch(err){
    return {ok:false,message:"Could not reach server. Check that Apache is running."};
  }
}
function setDirection(dir){
  $("direction").value=dir;
  $("btnIn").className=dir==="IN"?"dir-btn active-in":"dir-btn";
  $("btnOut").className=dir==="OUT"?"dir-btn active-out":"dir-btn";
}
function showBanner(message,type){
  const banner=$("statusBanner");
  if(!message){banner.textContent="";banner.className="banner";banner.style.display="none";return;}
  banner.textContent=message;banner.className="banner "+type;banner.style.display="block";
}
$("visitForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  form.querySelectorAll('input[type="text"],input[type="email"],input[type="tel"]').forEach(el=>{el.value=el.value.trim();});
  if(!form.reportValidity()){showBanner("Please complete all required fields marked with * correctly.","error");return;}
  const submitBtn=form.querySelector('button[type="submit"]');
  const direction=$("direction").value;
  const devices=[...document.querySelectorAll(".device-entry")].map(collectDevice);
  const fullName=$("fullName").value.trim();
  const passId="PASS-"+Date.now().toString().slice(-8);
  const record={
    passId,fullName,id_num:$("idNumber").value.trim(),name:$("firstName").value.trim(),
    surname:$("surname").value.trim(),email:$("email").value.trim(),
    personNumber:$("personNumber").value.trim(),department:$("department").value.trim(),
    phone:$("phone").value.trim(),devices,registered:new Date().toLocaleString()
  };
  const oldLabel=submitBtn.textContent;
  submitBtn.disabled=true;submitBtn.textContent="Saving...";
  const results=await Promise.all(devices.map(d=>postMovement(record,d,direction)));
  submitBtn.disabled=false;submitBtn.textContent=oldLabel;
  const failed=results.find(r=>!r.ok);
  const records=getRecords();records.push(record);saveRecords(records);
  currentPassId=passId;renderPass(record);
  form.reset();
  document.querySelectorAll(".device-entry:not(:first-child)").forEach(e=>e.remove());
  updateDeviceHeadings();setDirection(direction);
  showBanner(failed?failed.message||"Something went wrong while saving.":(results[0].message||"Asset movement recorded."),failed?"error":"success");
  showPage("myPass");toast(failed?"Pass created on this device, but the server did not save it.":"Registration successful. Your QR pass has been created.");
});
function renderPass(record){
  $("passStatus").textContent=`Registered for ${record.fullName}`;
  $("passIdDisplay").textContent=`PASS ID: ${record.passId}`;
  $("userQr").innerHTML="";
  const qrPayload=JSON.stringify({type:"DARTS_PASS",passId:record.passId});
  if(window.QRCode){new QRCode($("userQr"),{text:qrPayload,width:190,height:190,correctLevel:QRCode.CorrectLevel.M});}
  else {$("userQr").textContent="QR library could not load. Check your internet connection.";}
  $("myDeviceSummary").className="device-summary";
  $("myDeviceSummary").innerHTML=record.devices.map((d,i)=>`<div class="summary-item"><b>Device ${i+1}: ${escapeHtml(d.asset_name)}</b><br>Type: ${escapeHtml(d.asset_category)}<br>Serial / tag: ${escapeHtml(d.serial_number)}<br>Identifier: ${escapeHtml(d.asset_identifier)}<br>Description: ${escapeHtml(d.asset_descriptor)}</div>`).join("");
  $("printPass").disabled=false;
}
$("printPass").addEventListener("click",()=>window.print());
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function loadPass(raw){
  let passId=String(raw||"").trim();
  try{const parsed=JSON.parse(passId);if(parsed.passId)passId=parsed.passId;}catch{}
  const record=getRecords().find(r=>r.passId.toLowerCase()===passId.toLowerCase());
  if(!record){$("adminPassDetails").innerHTML='<div class="empty-state">No matching pass found. Check the pass ID or register the user first.</div>';return;}
  $("adminPassDetails").innerHTML=`<div class="summary-item"><b>${escapeHtml(record.fullName)}</b><br>ID Number: ${escapeHtml(record.id_num)}<br>Email: ${escapeHtml(record.email)}<br>Employee / visitor no.: ${escapeHtml(record.personNumber||"Not provided")}<br>Department: ${escapeHtml(record.department||"Not provided")}<br>Contact: ${escapeHtml(record.phone||"Not provided")}<br><b>${escapeHtml(record.passId)}</b></div>`+
  record.devices.map((d,i)=>`<div class="admin-device"><b>Device ${i+1}: ${escapeHtml(d.asset_name)}</b><br>Type: ${escapeHtml(d.asset_category)}<br>Serial / tag: ${escapeHtml(d.serial_number)}<br>Identifier: ${escapeHtml(d.asset_identifier)}<br>Description: ${escapeHtml(d.asset_descriptor)}<br>Colour / details: ${escapeHtml(d.description||"Not provided")}<br>Current status: <span class="status ${d.direction==="IN"?"in":"out"}">${d.direction==="IN"?"INSIDE":"OUTSIDE"}</span><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="button button-primary" onclick="setDeviceDirection('${record.passId}',${i},'IN')">Record IN</button><button class="button button-outline" onclick="setDeviceDirection('${record.passId}',${i},'OUT')">Record OUT</button></div></div>`).join("");
  $("manualPassId").value=record.passId;
}
window.setDeviceDirection=async(passId,index,direction)=>{
  const records=getRecords();const record=records.find(r=>r.passId===passId);if(!record)return;
  record.devices[index].direction=direction;record.devices[index].lastMovement=new Date().toLocaleString();saveRecords(records);loadPass(passId);renderRecords();
  const result=await postMovement(record,record.devices[index],direction);
  toast(result.ok?`Device movement recorded: ${direction}`:`Recorded on this device (${direction}), but the server did not save it.`);
};
$("findPass").addEventListener("click",()=>loadPass($("manualPassId").value));
$("manualPassId").addEventListener("keydown",event=>{if(event.key==="Enter")loadPass(event.target.value);});
$("startScan").addEventListener("click",async()=>{
  if(!window.Html5QrcodeScanner){toast("QR scanner library could not load.");return;}
  if(scanner){try{await scanner.clear();}catch{}}
  scanner=new Html5Qrcode("reader");
  try{
    await scanner.start({facingMode:"environment"},{fps:10,qrbox:{width:220,height:220}},
      async decodedText=>{await scanner.stop();loadPass(decodedText);toast("QR pass scanned.");},
      ()=>{});
  }catch(error){toast("Could not start camera. Allow camera access and use localhost or HTTPS.");}
});
$("stopScan").addEventListener("click",async()=>{if(scanner){try{await scanner.stop();toast("Camera stopped.");}catch{}}});
let qrScanner=null;
function targetDevice(){
  const entries=[...document.querySelectorAll(".device-entry")];
  return entries.find(e=>!e.querySelector('[name="asset_identifier"]').value.trim())||entries[entries.length-1];
}
function openQRScanner(){
  $("qrScannerBox").style.display="block";
  if(!window.Html5QrcodeScanner){toast("QR scanner library could not load.");return;}
  if(!qrScanner){qrScanner=new Html5QrcodeScanner("qr-reader",{fps:10,qrbox:220},false);}
  qrScanner.render(
    function onScanSuccess(decodedText){
      targetDevice().querySelector('[name="asset_identifier"]').value=decodedText;
      showBanner("QR scanned! Asset identifier filled: "+decodedText,"success");
      closeQRScanner();
    },
    function onScanError(){}
  );
}
function closeQRScanner(){
  $("qrScannerBox").style.display="none";
  if(qrScanner){qrScanner.clear().catch(()=>{});qrScanner=null;}
}
function simulateQRScan(){
  const entry=targetDevice();
  const set=(name,v)=>{entry.querySelector(`[name="${name}"]`).value=v;};
  set("asset_category","Laptop");set("asset_name","MacBook Pro 14-inch");set("serial_number","QR-9941-MBP");
  set("asset_identifier","QR-9941-MBP");set("asset_descriptor","MacBook Pro 14-inch");
  showBanner("QR Code scanned! Asset details filled automatically.","success");
  closeQRScanner();
}
function renderRecords(){
  const query=$("recordSearch").value.trim().toLowerCase();
  const records=getRecords().filter(r=>(r.fullName+" "+r.passId+" "+r.devices.map(d=>d.asset_name+" "+d.serial_number).join(" ")).toLowerCase().includes(query));
  $("recordsTable").innerHTML=records.length?records.map(r=>{
    const inside=r.devices.filter(d=>d.direction==="IN").length,outside=r.devices.length-inside;
    return `<tr><td>${escapeHtml(r.passId)}</td><td>${escapeHtml(r.fullName)}</td><td>${r.devices.length}</td><td><span class="status in">${inside}</span></td><td><span class="status out">${outside}</span></td><td>${escapeHtml(r.registered)}</td></tr>`;
  }).join(""):'<tr><td colspan="6" class="empty">No matching visit records yet.</td></tr>';
}
$("recordSearch").addEventListener("input",renderRecords);**/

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
    const titles = { userRegister: "Register my devices", myPass: "My QR pass", adminScan: "Scan user QR pass", adminRecords: "Visit records" };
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