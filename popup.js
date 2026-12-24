import { DEFAULT_LINKS } from "./links.js";
import { CATALOG_YEARS, MAJORS, MINOR_OPTIONS, checklistFor, checklistProgress, checklistSource, isStockCsDepartment, majorLinks, migrateChecks, normalizeMajor, normalizeMinor } from "./degree.js";

// Keys for saving links, the major choice, and checklist marks in chrome storage.
const STORAGE_KEY = "links";
const PROFILE_KEY = "profile";
const CHECKS_KEY = "degreeChecks";

// Shortcut so I don't have to type document.getElementById every time.
const $ = (id) => document.getElementById(id);

// Grabs all the elements from popup.html once so they can be reused everywhere.
const els = {
  search: $("search"),
  pinnedSection: $("pinnedSection"),
  pinnedList: $("pinnedList"),
  allList: $("allList"),
  allHeading: $("allHeading"),
  empty: $("empty"),
  toggleAdd: $("toggleAdd"),
  toggleEdit: $("toggleEdit"),
  addForm: $("addForm"),
  addTitle: $("addTitle"),
  addUrl: $("addUrl"),
  addTags: $("addTags"),
  addPinned: $("addPinned"),
  addSubmit: $("addSubmit"),
  addError: $("addError"),
  reset: $("reset"),
  undo: $("undo"),
  hint: $("hint"),
  togglePlan: $("togglePlan"),
  searchWrap: $("searchWrap"),
  majorFilter: $("majorFilter"),
  majorResults: $("majorResults"),
  majorSelect: $("majorSelect"),
  minorFilter: $("minorFilter"),
  minorResults: $("minorResults"),
  minorSelect: $("minorSelect"),
  saveStatus: $("saveStatus"),
  planTools: $("planTools"),
  planFilter: $("planFilter"),
  hideDone: $("hideDone"),
  planProgress: $("planProgress"),
  planProgressText: $("planProgressText"),
  planProgressBar: $("planProgressBar"),
  yearWrap: $("yearWrap"),
  yearSelect: $("yearSelect"),
  content: $("content"),
  planView: $("planView"),
  planNote: $("planNote"),
  planLinks: $("planLinks"),
  checklist: $("checklist"),
  clearChecks: $("clearChecks"),
};

let links = [];        // The full list of links in the order the user wants them.
let query = "";        // What the user typed in the search bar (lowercase).
let activeIndex = 0;   // Which search result is highlighted for the arrow keys.
let draggedId = null;  // The id of the link being dragged, or null if nothing is.
let profile = { major: "general", minor: "none", catalogYear: "2026-2027", seeded: "" };
let majorQuery = "";
let minorQuery = "";
let planQuery = "";
let hideMarked = false;
let checks = {};       // Checklist item ids the student has marked done.
let editingId = null;  // Link id being edited, or null when the form is adding.
let lastDeleted = null; // The most recently deleted link, so it can be restored.
let planOpen = false;

// Checks if chrome storage exists. It won't if popup.html is opened as a normal page for testing.
const hasChromeStorage = typeof chrome !== "undefined" && chrome.storage?.sync;
const hasLocalStorage = typeof chrome !== "undefined" && chrome.storage?.local;

// Loads the saved links from chrome storage.
// If nothing is saved yet, it just starts with a copy of the default UH links.
async function load() {
  if (hasChromeStorage) {
    const data = await chrome.storage.sync.get(STORAGE_KEY);
    if (Array.isArray(data[STORAGE_KEY])) return data[STORAGE_KEY];
  }
  return structuredClone(DEFAULT_LINKS);
}

// Saves the current links list so pins and order stick after the popup closes.
function showSaveError(message) {
  els.saveStatus.hidden = false;
  els.saveStatus.textContent = message;
}

function clearSaveError() {
  els.saveStatus.hidden = true;
  els.saveStatus.textContent = "";
}

async function save() {
  if (!hasChromeStorage) return;
  try {
    await chrome.storage.sync.set({ [STORAGE_KEY]: links });
    clearSaveError();
  } catch {
    showSaveError("Could not save links. Chrome sync may be full.");
  }
}

async function loadProfile() {
  if (!hasChromeStorage) return;
  const data = await chrome.storage.sync.get([PROFILE_KEY, CHECKS_KEY]);
  if (data[PROFILE_KEY] && typeof data[PROFILE_KEY] === "object") {
    profile = {
      major: normalizeMajor(data[PROFILE_KEY].major),
      minor: normalizeMinor(data[PROFILE_KEY].minor),
      catalogYear: CATALOG_YEARS.some((y) => y.id === data[PROFILE_KEY].catalogYear)
        ? data[PROFILE_KEY].catalogYear
        : "2026-2027",
      seeded: typeof data[PROFILE_KEY].seeded === "string" ? data[PROFILE_KEY].seeded : "",
    };
  }
  let savedChecks = null;
  if (hasLocalStorage) {
    const local = await chrome.storage.local.get(CHECKS_KEY);
    if (local[CHECKS_KEY] && typeof local[CHECKS_KEY] === "object") savedChecks = local[CHECKS_KEY];
  }
  if (!savedChecks && data[CHECKS_KEY] && typeof data[CHECKS_KEY] === "object") savedChecks = data[CHECKS_KEY];
  if (savedChecks) checks = migrateChecks(savedChecks, data[PROFILE_KEY]?.major || profile.major);
}

async function saveProfile() {
  if (hasChromeStorage) {
    try {
      await chrome.storage.sync.set({ [PROFILE_KEY]: profile });
    } catch {
      showSaveError("Could not save the major choice. Chrome sync may be full.");
      return;
    }
  }
  if (hasLocalStorage) {
    try {
      await chrome.storage.local.set({ [CHECKS_KEY]: checks });
    } catch {
      showSaveError("Could not save checklist marks on this computer.");
      return;
    }
  }
  if (hasChromeStorage) {
    const packed = JSON.stringify(checks);
    if (packed.length < 7500) {
      try {
        await chrome.storage.sync.set({ [CHECKS_KEY]: checks });
        clearSaveError();
      } catch {
        showSaveError("Checklist marks are saved on this computer. Chrome sync is full.");
      }
    } else {
      showSaveError("Checklist marks are saved on this computer. The list is too large for Chrome sync.");
    }
  }
}

// Turns whatever the user typed into a real URL, or returns null if it isn't valid.
// This lets people type "canvas.uh.edu" without needing the https:// part.
function normalizeUrl(raw) {
  let value = raw.trim();
  if (!value) return null;

  // Add https:// at the front if the user didn't type a protocol.
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = "https://" + value;

  try {
    const url = new URL(value);
    // Only allow normal web links, and make sure the host has a dot in it (like uh.edu).
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) return null;
    return url.href;
  } catch {
    return null;
  }
}

// Gets just the website part of a URL (ex: "canvas.uh.edu") to show under each title.
function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

// Builds the URL for a site's favicon using Chrome's built in favicon API.
// If it's not running as an extension (like when testing), it just uses the UH icon instead.
function faviconUrl(pageUrl) {
  if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
    const u = new URL(chrome.runtime.getURL("/_favicon/"));
    u.searchParams.set("pageUrl", pageUrl);
    u.searchParams.set("size", "32");
    return u.toString();
  }
  return "icons/icon16.png";
}

// Gives a link a score based on how well it matches the search.
// Matching the start of the title counts the most, and matching the site or tags counts the least.
// If any word in the search doesn't match at all, the score is 0 and the link gets hidden.
function score(link, q) {
  const title = link.title.toLowerCase();
  const rest = `${hostOf(link.url)} ${link.tags || ""}`.toLowerCase();
  const terms = q.split(/\s+/).filter(Boolean);
  let total = 0;
  for (const t of terms) {
    if (title.startsWith(t)) total += 4;
    else if (title.split(/[\s()/.-]+/).some((w) => w.startsWith(t))) total += 3;
    else if (title.includes(t)) total += 2;
    else if (t !== "uh" && rest.includes(t)) total += 1;
    else if (t === "uh" && (link.tags || "").toLowerCase().includes(t)) total += 1;
    else return 0;
  }
  return total;
}

// Figures out which links should show up right now.
// With no search, they get split into pinned and the rest. While searching, it's one sorted results list.
function visibleLinks() {
  if (!query) {
    return { pinned: links.filter((l) => l.pinned), rest: links.filter((l) => !l.pinned) };
  }
  const results = links
    .map((l, i) => ({ l, s: score(l, query), i }))
    .filter((r) => r.s > 0)
    // Sort by best score first, then pinned links, then the user's own order.
    .sort((a, b) => b.s - a.s || Number(b.l.pinned) - Number(a.l.pinned) || a.i - b.i)
    .map((r) => r.l);
  return { pinned: [], rest: results };
}

// Opens a link in a new tab.
// If background is true (ctrl/cmd or middle click), the tab opens behind and the popup stays open.
function openLink(link, { background = false } = {}) {
  if (typeof chrome !== "undefined" && chrome.tabs?.create) {
    chrome.tabs.create({ url: link.url, active: !background });
    if (!background) window.close();
  } else {
    window.open(link.url, "_blank", "noopener");
  }
}

// Builds the list item for one link: drag handle, favicon, title, website, pin button, and delete button.
// Using textContent instead of innerHTML so custom link names can't inject any HTML.
function renderItem(link) {
  const li = document.createElement("li");
  li.className = "link-item";
  li.dataset.id = link.id;
  li.tabIndex = -1;
  li.draggable = !query; // Dragging is turned off while searching since the order is different.
  li.title = link.url;

  const handle = document.createElement("span");
  handle.className = "handle";
  handle.textContent = "⋮⋮";
  handle.setAttribute("aria-hidden", "true");

  const icon = document.createElement("img");
  icon.className = "favicon";
  icon.alt = "";
  icon.src = faviconUrl(link.url);
  icon.addEventListener("error", () => { icon.src = "icons/icon16.png"; });

  const text = document.createElement("div");
  text.className = "text";
  const title = document.createElement("div");
  title.className = "title";
  title.textContent = link.title;
  const host = document.createElement("div");
  host.className = "host";
  host.textContent = hostOf(link.url);
  text.append(title, host);

  // Pin button shows a filled star if pinned and an empty star if not.
  const pin = document.createElement("button");
  pin.className = "item-btn pin-btn" + (link.pinned ? " pinned" : "");
  pin.textContent = link.pinned ? "★" : "☆";
  pin.title = link.pinned ? "Unpin" : "Pin";
  pin.setAttribute("aria-label", `${pin.title} ${link.title}`);
  pin.dataset.action = "pin";

  // Edit and delete buttons only show up in edit mode (handled in the CSS).
  const edit = document.createElement("button");
  edit.className = "item-btn edit-btn";
  edit.textContent = "✎";
  edit.title = "Edit";
  edit.setAttribute("aria-label", `Edit ${link.title}`);
  edit.dataset.action = "edit";

  const del = document.createElement("button");
  del.className = "item-btn delete-btn";
  del.textContent = "✕";
  del.title = "Remove";
  del.setAttribute("aria-label", `Remove ${link.title}`);
  del.dataset.action = "delete";

  li.append(handle, icon, text, pin, edit, del);
  return li;
}

// Redraws both lists and updates the headings, empty message, and footer hint.
// Needs to be called any time the links or the search changes.
function render() {
  const { pinned, rest } = visibleLinks();
  document.body.classList.toggle("searching", Boolean(query));

  els.pinnedList.replaceChildren(...pinned.map(renderItem));
  els.allList.replaceChildren(...rest.map(renderItem));

  // Hide a section if it's empty, but keep it showing while dragging so you can drop into it.
  els.pinnedSection.hidden = Boolean(query) || (pinned.length === 0 && !draggedId);
  els.allHeading.textContent = query ? `Results (${rest.length})` : "All links";
  els.allHeading.parentElement.hidden = !query && rest.length === 0 && !draggedId;
  els.empty.hidden = !(query && rest.length === 0);
  els.hint.textContent = planOpen
    ? "Personal checklist · confirm with your advisor"
    : query ? "↑↓ to move · Enter to open" : "Drag to reorder · ★ to pin";
  els.undo.hidden = !lastDeleted || planOpen;

  // Make sure the highlighted result is still in range after the list changes.
  const items = allItems();
  activeIndex = Math.min(activeIndex, Math.max(items.length - 1, 0));
  items.forEach((el, i) => el.classList.toggle("active", Boolean(query) && i === activeIndex));
}

// Returns every link item currently on the screen, top to bottom.
function allItems() {
  return [...document.querySelectorAll(".link-item")];
}

// Pins or unpins a link.
// Also moves it to the end of its new section so it shows up somewhere predictable.
async function togglePin(id) {
  const link = links.find((l) => l.id === id);
  if (!link) return;
  link.pinned = !link.pinned;
  links = links.filter((l) => l.id !== id);
  links.push(link);
  await save();
  render();
}

// Removes a link and keeps it around so Undo can put it back.
async function removeLink(id) {
  const index = links.findIndex((l) => l.id === id);
  if (index === -1) return;
  lastDeleted = { link: links[index], index };
  links = links.filter((l) => l.id !== id);
  await save();
  render();
}

async function undoDelete() {
  if (!lastDeleted) return;
  const { link, index } = lastDeleted;
  lastDeleted = null;
  if (!links.some((l) => l.id === link.id)) links.splice(Math.min(index, links.length), 0, link);
  await save();
  render();
}

function startEdit(id) {
  const link = links.find((l) => l.id === id);
  if (!link) return;
  editingId = id;
  els.addForm.hidden = false;
  els.toggleAdd.setAttribute("aria-expanded", "true");
  els.addTitle.value = link.title;
  els.addUrl.value = link.url;
  els.addTags.value = link.tags || "";
  els.addPinned.checked = Boolean(link.pinned);
  els.addSubmit.textContent = "Save link";
  els.addError.hidden = true;
  els.addTitle.focus();
}

function closeForm() {
  editingId = null;
  els.addForm.reset();
  els.addForm.hidden = true;
  els.toggleAdd.setAttribute("aria-expanded", "false");
  els.addSubmit.textContent = "Add link";
  els.addError.hidden = true;
}

// Moves a link to a new spot after a drag and drop.
// pinnedGroup is which section it was dropped in, so dragging between sections pins or unpins it.
async function moveLink(id, targetId, placeAfter, pinnedGroup) {
  const link = links.find((l) => l.id === id);
  if (!link || id === targetId) return;
  link.pinned = pinnedGroup;
  links = links.filter((l) => l.id !== id);
  let index = targetId ? links.findIndex((l) => l.id === targetId) : -1;
  if (index === -1) {
    // If it was dropped on empty space instead of another link, put it at the end of that section.
    const lastInGroup = links.map((l) => l.pinned).lastIndexOf(pinnedGroup);
    index = lastInGroup + 1;
  } else if (placeAfter) {
    index += 1;
  }
  links.splice(index, 0, link);
  await save();
}

// Every time the user types, update the search and redraw the list.
els.search.addEventListener("input", () => {
  query = els.search.value.trim().toLowerCase();
  activeIndex = 0;
  render();
});

// Keyboard controls for the search bar.
// Arrow keys move the highlight, Enter opens the link, and Escape clears the search.
els.search.addEventListener("keydown", (e) => {
  const items = allItems();
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (!items.length) return;
    e.preventDefault();
    // The % lets the highlight wrap around from the bottom back to the top.
    activeIndex = (activeIndex + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items.forEach((el, i) => el.classList.toggle("active", i === activeIndex));
    items[activeIndex].scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter") {
    // With no search typed, Enter just opens the first link in the list.
    const el = items[query ? activeIndex : 0];
    const link = el && links.find((l) => l.id === el.dataset.id);
    if (link) openLink(link, { background: e.ctrlKey || e.metaKey });
  } else if (e.key === "Escape" && els.search.value) {
    // Stop Escape from closing the whole popup when there's a search to clear first.
    e.preventDefault();
    els.search.value = "";
    query = "";
    render();
  }
});

// One click listener for the whole list instead of one per link.
// It checks if the pin or delete button was clicked, otherwise it opens the link.
document.querySelector("main").addEventListener("click", (e) => {
  const item = e.target.closest(".link-item");
  if (!item) return;
  const id = item.dataset.id;
  const action = e.target.closest("[data-action]")?.dataset.action;
  if (action === "pin") return togglePin(id);
  if (action === "edit") return startEdit(id);
  if (action === "delete") return removeLink(id);
  const link = links.find((l) => l.id === id);
  if (link) openLink(link, { background: e.ctrlKey || e.metaKey });
});

// Middle click opens the link in a background tab, like it does on normal websites.
document.querySelector("main").addEventListener("auxclick", (e) => {
  if (e.button !== 1) return;
  const item = e.target.closest(".link-item");
  if (!item || e.target.closest("[data-action]")) return;
  const link = links.find((l) => l.id === item.dataset.id);
  if (link) openLink(link, { background: true });
});

// Removes all the red lines and highlights that show where a dragged link will land.
function clearDropMarkers() {
  document.querySelectorAll(".drop-before, .drop-after, .drop-into")
    .forEach((el) => el.classList.remove("drop-before", "drop-after", "drop-into"));
}

// Drag and drop setup for both lists, so links can move inside a section or between Pinned and All links.
for (const list of [els.pinnedList, els.allList]) {
  // Starting a drag: remember which link it is and make sure both sections are showing.
  list.addEventListener("dragstart", (e) => {
    const item = e.target.closest(".link-item");
    if (!item || query) return e.preventDefault();
    draggedId = item.dataset.id;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", draggedId);
    els.pinnedSection.hidden = false;
    els.allList.parentElement.hidden = false;
    requestAnimationFrame(() => item.classList.add("dragging"));
  });

  // While dragging over a list, show a line above or below the link it would land next to.
  list.addEventListener("dragover", (e) => {
    if (!draggedId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    clearDropMarkers();
    const target = e.target.closest(".link-item");
    if (target && target.dataset.id !== draggedId) {
      // If the mouse is on the bottom half of the link, drop after it. Top half, drop before it.
      const rect = target.getBoundingClientRect();
      target.classList.add(e.clientY > rect.top + rect.height / 2 ? "drop-after" : "drop-before");
    } else if (!target) {
      list.classList.add("drop-into");
    }
  });

  // Dropping: move the link to its new spot and save the new order.
  list.addEventListener("drop", async (e) => {
    if (!draggedId) return;
    e.preventDefault();
    const target = e.target.closest(".link-item");
    const placeAfter = target?.classList.contains("drop-after") ?? false;
    const pinnedGroup = list.dataset.pinned === "true";
    const id = draggedId;
    clearDropMarkers();
    await moveLink(id, target?.dataset.id ?? null, placeAfter, pinnedGroup);
  });

  // Drag is over (dropped or cancelled), so reset everything and redraw.
  list.addEventListener("dragend", () => {
    draggedId = null;
    clearDropMarkers();
    render();
  });
}

// The + button opens and closes the add link form.
els.toggleAdd.addEventListener("click", () => {
  if (!els.addForm.hidden) {
    closeForm();
    els.search.focus();
    return;
  }
  editingId = null;
  els.addForm.hidden = false;
  els.toggleAdd.setAttribute("aria-expanded", "true");
  els.addSubmit.textContent = "Add link";
  els.addError.hidden = true;
  els.addTitle.focus();
});

// The pencil button turns edit mode on and off, which shows the delete buttons and reset option.
els.toggleEdit.addEventListener("click", () => {
  const editing = !document.body.classList.contains("editing");
  document.body.classList.toggle("editing", editing);
  els.toggleEdit.setAttribute("aria-pressed", String(editing));
  els.reset.hidden = !editing;
});

// Adds a new custom link when the form is submitted.
// Checks the name and URL first, and doesn't allow the same URL to be added twice.
els.addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = els.addTitle.value.trim();
  const url = normalizeUrl(els.addUrl.value);
  if (!title) return showAddError("Give the link a name.");
  if (!url) return showAddError("That doesn't look like a valid web address.");
  if (links.some((l) => l.url === url && l.id !== editingId)) return showAddError("That link is already in your list.");

  const tags = els.addTags.value.trim();
  if (editingId) {
    const link = links.find((l) => l.id === editingId);
    if (link) {
      link.title = title;
      link.url = url;
      link.tags = tags;
      link.pinned = els.addPinned.checked;
    }
  } else {
    // Using the current time as the id makes sure every custom link gets a unique one.
    links.push({ id: `custom-${Date.now()}`, title, url, tags, pinned: els.addPinned.checked });
  }
  await save();
  closeForm();
  render();
  els.search.focus();
});

// Shows an error message under the add link form.
function showAddError(msg) {
  els.addError.textContent = msg;
  els.addError.hidden = false;
}

// Puts everything back to the default UH links after the user confirms.
els.reset.addEventListener("click", async () => {
  if (!confirm("Reset to the default UH links? Your custom links, pins, and order will be lost.")) return;
  links = structuredClone(DEFAULT_LINKS);
  await save();
  render();
});

// If the links change somewhere else (another window or another device), update this popup too.
// Skipped during a drag so the list doesn't jump around under the mouse.
els.undo.addEventListener("click", () => undoDelete());

function fillSelect(select, options, value) {
  select.replaceChildren(...options.map((opt) => {
    const el = document.createElement("option");
    el.value = opt.id;
    el.textContent = opt.label || opt.id;
    return el;
  }));
  select.value = value;
}

// Groups majors by college and keeps the current major visible while filtering.
function fillMajors(value) {
  const query = majorQuery.trim().toLowerCase();
  const selected = MAJORS.find((major) => major.id === value) || MAJORS[0];
  const matches = MAJORS.filter((major) => {
    if (major.id === "general" || major.id === selected.id) return true;
    if (!query) return true;
    return `${major.label} ${major.college}`.toLowerCase().includes(query);
  });
  const frag = document.createDocumentFragment();
  const general = matches.find((major) => major.id === "general");
  if (general) {
    const option = document.createElement("option");
    option.value = general.id;
    option.textContent = general.label;
    frag.append(option);
  }
  const colleges = [];
  for (const major of matches) {
    if (major.id === "general") continue;
    let group = colleges.find((item) => item.name === major.college);
    if (!group) {
      group = { name: major.college, majors: [] };
      colleges.push(group);
    }
    group.majors.push(major);
  }
  for (const college of colleges) {
    const group = document.createElement("optgroup");
    group.label = college.name;
    for (const major of college.majors) {
      const option = document.createElement("option");
      option.value = major.id;
      option.textContent = major.label;
      group.append(option);
    }
    frag.append(group);
  }
  els.majorSelect.replaceChildren(frag);
  els.majorSelect.value = selected.id;
  renderMajorResults(matches, query);
}

function renderMajorResults(matches, query) {
  if (!query) {
    els.majorResults.hidden = true;
    els.majorResults.replaceChildren();
    return;
  }
  const hits = matches.filter((major) => major.id !== "general");
  els.majorResults.hidden = false;
  if (!hits.length) {
    const empty = document.createElement("li");
    empty.className = "major-empty";
    empty.textContent = "No majors match.";
    els.majorResults.replaceChildren(empty);
    return;
  }
  els.majorResults.replaceChildren(...hits.slice(0, 8).map((major) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = major.label;
    button.addEventListener("click", () => chooseMajor(major.id));
    item.append(button);
    return item;
  }));
}

async function chooseMajor(majorId) {
  profile.major = normalizeMajor(majorId);
  majorQuery = "";
  els.majorFilter.value = "";
  fillMajors(profile.major);
  await saveProfile();
  await applyMajorLinks();
  renderPlan();
  render();
}

function fillMinors(value) {
  const query = minorQuery.trim().toLowerCase();
  const selected = MINOR_OPTIONS.find((minor) => minor.id === value) || MINOR_OPTIONS[0];
  const matches = MINOR_OPTIONS.filter((minor) => {
    if (minor.id === "none" || minor.id === selected.id) return true;
    if (!query) return true;
    return minor.label.toLowerCase().includes(query);
  });
  els.minorSelect.replaceChildren(...matches.map((minor) => {
    const option = document.createElement("option");
    option.value = minor.id;
    option.textContent = minor.label;
    return option;
  }));
  els.minorSelect.value = selected.id;
  if (!query) {
    els.minorResults.hidden = true;
    els.minorResults.replaceChildren();
    return;
  }
  const hits = matches.filter((minor) => minor.id !== "none");
  els.minorResults.hidden = false;
  if (!hits.length) {
    const empty = document.createElement("li");
    empty.className = "major-empty";
    empty.textContent = "No minors match.";
    els.minorResults.replaceChildren(empty);
    return;
  }
  els.minorResults.replaceChildren(...hits.slice(0, 8).map((minor) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = minor.label;
    button.addEventListener("click", () => chooseMinor(minor.id));
    item.append(button);
    return item;
  }));
}

async function chooseMinor(minorId) {
  profile.minor = normalizeMinor(minorId);
  minorQuery = "";
  els.minorFilter.value = "";
  fillMinors(profile.minor);
  await saveProfile();
  await applyMajorLinks();
  renderPlan();
  render();
}

// Adds major links once for the current major and catalog year.
// Later deletes stay deleted. Changing the year updates the catalog and map links.
async function applyMajorLinks() {
  const seed = `${profile.major}:${profile.minor}:${profile.catalogYear}`;
  const extras = majorLinks(profile.major, profile.catalogYear, profile.minor);
  const stockCs = links.find((link) => isStockCsDepartment(link));
  if (stockCs && profile.major !== "computer-science-b-s") {
    links = links.filter((link) => link !== stockCs);
    await save();
  } else if (stockCs && profile.major === "computer-science-b-s") {
    links = links.filter((link) => link !== stockCs);
    await save();
  }
  let changed = false;
  for (const extra of extras) {
    const existing = links.find((l) => l.id === extra.id);
    if (existing) {
      if (existing.url !== extra.url || existing.title !== extra.title) {
        existing.url = extra.url;
        existing.title = extra.title;
        existing.tags = extra.tags;
        changed = true;
      }
    } else if (profile.seeded !== seed && !links.some((l) => l.url === extra.url)) {
      links.push({ ...extra });
      changed = true;
    }
  }
  if (profile.seeded !== seed) {
    profile.seeded = seed;
    await saveProfile();
  }
  if (changed) await save();
}

function setPlanOpen(open) {
  planOpen = open;
  els.planView.hidden = !open;
  els.content.hidden = open;
  els.searchWrap.hidden = open;
  els.togglePlan.setAttribute("aria-pressed", String(open));
  if (open) {
    closeForm();
    renderPlan();
  } else {
    els.search.focus();
  }
  render();
}

function currentChecklist() {
  return checklistFor(profile.major, profile.catalogYear, profile.minor);
}

function updateProgress() {
  const progress = checklistProgress(currentChecklist(), checks);
  els.planProgressText.textContent = progress.total
    ? `${progress.done} of ${progress.total} checklist items marked`
    : "";
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  els.planProgressBar.style.width = `${pct}%`;
}

function rowVisible(id, label) {
  if (hideMarked && checks[id]) return false;
  if (!planQuery) return true;
  return label.toLowerCase().includes(planQuery);
}

function renderPlan() {
  const program = profile.major !== "general" || profile.minor !== "none";
  els.yearWrap.hidden = !program;
  els.clearChecks.hidden = !program;
  els.planTools.hidden = !program;
  els.planProgress.hidden = !program;
  const source = checklistSource(profile.major, profile.catalogYear, profile.minor);
  const fallback = source.major.fallback || source.minor?.fallback;
  els.planNote.textContent = program
    ? `Unofficial checklist from the ${fallback ? source.major.year : profile.catalogYear} catalog, saved in Chrome. It does not read your transcript. My Degree Planner and your advisor stay official.${fallback ? " This major or minor has no page for the selected year, so the checklist uses the nearest catalog year on file." : ""}`
    : "Pick your major to open its catalog checklist. For any major, My Degree Planner in myUH shows completed and remaining courses.";

  const extras = majorLinks(profile.major, profile.catalogYear, profile.minor);
  els.planLinks.replaceChildren(...extras.map((link) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "plan-link";
    btn.textContent = link.title;
    btn.addEventListener("click", () => openLink(link));
    return btn;
  }));

  els.checklist.replaceChildren();
  if (!program) return;

  updateProgress();
  for (const group of currentChecklist()) {
    const rows = [];
    for (const item of [...(group.items || []), ...(group.slots || [])]) {
      if (rowVisible(item.id, item.label)) rows.push(checkRow(item.id, item.label));
    }
    for (const choice of group.choices || []) {
      const visibleOptions = choice.options.filter((option) => {
        if (hideMarked && checks[option.id]) return false;
        if (!planQuery) return true;
        return `${choice.label} ${option.label}`.toLowerCase().includes(planQuery);
      });
      if (!visibleOptions.length) continue;
      const label = document.createElement("p");
      label.className = "choice-label";
      label.textContent = choice.label;
      rows.push(label);
      for (const option of visibleOptions) rows.push(checkRow(option.id, option.label));
    }
    if (!rows.length && (planQuery || hideMarked)) continue;

    const section = document.createElement("details");
    section.className = "check-group";
    section.open = true;
    const heading = document.createElement("summary");
    heading.textContent = group.title;
    section.append(heading);
    for (const note of group.notes || []) {
      const noteEl = document.createElement("p");
      noteEl.className = "plan-note";
      noteEl.textContent = note;
      section.append(noteEl);
    }
    section.append(...rows);
    els.checklist.append(section);
  }
}

function checkRow(id, label) {
  const row = document.createElement("label");
  row.className = "check-row" + (checks[id] ? " done" : "");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.checked = Boolean(checks[id]);
  box.addEventListener("change", async () => {
    if (box.checked) checks[id] = true;
    else delete checks[id];
    await saveProfile();
    if (hideMarked || planQuery) renderPlan();
    else {
      row.classList.toggle("done", box.checked);
      updateProgress();
    }
  });
  const text = document.createElement("span");
  text.textContent = label;
  row.append(box, text);
  return row;
}

els.togglePlan.addEventListener("click", () => setPlanOpen(!planOpen));

els.majorFilter.addEventListener("input", () => {
  majorQuery = els.majorFilter.value;
  fillMajors(profile.major);
});

els.majorSelect.addEventListener("change", () => chooseMajor(els.majorSelect.value));

els.minorFilter.addEventListener("input", () => {
  minorQuery = els.minorFilter.value;
  fillMinors(profile.minor);
});

els.minorSelect.addEventListener("change", () => chooseMinor(els.minorSelect.value));

els.planFilter.addEventListener("input", () => {
  planQuery = els.planFilter.value.trim().toLowerCase();
  renderPlan();
});

els.hideDone.addEventListener("change", () => {
  hideMarked = els.hideDone.checked;
  renderPlan();
});

els.yearSelect.addEventListener("change", async () => {
  profile.catalogYear = els.yearSelect.value;
  await saveProfile();
  await applyMajorLinks();
  renderPlan();
  render();
});

els.clearChecks.addEventListener("click", async () => {
  const prefixes = [`${profile.major}-`];
  if (profile.minor !== "none") prefixes.push(`${profile.minor}-`);
  for (const id of Object.keys(checks)) {
    if (prefixes.some((prefix) => id.startsWith(prefix))) delete checks[id];
  }
  await saveProfile();
  renderPlan();
});

if (hasChromeStorage) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (draggedId) return;
    if (area === "sync") {
      if (changes[STORAGE_KEY]) {
        links = changes[STORAGE_KEY].newValue || structuredClone(DEFAULT_LINKS);
        render();
      }
      if (changes[PROFILE_KEY]?.newValue) {
        profile = changes[PROFILE_KEY].newValue;
        profile.major = normalizeMajor(profile.major);
        profile.minor = normalizeMinor(profile.minor);
        fillMajors(profile.major);
        fillMinors(profile.minor);
        els.yearSelect.value = profile.catalogYear;
      }
    }
    if (area === "local" && changes[CHECKS_KEY]) checks = changes[CHECKS_KEY].newValue || {};
    if (planOpen) renderPlan();
  });
}

// When the popup opens, load saved data, draw the list, and put the cursor in the search bar.
links = await load();
await loadProfile();
fillMajors(profile.major);
fillMinors(profile.minor);
fillSelect(els.yearSelect, CATALOG_YEARS, profile.catalogYear);
els.yearWrap.hidden = profile.major === "general" && profile.minor === "none";
await applyMajorLinks();
render();
els.search.focus();
