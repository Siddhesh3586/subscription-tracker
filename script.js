"use strict";
const KEY = "renewly-v1";
const CYCLES = { weekly: { label: "hafta", perMonth: 52 / 12, months: 0, days: 7 },
  monthly: { label: "mahina", perMonth: 1, months: 1 },
  quarterly: { label: "3 mahine", perMonth: 1 / 3, months: 3 },
  yearly: { label: "saal", perMonth: 1 / 12, months: 12 } };
const CAT_COLORS = { Entertainment: "#c2410c", Music: "#0f766e", Work: "#1d4ed8", Storage: "#7c3aed",
  Health: "#15803d", Gaming: "#be185d", News: "#b45309", Utilities: "#0369a1", Other: "#57534e" };
const USAGE = { daily: "Roz use", weekly: "Hafte mein kuch baar", rare: "Kabhi kabhi", forgotten: "Bhool gaya tha" };
const PRESETS = [
  { name: "Video OTT", amount: 649, cycle: "monthly", category: "Entertainment" },
  { name: "Music app", amount: 149, cycle: "monthly", category: "Music" },
  { name: "Cloud storage", amount: 2100, cycle: "yearly", category: "Storage" },
  { name: "Gym membership", amount: 1200, cycle: "monthly", category: "Health" },
  { name: "Design tool", amount: 1675, cycle: "monthly", category: "Work" },
  { name: "News app", amount: 499, cycle: "quarterly", category: "News" }
];
const $ = (id) => document.getElementById(id);
const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function offsetDate(days) {
  const d = new Date(); d.setDate(d.getDate() + days);
  return toISO(d);
}
function toISO(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function parseDate(iso) { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); }
function daysUntil(iso) {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  return Math.round((parseDate(iso) - now) / 86400000);
}
function fmtDate(iso) {
  return parseDate(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function monthlyEq(s) { return s.amount * CYCLES[s.cycle].perMonth; }
function advanceDate(iso, cycle) {
  let d = parseDate(iso);
  do {
    if (cycle === "weekly") d.setDate(d.getDate() + 7);
    else d.setMonth(d.getMonth() + CYCLES[cycle].months);
  } while (daysUntil(toISO(d)) < 0);
  return toISO(d);
}

function sampleData() {
  const mk = (name, amount, cycle, inDays, category, usage, payment) =>
    ({ id: uid() + name, name, amount, cycle, nextDate: offsetDate(inDays), category, usage, payment, status: "active" });
  return [
    mk("StreamBox Video", 649, "monthly", 3, "Entertainment", "weekly", "UPI AutoPay"),
    mk("MusicWave", 149, "monthly", 9, "Music", "daily", "UPI AutoPay"),
    mk("GameArena Pass", 549, "monthly", 2, "Gaming", "forgotten", "Card"),
    mk("GymPro Membership", 1200, "monthly", 6, "Health", "weekly", "UPI AutoPay"),
    mk("DesignSuite", 1675, "monthly", 14, "Work", "daily", "Card"),
    mk("CloudDrive 200GB", 2100, "yearly", 18, "Storage", "weekly", "Card"),
    mk("VPN Shield", 299, "monthly", 21, "Utilities", "forgotten", "Wallet"),
    mk("NewsDaily Plus", 499, "quarterly", 27, "News", "rare", "UPI AutoPay")
  ];
}

let state;
try { state = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { state = null; }
if (!state || !Array.isArray(state.subs)) state = { subs: sampleData(), budget: 5000, sample: true };
let filter = "all", editingId = null;

function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
let toastTimer;
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}
function countUp(el, target, money) {
  const start = performance.now(), dur = 800;
  const from = Number(el.dataset.v || 0);
  function frame(now) {
    const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
    const v = from + (target - from) * e;
    el.textContent = money ? inr(v) : String(Math.round(v));
    if (p < 1) requestAnimationFrame(frame); else el.dataset.v = target;
  }
  requestAnimationFrame(frame);
}

function dueBadge(s) {
  if (s.status === "paused") return '<span class="badge">Paused — paisa nahi katega</span>';
  const d = daysUntil(s.nextDate);
  if (d < 0) return '<span class="badge overdue">' + Math.abs(d) + " din pehle due tha</span>";
  if (d === 0) return '<span class="badge soon">Aaj renewal hai!</span>';
  if (d === 1) return '<span class="badge soon">Kal renewal hai</span>';
  if (d <= 7) return '<span class="badge soon">' + d + " din mein renewal</span>";
  return '<span class="badge ok">' + d + " din baaki</span>";
}

function visibleSubs() {
  const q = $("searchInput").value.trim().toLowerCase();
  let list = state.subs.filter((s) => {
    if (q && !(s.name + " " + s.category).toLowerCase().includes(q)) return false;
    if (filter === "active") return s.status === "active";
    if (filter === "paused") return s.status === "paused";
    if (filter === "soon") return s.status === "active" && daysUntil(s.nextDate) <= 7;
    if (filter === "unused") return s.status === "active" && s.usage === "forgotten";
    return true;
  });
  const sort = $("sortSel").value;
  list.sort((a, b) => sort === "monthly" ? monthlyEq(b) - monthlyEq(a)
    : sort === "amount" ? b.amount - a.amount
    : sort === "name" ? a.name.localeCompare(b.name)
    : a.nextDate.localeCompare(b.nextDate));
  return list;
}

function render() {
  const active = state.subs.filter((s) => s.status === "active");
  const paused = state.subs.length - active.length;
  const monthly = active.reduce((t, s) => t + monthlyEq(s), 0);
  const due30 = active.filter((s) => { const d = daysUntil(s.nextDate); return d >= 0 && d <= 30; });
  countUp($("statMonthly"), monthly, true);
  countUp($("statYearly"), monthly * 12, true);
  countUp($("statActive"), active.length, false);
  $("statPaused").textContent = paused + " paused";
  countUp($("statDue"), due30.reduce((t, s) => t + s.amount, 0), true);
  $("statDueCount").textContent = due30.length + " renewals due";
  $("samplePill").hidden = !state.sample;

  const cap = Math.max(100, Number(state.budget) || 5000);
  if (document.activeElement !== $("budgetCap")) $("budgetCap").value = cap;
  const pct = Math.min(100, Math.round(monthly / cap * 100));
  $("budgetFill").style.width = pct + "%";
  $("budgetFill").classList.toggle("over", monthly > cap);
  $("budgetMeter").setAttribute("aria-valuenow", pct);
  $("budgetText").textContent = inr(monthly) + " / " + inr(cap) + " per mahina (" + pct + "%)";
  $("budgetNote").textContent = monthly > cap
    ? "⚠️ Budget se " + inr(monthly - cap) + " zyada ja raha hai — koi ek plan pause karke dekho."
    : "✅ Budget ke andar ho — " + inr(cap - monthly) + " ki gunjaish baaki hai.";

  const list = visibleSubs();
  $("listMeta").textContent = list.length + " / " + state.subs.length + " plans dikh rahe hain" + (state.sample ? " · sample data" : "");
  $("emptyState").hidden = list.length > 0;
  $("subList").innerHTML = list.map((s, i) => {
    const color = CAT_COLORS[s.category] || CAT_COLORS.Other;
    return '<article class="sub' + (s.status === "paused" ? " paused" : "") + '" style="animation-delay:' + (i * 0.05) + 's">' +
      '<div class="avatar" style="background:' + color + '" aria-hidden="true">' + esc(s.name.trim().charAt(0).toUpperCase() || "↻") + "</div>" +
      '<div class="sub-main"><div class="sub-top"><div><h3>' + esc(s.name) + "</h3>" +
      '<p class="sub-meta">' + esc(s.category) + " · " + esc(s.payment) + " · agli renewal " + fmtDate(s.nextDate) + "</p></div>" +
      '<div class="amount"><b>' + inr(s.amount) + "</b><small>har " + CYCLES[s.cycle].label + " · ≈ " + inr(monthlyEq(s)) + "/mahina</small></div></div>" +
      '<div class="badges">' + dueBadge(s) +
      '<span class="badge' + (s.usage === "forgotten" ? " forgotten" : "") + '">' + USAGE[s.usage] + "</span></div>" +
      '<div class="sub-actions">' +
      (s.status === "active" ? '<button class="btn small" type="button" data-act="renew" data-id="' + s.id + '">Renew ho gaya ✓</button>' : "") +
      '<button class="btn small" type="button" data-act="toggle" data-id="' + s.id + '">' + (s.status === "active" ? "Pause karo" : "Resume karo") + "</button>" +
      '<button class="btn small" type="button" data-act="edit" data-id="' + s.id + '">Edit</button>' +
      '<button class="btn small danger" type="button" data-act="delete" data-id="' + s.id + '">Hatao</button>' +
      "</div></div></article>";
  }).join("");

  const upcoming = active.slice().sort((a, b) => a.nextDate.localeCompare(b.nextDate)).slice(0, 5);
  $("upcomingList").innerHTML = upcoming.length ? upcoming.map((s) => {
    const d = parseDate(s.nextDate);
    return "<li><div class=\"date-box\"><b>" + d.getDate() + "</b><span>" +
      d.toLocaleDateString("en-IN", { month: "short" }) + '</span></div><div class="u-main"><b>' + esc(s.name) +
      "</b><small>" + (daysUntil(s.nextDate) < 0 ? "due ho chuka hai" : daysUntil(s.nextDate) === 0 ? "aaj" : daysUntil(s.nextDate) + " din mein") +
      ' · ' + esc(s.payment) + '</small></div><span class="u-amt">' + inr(s.amount) + "</span></li>";
  }).join("") : '<li><div class="u-main"><b>Koi active renewal nahi</b><small>Naya plan add karo, yahan dikhega.</small></div></li>';

  const forgotten = active.filter((s) => s.usage === "forgotten");
  const saveMonthly = forgotten.reduce((t, s) => t + monthlyEq(s), 0);
  const box = $("savingsBox");
  if (forgotten.length) {
    box.className = "savings warn";
    box.innerHTML = "💡 <b>" + forgotten.length + " plan" + (forgotten.length > 1 ? "s" : "") + "</b> tum bhool chuke ho (" +
      forgotten.map((s) => esc(s.name)).join(", ") + "). Cancel karne se <b>" + inr(saveMonthly) + "/mahina</b> · saal ke <b>" +
      inr(saveMonthly * 12) + "</b> bachenge.";
  } else {
    box.className = "savings";
    box.innerHTML = "✅ <b>Koi bhoola hua plan nahi.</b> Har active subscription use ho raha hai — paisa waste nahi ja raha.";
  }

  const cats = {};
  active.forEach((s) => { cats[s.category] = (cats[s.category] || 0) + monthlyEq(s); });
  const rows = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const max = rows.length ? rows[0][1] : 1;
  $("catBars").innerHTML = rows.length ? rows.map(([c, v]) =>
    '<div class="cat-row"><span>' + esc(c) + '</span><span class="bar"><i style="width:' + Math.round(v / max * 100) +
    "%;background:" + (CAT_COLORS[c] || CAT_COLORS.Other) + '"></i></span><b>' + inr(v) + "</b></div>").join("")
    : '<p class="panel-sub">Active plan add karte hi category kharcha yahan dikhega.</p>';
}

function resetForm() {
  editingId = null;
  $("subForm").reset();
  $("fDate").value = offsetDate(30);
  $("formTitle").textContent = "Naya subscription";
  $("saveBtn").textContent = "+ Add karo";
  $("cancelEditBtn").hidden = true;
  $("formError").hidden = true;
}

$("subForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("fName").value.trim();
  const amount = Number($("fAmount").value);
  const nextDate = $("fDate").value;
  const err = $("formError");
  if (!name || !(amount > 0) || !nextDate) {
    err.textContent = "Naam, sahi amount aur renewal date — teeno chahiye.";
    err.hidden = false; return;
  }
  err.hidden = true;
  const data = { name, amount, cycle: $("fCycle").value, nextDate,
    category: $("fCategory").value, usage: $("fUsage").value, payment: $("fPayment").value };
  if (editingId) {
    const s = state.subs.find((x) => x.id === editingId);
    if (s) Object.assign(s, data);
    toast("✅ " + name + " update ho gaya");
  } else {
    if (state.sample) { state.subs = []; state.sample = false; }
    state.subs.push(Object.assign({ id: uid(), status: "active" }, data));
    toast("🎉 " + name + " add ho gaya — renewal " + fmtDate(nextDate));
  }
  save(); resetForm(); render();
});
$("cancelEditBtn").addEventListener("click", resetForm);

$("subList").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-act]"); if (!btn) return;
  const s = state.subs.find((x) => x.id === btn.dataset.id); if (!s) return;
  const act = btn.dataset.act;
  if (act === "delete") {
    if (!confirm(s.name + " hata dein?")) return;
    state.subs = state.subs.filter((x) => x.id !== s.id);
    toast("🗑️ " + s.name + " hat gaya");
  } else if (act === "toggle") {
    s.status = s.status === "active" ? "paused" : "active";
    toast(s.status === "paused" ? "⏸️ " + s.name + " pause ho gaya" : "▶️ " + s.name + " resume ho gaya");
  } else if (act === "renew") {
    s.nextDate = advanceDate(s.nextDate, s.cycle);
    toast("✓ " + s.name + " ki agli renewal: " + fmtDate(s.nextDate));
  } else if (act === "edit") {
    editingId = s.id;
    $("fName").value = s.name; $("fAmount").value = s.amount; $("fCycle").value = s.cycle;
    $("fDate").value = s.nextDate; $("fCategory").value = s.category;
    $("fUsage").value = s.usage; $("fPayment").value = s.payment;
    $("formTitle").textContent = s.name + " edit karo";
    $("saveBtn").textContent = "Save karo";
    $("cancelEditBtn").hidden = false;
    $("fName").focus();
    document.querySelector(".side").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  save(); render();
});

document.querySelectorAll(".chip").forEach((chip) => chip.addEventListener("click", () => {
  filter = chip.dataset.filter;
  document.querySelectorAll(".chip").forEach((c) => {
    c.classList.toggle("on", c === chip);
    c.setAttribute("aria-pressed", c === chip ? "true" : "false");
  });
  render();
}));
$("searchInput").addEventListener("input", render);
$("sortSel").addEventListener("change", render);
$("budgetCap").addEventListener("change", () => {
  state.budget = Math.max(100, Number($("budgetCap").value) || 5000);
  save(); render();
});
$("emptyAddBtn").addEventListener("click", () => { $("fName").focus(); window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }); });
$("sampleBtn").addEventListener("click", () => {
  if (!confirm("Sample data wapas layein? Tumhare plans hat jayenge.")) return;
  state.subs = sampleData(); state.sample = true; save(); resetForm(); render();
  toast("↻ Sample data wapas aa gaya");
});
$("clearBtn").addEventListener("click", () => {
  if (!confirm("Saare subscriptions clear kar dein?")) return;
  state.subs = []; state.sample = false; save(); resetForm(); render();
  toast("Sab clear — fresh shuruaat");
});

$("presetRow").innerHTML = PRESETS.map((p, i) =>
  '<button class="preset" type="button" data-preset="' + i + '">' + esc(p.name) + " · " + inr(p.amount) + "</button>").join("");
$("presetRow").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-preset]"); if (!btn) return;
  const p = PRESETS[Number(btn.dataset.preset)];
  editingId = null; $("cancelEditBtn").hidden = true;
  $("formTitle").textContent = "Naya subscription"; $("saveBtn").textContent = "+ Add karo";
  $("fName").value = p.name; $("fAmount").value = p.amount;
  $("fCycle").value = p.cycle; $("fCategory").value = p.category;
  $("fDate").focus();
  toast("✏️ " + p.name + " bhara gaya — date check karke Add karo");
});

$("copyBtn").addEventListener("click", async () => {
  const active = state.subs.filter((s) => s.status === "active");
  const monthly = active.reduce((t, s) => t + monthlyEq(s), 0);
  const lines = ["↻ Renewly — Subscription summary",
    "Monthly burn: " + inr(monthly) + " · Yearly: " + inr(monthly * 12) + " · Active: " + active.length, ""];
  active.slice().sort((a, b) => a.nextDate.localeCompare(b.nextDate)).forEach((s) =>
    lines.push("• " + s.name + " — " + inr(s.amount) + "/" + CYCLES[s.cycle].label + " · renewal " + fmtDate(s.nextDate)));
  const text = lines.join("\n");
  try { await navigator.clipboard.writeText(text); toast("📋 Summary copy ho gaya"); }
  catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand("copy"); ta.remove();
    toast("📋 Summary copy ho gaya");
  }
});
$("csvBtn").addEventListener("click", () => {
  const rows = [["Name", "Amount", "Cycle", "Monthly equivalent", "Next renewal", "Category", "Usage", "Payment", "Status"]];
  state.subs.forEach((s) => rows.push([s.name, s.amount, s.cycle, Math.round(monthlyEq(s)), s.nextDate, s.category, USAGE[s.usage], s.payment, s.status]));
  const csv = rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "renewly-subscriptions.csv"; a.click();
  URL.revokeObjectURL(a.href);
  toast("⬇️ CSV download ho gaya");
});

resetForm();
render();
