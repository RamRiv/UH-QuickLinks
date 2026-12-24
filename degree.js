// Major-specific degree helpers. Checklists are built from the 2026-2027 UH
// undergraduate catalog. They are a personal tracker, not an official audit.
// My Degree Planner and an advisor stay the official sources.

import { PROGRAMS } from "./degree-data.js";

export const CATALOG_YEARS = [
  {
    id: "2026-2027",
    label: "2026-2027",
    coreUrl: "https://publications.uh.edu/content.php?catoid=63&navoid=24646",
  },
  {
    id: "2025-2026",
    label: "2025-2026",
    coreUrl: "https://publications.uh.edu/content.php?catoid=56&navoid=21428",
  },
  {
    id: "2024-2025",
    label: "2024-2025",
    coreUrl: "https://publications.uh.edu/content.php?catoid=52&navoid=20440",
  },
];

export const MAJORS = [
  { id: "general", label: "General UH", college: "University of Houston" },
  ...PROGRAMS.map((program) => ({
    id: program.id,
    label: program.label,
    college: program.college,
  })),
];

const PLANNER_URL = "https://www.uh.edu/one-stop/courses-enrollment/my-degree-planner/";
const ADVISEMENT_URL = "https://www.uh.edu/one-stop/courses-enrollment/the-new-myuh/info-for-students/academic-advisement-report/";

const CS_MAPS = {
  "2026-2027": "https://www.uh.edu/retention-graduation-initiatives/uhin4/maps/_maps-documents/2026-2027/nsm/nsm_computer-science-bs-2026-2027.pdf",
  "2025-2026": "https://www.uh.edu/retention-graduation-initiatives/uhin4/maps/_maps-documents/2025-2056/nsm/nsm_computer-science-bs-2025-2026.pdf",
  "2024-2025": "https://www.uh.edu/retention-graduation-initiatives/uhin4/maps/_maps-documents/2024-205/nsm-computer-science-bs-2024-2025.pdf",
};

// Older saves used "cs" for Computer Science.
export function normalizeMajor(major) {
  if (major === "cs") return "computer-science-b-s";
  return MAJORS.some((item) => item.id === major) ? major : "general";
}

export function programFor(major) {
  const id = normalizeMajor(major);
  return PROGRAMS.find((program) => program.id === id) || null;
}

export function catalogUrl(major, catalogYear) {
  const program = programFor(major);
  if (!program) return "https://publications.uh.edu/index.php?catoid=63";
  return program.catalogs[catalogYear] || program.catalogs["2026-2027"];
}

// Links added when a student picks a major. Catalog URLs follow the selected year when that page exists.
export function majorLinks(major, catalogYear) {
  const shared = [
    { id: "degree-planner", title: "My Degree Planner", url: PLANNER_URL, tags: "degree plan audit progress graduation myuh", pinned: false },
    { id: "advisement", title: "Advisement Report", url: ADVISEMENT_URL, tags: "degree progress audit transcript requirements", pinned: false },
  ];
  const program = programFor(major);
  if (!program) return shared;

  const year = CATALOG_YEARS.find((item) => item.id === catalogYear) || CATALOG_YEARS[0];
  const links = [
    { id: "major-catalog", title: `${program.label} catalog`, url: catalogUrl(program.id, year.id), tags: "catalog degree requirements major", pinned: false },
    { id: "uh-core", title: `UH Core ${year.id}`, url: year.coreUrl, tags: "core curriculum catalog requirements", pinned: false },
  ];
  if (program.id === "computer-science-b-s") {
    links.unshift(
      { id: "cs-program", title: "B.S. Computer Science", url: "https://www.uh.edu/nsm/computer-science/undergraduate/programs/bs-cs/", tags: "major degree plan cosc", pinned: false },
      { id: "cs-advising", title: "CS Advising", url: "https://www.uh.edu/nsm/computer-science/undergraduate/advising/", tags: "advisor advising cosc appointment", pinned: false },
    );
    const mapUrl = CS_MAPS[year.id];
    if (mapUrl) {
      links.push({ id: "cs-map", title: `CS Academic Map ${year.id}`, url: mapUrl, tags: "uhin4 map degree plan semester", pinned: false });
    }
  }
  return [...links, ...shared];
}

function isAdvisory(label) {
  if (/^(students should|applicants must|space availability|an interview)\b/i.test(label)) return true;
  if (/\b[A-Z]{2,5}\s+\d{4}\b/.test(label)) return false;
  if (label.length < 80) return false;
  return /^(students|all |for the|consult |psychology majors|the )/i.test(label) || label.length > 130;
}

export function checklistFor(major) {
  const groups = programFor(major)?.groups || [];
  return groups.map((group) => {
    const notes = [...(group.notes || [])];
    const items = [];
    for (const item of group.items || []) {
      if (isAdvisory(item.label)) notes.push(item.label);
      else items.push(item);
    }
    return { ...group, items, notes };
  }).filter((group) => (group.items || []).length || (group.slots || []).length || (group.choices || []).length || (group.notes || []).length)
    .sort((a, b) => groupRank(a.title) - groupRank(b.title));
}

function groupRank(title) {
  const text = title.toLowerCase();
  if (/admission|application|criteria|outcome|overview|goals/.test(text)) return 2;
  if (/university minimum/.test(text)) return 3;
  return 1;
}

function groupUnits(group) {
  const units = [];
  for (const item of group.items || []) units.push({ id: item.id });
  for (const slot of group.slots || []) units.push({ id: slot.id });
  for (const choice of group.choices || []) {
    units.push({ id: choice.id, options: choice.options.map((option) => option.id) });
  }
  return units;
}

export function checklistProgress(groups, checks) {
  let done = 0;
  let total = 0;
  for (const group of groups) {
    for (const unit of groupUnits(group)) {
      total += 1;
      if (unit.options) {
        if (unit.options.some((id) => checks[id])) done += 1;
      } else if (checks[unit.id]) {
        done += 1;
      }
    }
  }
  return { done, total };
}

// Move the old Computer Science checkbox ids onto the catalog checklist ids.
export function migrateChecks(checks, major) {
  if (normalizeMajor(major) !== "computer-science-b-s" || !checks || typeof checks !== "object") return checks;
  if (checks["cosc-1336"] == null && checks["math-2413"] == null) return checks;
  const map = {
    "cosc-1336": "computer-science-b-s-cosc-1336",
    "cosc-1437": "computer-science-b-s-cosc-1437",
    "cosc-2436": "computer-science-b-s-cosc-2436",
    "cosc-2425": "computer-science-b-s-cosc-2425",
    "cosc-3320": "computer-science-b-s-cosc-3320",
    "cosc-3340": "computer-science-b-s-cosc-3340",
    "cosc-3360": "computer-science-b-s-cosc-3360",
    "cosc-3380": "computer-science-b-s-cosc-3380",
    "math-2305": "computer-science-b-s-math-2305",
    "cosc-2305": "computer-science-b-s-cosc-2305",
    "cosc-4351": "computer-science-b-s-cosc-4351",
    "cosc-4353": "computer-science-b-s-cosc-4353",
    "math-2413": "computer-science-b-s-math-2413",
    "math-2414": "computer-science-b-s-math-2414",
    "math-3339": "computer-science-b-s-math-3339",
    "math-2318": "computer-science-b-s-math-2318",
    "math-3321": "computer-science-b-s-math-3321",
    "engl-1301": "computer-science-b-s-core-engl-1301",
    "engl-1302": "computer-science-b-s-core-engl-1302",
    "govt-2305": "computer-science-b-s-core-govt-2305",
    "govt-2306": "computer-science-b-s-core-govt-2306",
  };
  const next = { ...checks };
  for (const [from, to] of Object.entries(map)) {
    if (next[from]) next[to] = true;
    delete next[from];
  }
  return next;
}
