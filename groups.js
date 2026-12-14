// Tab Groups — a list of assignments, each with its saved tabs.
// All data is kept in this browser's localStorage.

const DATA_KEY = "tabGroupsData";
const TIP_KEY = "tabGroupsPopupTipSeen";
const OLD_KEY = "tabGroups"; // data from the first version of the site

let data = load();

/* ---------- Storage ---------- */

function load() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(DATA_KEY)); } catch { /* ignore */ }
  if (saved && (Array.isArray(saved.assignments) || Array.isArray(saved.classes))) {
    return upgrade(saved);
  }

  const fresh = { assignments: [], tabsSaved: 0, hadGroups: false };

  // Bring over groups saved by the first version of the site, if any.
  try {
    const old = JSON.parse(localStorage.getItem(OLD_KEY));
    if (Array.isArray(old) && old.length) {
      fresh.assignments = old.map(g => ({
        id: uid(), name: g.name, label: "", due: null,
        links: (g.links || []).map(url => ({ id: uid(), url, name: linkInfo(url).type })),
      }));
      fresh.tabsSaved = old.reduce((n, g) => n + (g.links || []).length, 0);
      fresh.hadGroups = true;
    }
  } catch { /* ignore */ }

  return fresh;
}

// Older versions grouped assignments under classes. Flatten them into one list,
// keeping each class name as the assignment's label.
function upgrade(saved) {
  let assignments = Array.isArray(saved.assignments) ? saved.assignments : [];
  if (Array.isArray(saved.classes)) {
    saved.classes.forEach(c => (c.groups || []).forEach(g => {
      assignments.push({ ...g, label: c.name === "My saved groups" ? "" : c.name });
    }));
  }
  assignments = assignments.map(a => ({
    id: a.id || uid(), name: a.name, label: a.label || "", due: a.due || null, links: a.links || [],
  }));
  return { assignments, tabsSaved: saved.tabsSaved || 0, hadGroups: !!saved.hadGroups };
}

function save() {
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---------- Dates ---------- */

// Whole days from today until a "YYYY-MM-DD" date (negative = overdue).
function daysUntil(due) {
  if (!due) return null;
  const [y, m, d] = due.split("-").map(Number);
  const now = new Date();
  const a = Date.UTC(y, m - 1, d);
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86400000);
}

function dueStatus(due) {
  const n = daysUntil(due);
  if (n === null) return "";
  if (n < 0) return "overdue";
  if (n === 0) return "today";
  return "";
}

function dueLabel(due) {
  const n = daysUntil(due);
  if (n === null) return "No due date";
  const [y, m, d] = due.split("-").map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  if (n < 0) return `Overdue (${date})`;
  if (n === 0) return "Due today";
  if (n === 1) return `Due tomorrow (${date})`;
  return `Due ${date}`;
}

function byDueDate(a, b) {
  if (!a.due && !b.due) return 0;
  if (!a.due) return 1;
  if (!b.due) return -1;
  return a.due.localeCompare(b.due);
}

/* ---------- Links ---------- */

function normalizeUrl(raw) {
  let url = raw.trim();
  if (!url || /\s/.test(url)) return null;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  try {
    const u = new URL(url);
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return u.href;
  } catch { return null; }
}

function linkInfo(url) {
  let u;
  try { u = new URL(url); } catch { return { type: "Link", icon: "favicon", domain: "" }; }
  const host = u.hostname.replace(/^www\./, "");
  const path = u.pathname;

  if (host === "docs.google.com" && path.startsWith("/document")) return { type: "Google Docs", icon: "docs" };
  if (host === "docs.google.com" && path.startsWith("/presentation")) return { type: "Google Slides", icon: "slides" };
  if (host === "docs.google.com" && path.startsWith("/spreadsheets")) return { type: "Google Sheets", icon: "sheets" };
  if (host === "drive.google.com") return { type: "Google Drive", icon: "drive" };
  if (host === "github.com" || host.endsWith(".github.com")) return { type: "GitHub", icon: "github" };
  if (host.endsWith("instructure.com") || host.includes("canvas")) return { type: "Canvas", icon: "canvas" };
  if (host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtu.be") return { type: "YouTube", icon: "youtube" };
  return { type: host, icon: "favicon", domain: host };
}

// Simple colored icons drawn inline, so they always load.
const ICONS = {
  docs: `<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#4285F4"/><rect x="11" y="8" width="18" height="24" rx="2" fill="#fff"/><rect x="14" y="14" width="12" height="2" fill="#4285F4"/><rect x="14" y="19" width="12" height="2" fill="#4285F4"/><rect x="14" y="24" width="8" height="2" fill="#4285F4"/></svg>`,
  slides: `<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#F4B400"/><rect x="11" y="8" width="18" height="24" rx="2" fill="#fff"/><rect x="14" y="15" width="12" height="9" rx="1" fill="#F4B400"/></svg>`,
  sheets: `<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#0F9D58"/><rect x="11" y="8" width="18" height="24" rx="2" fill="#fff"/><rect x="14" y="13" width="12" height="13" fill="#0F9D58"/><rect x="19.5" y="13" width="1" height="13" fill="#fff"/><rect x="14" y="17" width="12" height="1" fill="#fff"/><rect x="14" y="21.5" width="12" height="1" fill="#fff"/></svg>`,
  drive: `<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#fff" stroke="#dde1e7"/><path d="M15 9h10l9 16h-10z" fill="#FBBC04"/><path d="M15 9l-9 16 5 8 9-16z" fill="#0F9D58"/><path d="M11 33h18l5-8H16z" fill="#4285F4"/></svg>`,
  github: `<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#24292F"/><text x="20" y="26" text-anchor="middle" font-family="system-ui, sans-serif" font-size="15" font-weight="700" fill="#fff">GH</text></svg>`,
  canvas: `<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#E72429"/><circle cx="20" cy="20" r="10" fill="none" stroke="#fff" stroke-width="3"/><circle cx="20" cy="20" r="3" fill="#fff"/></svg>`,
  youtube: `<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#FF0000"/><path d="M16 13l12 7-12 7z" fill="#fff"/></svg>`,
};

function logoFor(info) {
  const box = el("div", { className: "logo" });
  if (ICONS[info.icon]) {
    box.innerHTML = ICONS[info.icon];
  } else {
    const img = el("img", {
      src: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(info.domain)}&sz=64`,
      alt: "",
    });
    img.onerror = () => { box.textContent = "🌐"; };
    box.append(img);
  }
  return box;
}

function openTabs(urls) {
  urls.forEach(url => window.open(url, "_blank", "noopener"));
}

/* ---------- Helpers ---------- */

// Show a Yes / Cancel dialog. Resolves to true only when Yes is clicked.
function askYesCancel(message) {
  const dialog = document.getElementById("confirm-dialog");
  document.getElementById("confirm-message").textContent = message;
  return new Promise(resolve => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "yes"), { once: true });
    dialog.returnValue = "";
    dialog.showModal();
    document.getElementById("confirm-cancel").focus(); // safe default
  });
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function button(text, onClick, className = "") {
  const b = el("button", { type: "button", textContent: text, className });
  b.onclick = onClick;
  return b;
}

/* ---------- Rendering ---------- */

function render() {
  renderSummary();
  renderAssignments();
  document.getElementById("celebrate").hidden = !(data.hadGroups && data.assignments.length === 0);
}

function renderSummary() {
  const list = document.getElementById("week-list");
  list.replaceChildren();

  const upcoming = data.assignments
    .filter(a => {
      const n = daysUntil(a.due);
      return n !== null && n <= 7;
    })
    .sort(byDueDate);

  if (upcoming.length === 0) {
    list.append(el("li", { className: "muted", textContent: "Nothing due in the next 7 days." }));
  }
  upcoming.forEach(a => {
    list.append(el("li", { className: dueStatus(a.due) },
      el("span", {}, el("strong", { textContent: a.name }), a.label ? ` · ${a.label}` : ""),
      el("span", { className: "when", textContent: dueLabel(a.due) })));
  });

  document.getElementById("tabs-saved").textContent = data.tabsSaved;
}

function renderAssignments() {
  const container = document.getElementById("assignments");
  container.replaceChildren();

  if (data.assignments.length === 0 && !data.hadGroups) {
    container.append(el("p", { className: "muted empty-list", textContent: "No assignments yet. Click \"+ Add assignment\" to start." }));
  }
  [...data.assignments].sort(byDueDate).forEach(a => container.append(renderAssignment(a)));

  // Fades need real sizes, so update them once the page is laid out.
  requestAnimationFrame(() => document.querySelectorAll(".strip-wrap").forEach(updateFade));
}

function renderAssignment(assignment) {
  const card = el("article", { className: "group " + dueStatus(assignment.due) });

  const head = el("div", { className: "group-head" }, el("h3", { textContent: assignment.name }));
  if (assignment.label) head.append(el("span", { className: "label-pill", textContent: assignment.label }));
  head.append(el("span", { className: "due", textContent: dueLabel(assignment.due) }));
  card.append(head);

  // Horizontal strip of tab cards.
  const strip = el("div", { className: "strip" });
  if (assignment.links.length === 0) {
    strip.append(el("div", { className: "empty-strip", textContent: "No tabs saved yet." }));
  }
  assignment.links.forEach(link => strip.append(renderTab(assignment, link)));
  const wrap = el("div", { className: "strip-wrap" }, strip);
  strip.addEventListener("scroll", () => updateFade(wrap));
  card.append(wrap);

  // Paste box: open when there are no tabs yet, or after "+ Add more tabs".
  if (assignment.links.length === 0 || pasteOpen.has(assignment.id)) {
    const pasteId = "paste-" + assignment.id;
    const paste = el("textarea", { id: pasteId, placeholder: "Paste links here, one per line" });
    const actions = el("div", { className: "row" },
      button("Done", () => saveLinks(assignment, paste.value)));
    if (assignment.links.length > 0) {
      actions.append(button("Cancel", () => { pasteOpen.delete(assignment.id); render(); }, "link-quiet"));
    }
    card.append(el("div", { className: "add-links" },
      el("label", { className: "small", htmlFor: pasteId, textContent: "Add tabs" }),
      paste, actions));
  } else {
    card.append(button("+ Add more tabs", () => {
      pasteOpen.add(assignment.id);
      render();
      document.getElementById("paste-" + assignment.id)?.focus();
    }, "add-more"));
  }

  const openBtn = button("Open all tabs", () => openTabs(assignment.links.map(l => l.url)));
  openBtn.disabled = assignment.links.length === 0;
  card.append(el("div", { className: "group-actions" },
    openBtn,
    el("span", { className: "spacer" }),
    button("Assignment done ✓", async () => {
      if (await askYesCancel("Mark this assignment as complete? Its saved tabs will be removed.")) {
        data.assignments = data.assignments.filter(a => a !== assignment);
        pasteOpen.delete(assignment.id);
        save(); render();
      }
    }, "secondary")));

  return card;
}

function renderTab(assignment, link) {
  const info = linkInfo(link.url);
  const tab = el("div", { className: "tab" });

  tab.append(el("a", { href: link.url, target: "_blank", rel: "noopener", title: link.url },
    logoFor(info),
    el("div", { className: "type", textContent: info.type }),
    el("div", { className: "name", textContent: link.name })));

  const rename = button("✎", () => {
    const name = prompt("Rename this tab:", link.name);
    if (name === null) return;
    link.name = name.trim() || linkInfo(link.url).type;
    save(); render();
  });
  rename.title = "Rename";

  const remove = button("✕", () => {
    if (confirm(`Remove "${link.name}"?`)) {
      assignment.links = assignment.links.filter(l => l !== link);
      data.tabsSaved = Math.max(0, data.tabsSaved - 1);
      save(); render();
    }
  });
  remove.title = "Delete";

  tab.append(el("div", { className: "tab-tools" }, rename, remove));
  return tab;
}

function updateFade(wrap) {
  const strip = wrap.querySelector(".strip");
  wrap.classList.toggle("more", strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 2);
}

/* ---------- Adding assignments and links ---------- */

const addForm = document.getElementById("add-assignment-form");

function showAddForm(show) {
  addForm.hidden = !show;
  if (show) {
    addForm.reset();
    document.getElementById("a-name").focus();
  }
}

addForm.onsubmit = e => {
  e.preventDefault();
  data.assignments.push({
    id: uid(),
    name: document.getElementById("a-name").value.trim(),
    label: document.getElementById("a-label").value.trim(),
    due: document.getElementById("a-due").value,
    links: [],
  });
  data.hadGroups = true;
  showAddForm(false);
  save(); render();
};

// Assignments whose paste box was opened with "+ Add more tabs".
const pasteOpen = new Set();

// Save pasted links straight into the assignment as tab cards.
// Blank lines and duplicates are ignored; each card's logo and type label
// come from linkInfo(), which runs every time the cards are drawn.
function saveLinks(assignment, text) {
  const seen = new Set(assignment.links.map(l => l.url));
  const invalid = [];
  let added = 0;

  for (const line of text.split(/\r?\n/).map(s => s.trim()).filter(Boolean)) {
    const url = normalizeUrl(line);
    if (!url) { invalid.push(line); continue; }
    if (seen.has(url)) continue;
    seen.add(url);
    assignment.links.push({ id: uid(), url, name: linkInfo(url).type });
    added++;
  }

  data.tabsSaved += added;
  pasteOpen.delete(assignment.id);
  save(); render();
  if (invalid.length) alert("These lines weren't links, so they were skipped:\n" + invalid.join("\n"));
}

/* ---------- Export / Import ---------- */

function exportData() {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = el("a", { href: URL.createObjectURL(blob), download: `tab-groups-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Rebuild imported data field by field, so a bad file can't break the page.
// Files exported by the older class-based version are accepted too.
function cleanImport(raw) {
  if (!raw || !(Array.isArray(raw.assignments) || Array.isArray(raw.classes))) throw new Error("not a Tab Groups file");
  const str = v => (typeof v === "string" ? v : "");
  const source = Array.isArray(raw.assignments)
    ? raw.assignments
    : raw.classes.flatMap(c => (Array.isArray(c.groups) ? c.groups : []).map(g => ({ ...g, label: c.name })));

  const assignments = source.map(a => ({
    id: uid(),
    name: str(a.name) || "Untitled",
    label: str(a.label).slice(0, 30),
    due: /^\d{4}-\d{2}-\d{2}$/.test(a.due) ? a.due : null,
    links: (Array.isArray(a.links) ? a.links : [])
      .map(l => ({ url: normalizeUrl(str(l.url)), name: str(l.name) }))
      .filter(l => l.url)
      .map(l => ({ id: uid(), url: l.url, name: l.name || linkInfo(l.url).type })),
  }));
  const count = assignments.reduce((n, a) => n + a.links.length, 0);
  return {
    assignments,
    tabsSaved: Number.isFinite(raw.tabsSaved) && raw.tabsSaved >= 0 ? Math.floor(raw.tabsSaved) : count,
    hadGroups: !!raw.hadGroups || assignments.length > 0,
  };
}

async function importData(file) {
  let imported;
  try {
    imported = cleanImport(JSON.parse(await file.text()));
  } catch {
    alert("Sorry, that file couldn't be imported. Choose a .json file made with the Export button.");
    return;
  }
  const n = imported.assignments.length;
  if (!confirm(`Import ${n} assignment${n === 1 ? "" : "s"}? This replaces everything currently on this page.`)) return;
  data = imported;
  pasteOpen.clear();
  save(); render();
}

/* ---------- Page setup ---------- */

document.getElementById("add-assignment-btn").onclick = () => showAddForm(addForm.hidden);
document.getElementById("add-cancel").onclick = () => showAddForm(false);

document.getElementById("export-btn").onclick = exportData;
const importFile = document.getElementById("import-file");
document.getElementById("import-btn").onclick = () => importFile.click();
importFile.onchange = () => {
  if (importFile.files[0]) importData(importFile.files[0]);
  importFile.value = "";
};

const tip = document.getElementById("tip");
tip.hidden = localStorage.getItem(TIP_KEY) === "1";
document.getElementById("tip-dismiss").onclick = () => {
  localStorage.setItem(TIP_KEY, "1");
  tip.hidden = true;
};

window.addEventListener("resize", () => document.querySelectorAll(".strip-wrap").forEach(updateFade));

save(); // store any upgrade from an older version
render();
