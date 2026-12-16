// Tab Groups — a list of tab groups (stored as "assignments"), each with its saved tabs.
// All data is kept in this browser's localStorage.

const DATA_KEY = "tabGroupsData";
const BANNER_KEY = "tabGroupsPopupBannerDismissed";
const OLD_TIP_KEY = "tabGroupsPopupTipSeen"; // the earlier tip banner, now replaced
const OLD_KEY = "tabGroups"; // data from the first version of the site

// Card colors to pick from, matching the site palette.
const SWATCHES = [
  { name: "Rose", value: "#D3698B" },
  { name: "Lavender", value: "#A796C4" },
  { name: "Blush pink", value: "#FCDAE6" },
  { name: "Deep plum", value: "#4A3B5C" },
  { name: "Sage green", value: "#A8C3A0" },
  { name: "Soft peach", value: "#F6C9A8" },
];
const DEFAULT_COLOR = SWATCHES[0].value;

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
        id: uid(), name: g.name, label: "", due: null, color: DEFAULT_COLOR,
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
    id: a.id || uid(), name: a.name, label: a.label || "", due: a.due || null,
    color: validColor(a.color) || DEFAULT_COLOR, links: a.links || [],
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

/* ---------- Colors ---------- */

function validColor(c) {
  return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c.toUpperCase() : null;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// White text on dark colors, deep plum text on light ones: whichever reads better.
function textOn(bg) {
  return contrast(bg, "#FFFFFF") >= contrast(bg, "#4A3B5C") ? "#FFFFFF" : "#4A3B5C";
}

// A slightly darker shade of a color, used for the card's top stripe.
function darker(hex, amount = 0.18) {
  const c = [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount)));
  return "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
}

// Round swatches plus a "custom" color picker. Returns the element and a way to read the choice.
let pickerCount = 0;
function colorPicker(initial = DEFAULT_COLOR) {
  const name = "color-" + ++pickerCount;
  const start = validColor(initial) || DEFAULT_COLOR;
  const isPreset = SWATCHES.some(s => s.value === start);
  const box = el("div", { className: "swatches", role: "radiogroup", ariaLabel: "Color" });

  SWATCHES.forEach(sw => {
    const radio = el("input", { type: "radio", name, value: sw.value, checked: sw.value === start, className: "sr-only" });
    const dot = el("span", { className: "swatch" });
    dot.style.background = sw.value;
    box.append(el("label", { className: "swatch-option", title: sw.name }, radio, dot,
      el("span", { className: "sr-only", textContent: sw.name })));
  });

  const customRadio = el("input", { type: "radio", name, value: "custom", checked: !isPreset, className: "sr-only" });
  const customInput = el("input", { type: "color", value: start.toLowerCase(), className: "custom-color", title: "Pick a custom color" });
  customInput.oninput = () => { customRadio.checked = true; };
  box.append(el("label", { className: "swatch-option custom", title: "Custom color" },
    customRadio, customInput, el("span", { className: "custom-text", textContent: "Custom" })));

  return {
    el: box,
    get value() {
      const picked = box.querySelector(`input[name="${name}"]:checked`);
      if (!picked || picked.value === "custom") return validColor(customInput.value) || DEFAULT_COLOR;
      return picked.value;
    },
  };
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

// Open each link in a new tab. window.open returns null when the browser
// blocks the pop-up, so count those and show the banner if any were blocked.
// ("noopener" isn't passed because it makes window.open always return null;
// the new tab's link back to this page is cut right after opening instead.)
function openTabs(urls) {
  let blocked = 0;
  for (const url of urls) {
    const tab = window.open(url, "_blank");
    if (!tab) { blocked++; continue; }
    try { tab.opener = null; } catch { /* ignore */ }
  }
  if (blocked) {
    showBanner("Some tabs were blocked — please allow pop-ups for this site and try again.", true);
  }
}

/* ---------- Helpers ---------- */

// Show a confirm / Cancel dialog with a question and a smaller line under it.
// Resolves to true only when the confirm button is clicked.
function askYesCancel(message, detail = "", yesLabel = "Yes") {
  const dialog = document.getElementById("confirm-dialog");
  document.getElementById("confirm-message").textContent = message;
  const detailEl = document.getElementById("confirm-detail");
  detailEl.textContent = detail;
  detailEl.hidden = !detail;
  document.getElementById("confirm-yes").textContent = yesLabel;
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
  // Each row shows its tab group's color, the same way the card does:
  // a dot in the card's color and a left edge in its darker stripe shade.
  upcoming.forEach(a => {
    const color = a.color || DEFAULT_COLOR;
    const item = el("li", { className: dueStatus(a.due) },
      el("span", { className: "dot", ariaHidden: "true" }),
      el("span", {}, el("strong", { textContent: a.name }), a.label ? ` · ${a.label}` : ""),
      el("span", { className: "when", textContent: dueLabel(a.due) }));
    item.style.setProperty("--item-color", color);
    item.style.setProperty("--item-stripe", darker(color));
    list.append(item);
  });

  document.getElementById("tabs-saved").textContent = data.tabsSaved;
}

function renderAssignments() {
  const container = document.getElementById("assignments");
  container.replaceChildren();

  if (data.assignments.length === 0 && !data.hadGroups) {
    container.append(el("p", { className: "muted empty-list", textContent: "No tab groups yet. Click \"+ Add tab group\" to start." }));
  }
  [...data.assignments].sort(byDueDate).forEach(a => container.append(renderAssignment(a)));

  // Fades need real sizes, so update them once the page is laid out.
  requestAnimationFrame(() => document.querySelectorAll(".strip-wrap").forEach(updateFade));
}

function renderAssignment(assignment) {
  const color = assignment.color || DEFAULT_COLOR;
  const card = el("article", { className: "group " + dueStatus(assignment.due) });
  card.style.setProperty("--group-color", color);
  card.style.setProperty("--group-stripe", darker(color));
  card.style.setProperty("--group-text", textOn(color));

  if (editing === assignment.id) {
    card.append(renderEditForm(assignment));
  } else {
    const edit = button("✏️", () => { editing = assignment.id; render(); }, "edit-btn");
    edit.title = "Edit tab group";
    edit.ariaLabel = "Edit " + assignment.name;
    const head = el("div", { className: "group-head" }, el("h3", { textContent: assignment.name }));
    if (assignment.label) head.append(el("span", { className: "label-pill", textContent: assignment.label }));
    head.append(el("span", { className: "due", textContent: dueLabel(assignment.due) }), el("span", { className: "spacer" }), edit);
    card.append(head);
  }

  const body = el("div", { className: "group-body" });
  card.append(body);

  // Horizontal strip of tab cards.
  const strip = el("div", { className: "strip" });
  if (assignment.links.length === 0) {
    strip.append(el("div", { className: "empty-strip", textContent: "No tabs saved yet." }));
  }
  assignment.links.forEach(link => strip.append(renderTab(assignment, link)));
  const wrap = el("div", { className: "strip-wrap" }, strip);
  strip.addEventListener("scroll", () => updateFade(wrap));
  body.append(wrap);

  // Paste box: open when there are no tabs yet, or after "+ Add more tabs".
  if (assignment.links.length === 0 || pasteOpen.has(assignment.id)) {
    const pasteId = "paste-" + assignment.id;
    const paste = el("textarea", { id: pasteId, placeholder: "Paste links here, one per line" });
    const actions = el("div", { className: "row" },
      button("Done", () => saveLinks(assignment, paste.value)));
    if (assignment.links.length > 0) {
      actions.append(button("Cancel", () => { pasteOpen.delete(assignment.id); render(); }, "link-quiet"));
    }
    body.append(el("div", { className: "add-links" },
      el("label", { className: "small", htmlFor: pasteId, textContent: "Add tabs" }),
      paste, actions));
  } else {
    body.append(button("+ Add more tabs", () => {
      pasteOpen.add(assignment.id);
      render();
      document.getElementById("paste-" + assignment.id)?.focus();
    }, "add-more"));
  }

  const openBtn = button("Open all tabs", () => openTabs(assignment.links.map(l => l.url)));
  openBtn.disabled = assignment.links.length === 0;
  body.append(el("div", { className: "group-actions" },
    openBtn,
    el("span", { className: "spacer" }),
    button("Tab group done ✓", async () => {
      if (await askYesCancel("Done with these tabs?", "This tab group and its saved links will be removed.", "Yes, I'm done")) {
        data.assignments = data.assignments.filter(a => a !== assignment);
        pasteOpen.delete(assignment.id);
        save(); render();
      }
    }, "secondary")));

  return card;
}

// The tab group whose edit form is open, if any.
let editing = null;

function renderEditForm(assignment) {
  const id = assignment.id;
  const name = el("input", { type: "text", id: "edit-name-" + id, value: assignment.name, required: true });
  const due = el("input", { type: "date", id: "edit-due-" + id, value: assignment.due || "", required: true });
  const label = el("input", { type: "text", id: "edit-label-" + id, value: assignment.label || "", maxLength: 30, placeholder: "e.g. BMIS 235" });
  const picker = colorPicker(assignment.color);

  const field = (input, text, wide) => el("div", { className: "field" + (wide ? " field-wide" : "") },
    el("label", { className: "small", htmlFor: input.id, textContent: text }), input);

  const form = el("form", { className: "edit-form" },
    el("div", { className: "fields" }, field(name, "Tab group name", true), field(due, "Due date"), field(label, "Class (optional)")),
    el("div", { className: "field" }, el("span", { className: "small", textContent: "Color" }), picker.el),
    el("div", { className: "row" },
      el("button", { type: "submit", textContent: "Save" }),
      button("Cancel", () => { editing = null; render(); }, "link-quiet")));

  form.onsubmit = e => {
    e.preventDefault();
    assignment.name = name.value.trim() || assignment.name;
    assignment.due = due.value || assignment.due;
    assignment.label = label.value.trim();
    assignment.color = picker.value;
    editing = null;
    save(); render();
  };
  requestAnimationFrame(() => name.focus());
  return form;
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
let addPicker = null;

function showAddForm(show) {
  addForm.hidden = !show;
  if (show) {
    addForm.reset();
    addPicker = colorPicker(DEFAULT_COLOR); // starts on rose each time
    document.getElementById("a-color").replaceChildren(addPicker.el);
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
    color: addPicker ? addPicker.value : DEFAULT_COLOR,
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

/* ---------- Demo tab groups ---------- */

// Example tab groups for the presentation demo. Exactly these links, nothing else.
const DEMO_GROUPS = [
  {
    name: "BMIS Final Project", label: "BMIS 235", due: "2026-12-14", color: "#A796C4",
    links: [
      ["https://canvas.gonzaga.edu/courses/31329/assignments/396023", "Final project assignment"],
      ["https://canvas.gonzaga.edu/courses/31329/assignments/368961?module_item_id=1541096", "Canvas module"],
      ["https://github.com/bhashani007/bmis235-finalproject/tree/main", "My GitHub repo"],
      ["https://correia27.pages.dev/teaching/bmis235-final/", "Project instructions"],
      ["https://bmis235-finalproject.bhashani.workers.dev/", "My live site"],
    ],
  },
  {
    name: "Accounting Final Project", label: "ACCT 260", due: "2026-12-16", color: "#FCDAE6",
    links: [
      ["https://canvas.gonzaga.edu/courses/32913/files/8287365?module_item_id=1617303", "Project file"],
      ["https://canvas.gonzaga.edu/courses/32913/assignments/syllabus", "Syllabus"],
      ["https://www.sec.gov/Archives/edgar/data/27419/000002741925000018/tgt-20250201.htm", "Target 10-K"],
      ["https://stock.walmart.com/sec-filings/all-sec-filings/content/0000104169-25-000059/0000104169-25-000059.pdf", "Walmart 10-K"],
    ],
  },
  {
    name: "Marketing Report", label: "MKTG 330", due: "2026-12-14", color: "#D3698B",
    links: [
      ["https://canvas.gonzaga.edu/courses/30570/assignments/386845", "Report assignment"],
      ["https://canvas.gonzaga.edu/courses/30570/assignments/387739", "Canvas assignment"],
      ["https://docs.google.com/document/", "Report draft"],
      ["https://docs.google.com/presentation/", "Presentation slides"],
      ["https://docs.google.com/document/", "Notes"],
    ],
  },
];

// Add the demo groups next to any existing ones. A demo group that is already
// on the page (same name and class) is skipped, so clicking twice adds no copies.
function loadDemo() {
  const has = (g) => data.assignments.some(a => a.name === g.name && a.label === g.label);
  const toAdd = DEMO_GROUPS.filter(g => !has(g));

  toAdd.forEach(g => {
    data.assignments.push({
      id: uid(), name: g.name, label: g.label, due: g.due, color: g.color,
      links: g.links.map(([url, name]) => ({ id: uid(), url, name })),
    });
    data.tabsSaved += g.links.length;
  });
  if (toAdd.length) {
    data.hadGroups = true;
    save(); render();
  }
  showStatus(toAdd.length ? "Demo tab groups loaded ✨" : "Demo tab groups are already loaded ✨");
}

let statusTimer = null;
function showStatus(text) {
  const status = document.getElementById("demo-status");
  status.textContent = text;
  status.hidden = false;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { status.hidden = true; }, 4000);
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
    color: validColor(a.color) || DEFAULT_COLOR,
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
  if (!confirm(`Import ${n} tab group${n === 1 ? "" : "s"}? This replaces everything currently on this page.`)) return;
  data = imported;
  pasteOpen.clear();
  editing = null;
  save(); render();
}

/* ---------- Page setup ---------- */

document.getElementById("add-assignment-btn").onclick = () => showAddForm(addForm.hidden);
document.getElementById("add-cancel").onclick = () => showAddForm(false);

document.getElementById("export-btn").onclick = exportData;
document.getElementById("demo-btn").onclick = loadDemo;
const importFile = document.getElementById("import-file");
document.getElementById("import-btn").onclick = () => importFile.click();
importFile.onchange = () => {
  if (importFile.files[0]) importData(importFile.files[0]);
  importFile.value = "";
};

// Pop-up banner: shown until "Got it" is clicked, and again whenever tabs are blocked.
const banner = document.getElementById("popup-banner");

function showBanner(text, blocked = false) {
  document.getElementById("popup-banner-text").textContent = text;
  banner.classList.toggle("blocked", blocked);
  banner.hidden = false;
  if (blocked) banner.scrollIntoView({ behavior: "smooth", block: "center" });
}

document.getElementById("popup-banner-dismiss").onclick = () => {
  localStorage.setItem(BANNER_KEY, "1");
  banner.hidden = true;
};

localStorage.removeItem(OLD_TIP_KEY);
if (localStorage.getItem(BANNER_KEY) !== "1") {
  showBanner("✨ Before you start: allow pop-ups for this site so 'Open all tabs' can open all your links. In Chrome, click the pop-up icon at the right side of the address bar and choose 'Always allow.'");
}

window.addEventListener("resize", () => document.querySelectorAll(".strip-wrap").forEach(updateFade));

save(); // store any upgrade from an older version
render();
