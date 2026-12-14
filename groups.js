// Tab Groups — all data is kept in this browser's localStorage.

const DATA_KEY = "tabGroupsData";
const TIP_KEY = "tabGroupsPopupTipSeen";
const OLD_KEY = "tabGroups"; // data from the first version of the site

let data = load();

/* ---------- Storage ---------- */

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(DATA_KEY));
    if (saved && Array.isArray(saved.classes)) return saved;
  } catch { /* fall through */ }

  const fresh = { classes: [], tabsSaved: 0, hadGroups: false };

  // Bring over groups saved by the first version of the site, if any.
  try {
    const old = JSON.parse(localStorage.getItem(OLD_KEY));
    if (Array.isArray(old) && old.length) {
      fresh.classes.push({
        id: uid(), name: "My saved groups", color: "#1f3a5f", paused: false,
        groups: old.map(g => ({
          id: uid(), name: g.name, due: null, note: "",
          links: (g.links || []).map(url => ({ id: uid(), url, name: linkInfo(url).type })),
        })),
      });
      fresh.tabsSaved = old.reduce((n, g) => n + (g.links || []).length, 0);
      fresh.hadGroups = true;
    }
  } catch { /* ignore */ }

  return fresh;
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

function allGroups() {
  return data.classes.flatMap(c => c.groups.map(g => ({ group: g, cls: c })));
}

/* ---------- Rendering ---------- */

function render() {
  renderSummary();
  renderClasses();
  document.getElementById("celebrate").hidden = !(data.hadGroups && allGroups().length === 0);
}

function renderSummary() {
  const list = document.getElementById("week-list");
  list.replaceChildren();

  const upcoming = allGroups()
    .filter(({ group }) => {
      const n = daysUntil(group.due);
      return n !== null && n <= 7;
    })
    .sort((a, b) => byDueDate(a.group, b.group));

  if (upcoming.length === 0) {
    list.append(el("li", { className: "muted", textContent: "Nothing due in the next 7 days." }));
  }
  upcoming.forEach(({ group, cls }) => {
    const dot = el("span", { className: "dot" });
    dot.style.background = cls.color;
    list.append(el("li", { className: dueStatus(group.due) },
      dot,
      el("span", {}, el("strong", { textContent: group.name }), ` · ${cls.name}`),
      el("span", { className: "when", textContent: dueLabel(group.due) })));
  });

  document.getElementById("tabs-saved").textContent = data.tabsSaved;
}

function renderClasses() {
  const container = document.getElementById("classes");
  container.replaceChildren();

  data.classes.forEach(cls => {
    const section = el("section", { className: "class" + (cls.paused ? " paused" : "") });
    section.style.setProperty("--c", cls.color);

    const pauseBtn = cls.paused
      ? button("Resume class", () => {
          cls.paused = false;
          save(); render();
          openTabs(cls.groups.flatMap(g => g.links.map(l => l.url)));
        })
      : button("Pause class", () => { cls.paused = true; save(); render(); }, "secondary");

    const deleteBtn = button("Delete class", () => {
      if (confirm(`Delete the class "${cls.name}" and all of its tab groups?`)) {
        data.classes = data.classes.filter(c => c !== cls);
        save(); render();
      }
    }, "link-danger");

    section.append(el("div", { className: "class-head" },
      el("h2", { textContent: cls.name }), pauseBtn, deleteBtn));

    const body = el("div", { className: "class-body" });
    const groups = [...cls.groups].sort(byDueDate);
    if (groups.length === 0) {
      body.append(el("p", { className: "muted", textContent: "No assignments yet. Add one below." }));
    }
    groups.forEach(group => body.append(renderGroup(cls, group)));
    body.append(addGroupForm(cls));
    section.append(body);

    container.append(section);
  });

  // Fades need real sizes, so update them once the page is laid out.
  requestAnimationFrame(() => document.querySelectorAll(".strip-wrap").forEach(updateFade));
}

function renderGroup(cls, group) {
  const card = el("div", { className: "group " + dueStatus(group.due) });

  card.append(el("div", { className: "group-head" },
    el("h3", { textContent: group.name }),
    el("span", { className: "due", textContent: dueLabel(group.due) })));

  // "Where I left off" note, saved as you type.
  const noteId = "note-" + group.id;
  const note = el("textarea", { id: noteId, value: group.note || "", placeholder: "e.g. Finished the intro, start on slide 4" });
  note.oninput = () => { group.note = note.value; save(); };
  card.append(el("div", { className: "note" },
    el("label", { className: "small", htmlFor: noteId, textContent: "Where I left off" }), note));

  // Horizontal strip of tab cards.
  const strip = el("div", { className: "strip" });
  if (group.links.length === 0) {
    strip.append(el("div", { className: "empty-strip", textContent: "No tabs saved yet." }));
  }
  group.links.forEach(link => strip.append(renderTab(group, link)));
  const wrap = el("div", { className: "strip-wrap" }, strip);
  strip.addEventListener("scroll", () => updateFade(wrap));
  card.append(wrap);

  // Paste many links at once.
  const pasteId = "paste-" + group.id;
  const paste = el("textarea", { id: pasteId, placeholder: "Paste links here, one per line" });
  card.append(el("div", { className: "add-links" },
    el("label", { className: "small", htmlFor: pasteId, textContent: "Add tabs" }),
    paste,
    button("Add links", () => addLinks(group, paste.value), "secondary")));

  const openBtn = button("Open all tabs", () => openTabs(group.links.map(l => l.url)));
  openBtn.disabled = group.links.length === 0;
  card.append(el("div", { className: "group-actions" },
    openBtn,
    el("span", { className: "spacer" }),
    button("Done", () => {
      if (confirm(`Mark "${group.name}" as done? This removes the group.`)) {
        cls.groups = cls.groups.filter(g => g !== group);
        save(); render();
      }
    }, "secondary")));

  return card;
}

function renderTab(group, link) {
  const info = linkInfo(link.url);
  const tab = el("div", { className: "tab" });

  tab.append(el("a", { href: link.url, target: "_blank", rel: "noopener", title: link.url },
    logoFor(info),
    el("div", { className: "type", textContent: info.type }),
    el("div", { className: "name", textContent: link.name })));

  tab.append(el("div", { className: "tab-tools" },
    button("✎", () => {
      const name = prompt("Name for this tab:", link.name);
      if (name === null) return;
      const url = prompt("Link:", link.url);
      if (url === null) return;
      const clean = normalizeUrl(url);
      if (!clean) { alert("That doesn't look like a valid link."); return; }
      link.name = name.trim() || linkInfo(clean).type;
      link.url = clean;
      save(); render();
    }),
    button("✕", () => {
      if (confirm(`Remove "${link.name}"?`)) {
        group.links = group.links.filter(l => l !== link);
        data.tabsSaved = Math.max(0, data.tabsSaved - 1);
        save(); render();
      }
    })));

  tab.querySelector(".tab-tools button").title = "Edit";
  tab.querySelectorAll(".tab-tools button")[1].title = "Delete";
  return tab;
}

function updateFade(wrap) {
  const strip = wrap.querySelector(".strip");
  wrap.classList.toggle("more", strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 2);
}

function addGroupForm(cls) {
  const name = el("input", { type: "text", placeholder: "Assignment name", required: true });
  const due = el("input", { type: "date", required: true, title: "Due date" });
  const form = el("form", { className: "row add-group" },
    name, due, el("button", { type: "submit", textContent: "Add assignment" }));
  form.onsubmit = e => {
    e.preventDefault();
    cls.groups.push({ id: uid(), name: name.value.trim(), due: due.value, note: "", links: [] });
    data.hadGroups = true;
    save(); render();
  };
  return form;
}

function addLinks(group, text) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0) return;

  let added = 0;
  const skipped = [];
  for (const line of lines) {
    const url = normalizeUrl(line);
    if (!url) { skipped.push(line); continue; }
    const type = linkInfo(url).type;
    const name = prompt(`Short name for this tab:\n${url}\n\n(Cancel to skip this link)`, type);
    if (name === null) continue;
    group.links.push({ id: uid(), url, name: name.trim() || type });
    added++;
  }

  data.tabsSaved += added;
  save(); render();
  if (skipped.length) alert("These lines weren't valid links and were skipped:\n" + skipped.join("\n"));
}

/* ---------- Page setup ---------- */

document.getElementById("add-class").onsubmit = e => {
  e.preventDefault();
  const name = document.getElementById("class-name");
  const color = document.getElementById("class-color");
  data.classes.push({ id: uid(), name: name.value.trim(), color: color.value, paused: false, groups: [] });
  name.value = "";
  save(); render();
};

const tip = document.getElementById("tip");
tip.hidden = localStorage.getItem(TIP_KEY) === "1";
document.getElementById("tip-dismiss").onclick = () => {
  localStorage.setItem(TIP_KEY, "1");
  tip.hidden = true;
};

window.addEventListener("resize", () => document.querySelectorAll(".strip-wrap").forEach(updateFade));

render();
