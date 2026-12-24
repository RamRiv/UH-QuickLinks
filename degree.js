// Major-specific degree helpers. The checklist follows the NSM B.S. Computer Science
// form the department links from the program page. It is a personal tracker, not an
// official audit. My Degree Planner and an advisor stay the official sources.

export const CATALOG_YEARS = [
  {
    id: "2025-2026",
    catalogUrl: "https://publications.uh.edu/preview_program.php?catoid=56&poid=18897&returnto=21172",
    mapUrl: "https://www.uh.edu/retention-graduation-initiatives/uhin4/maps/_maps-documents/2025-2056/nsm/nsm_computer-science-bs-2025-2026.pdf",
  },
  {
    id: "2024-2025",
    catalogUrl: "https://publications.uh.edu/preview_program.php?catoid=52&poid=17791&returnto=19557",
    mapUrl: "https://www.uh.edu/retention-graduation-initiatives/uhin4/maps/_maps-documents/2024-205/nsm-computer-science-bs-2024-2025.pdf",
  },
  {
    id: "2023-2024",
    catalogUrl: "https://publications.uh.edu/preview_program.php?catoid=49&poid=16747&returnto=18375",
    mapUrl: "https://www.uh.edu/provost/students/retention-and-graduation-initiatives/uhin4/maps/_maps-documents/2023-2024/nsm_computer-science-bs--2023-20241.pdf",
  },
];

export const MAJORS = [
  { id: "general", label: "General UH" },
  { id: "cs", label: "Computer Science, B.S." },
];

const PLANNER_URL = "https://www.uh.edu/one-stop/courses-enrollment/my-degree-planner/";
const ADVISEMENT_URL = "https://www.uh.edu/one-stop/courses-enrollment/the-new-myuh/info-for-students/academic-advisement-report/";

// Links added when a student picks Computer Science. Catalog and map URLs depend on the year.
export function majorLinks(major, catalogYear) {
  const shared = [
    { id: "degree-planner", title: "My Degree Planner", url: PLANNER_URL, tags: "degree plan audit progress graduation myuh", pinned: false },
    { id: "advisement", title: "Advisement Report", url: ADVISEMENT_URL, tags: "degree progress audit transcript requirements", pinned: false },
  ];
  if (major !== "cs") return shared;

  const year = CATALOG_YEARS.find((y) => y.id === catalogYear) || CATALOG_YEARS[0];
  return [
    { id: "cs-program", title: "B.S. Computer Science", url: "https://www.uh.edu/nsm/computer-science/undergraduate/programs/bs-cs/", tags: "major degree plan cosc", pinned: false },
    { id: "cs-checklist", title: "CS Degree Checklist", url: "https://www.uh.edu/nsm/students/undergraduate/advising/forms/cosc-bs.pdf", tags: "degree plan checklist cosc requirements", pinned: false },
    { id: "cs-catalog", title: `CS Catalog ${year.id}`, url: year.catalogUrl, tags: "catalog degree requirements cosc", pinned: false },
    { id: "cs-map", title: `CS Academic Map ${year.id}`, url: year.mapUrl, tags: "uhin4 map degree plan semester", pinned: false },
    { id: "cs-advising", title: "CS Advising", url: "https://www.uh.edu/nsm/computer-science/undergraduate/advising/", tags: "advisor advising cosc appointment", pinned: false },
    ...shared,
  ];
}

// Required rows and choice groups from the NSM checklist (form labeled 23-24 catalog).
export const CS_CHECKLIST = [
  {
    id: "cosc",
    title: "Computer Science",
    items: [
      { id: "cosc-1336", label: "COSC 1336 · Computer Science and Programming" },
      { id: "cosc-1437", label: "COSC 1437 · Introduction to Programming" },
      { id: "cosc-2436", label: "COSC 2436 · Programming and Data Structures" },
      { id: "cosc-2425", label: "COSC 2425 · Computer Organization and Architecture" },
      { id: "cosc-3320", label: "COSC 3320 · Algorithms and Data Structures" },
      { id: "cosc-3340", label: "COSC 3340 · Automata and Computability" },
      { id: "cosc-3360", label: "COSC 3360 · Fundamentals of Operating Systems" },
      { id: "cosc-3380", label: "COSC 3380 · Database Systems" },
    ],
    choices: [
      {
        id: "discrete",
        label: "Discrete math or computing structures",
        options: [
          { id: "math-2305", label: "MATH 2305 · Discrete Mathematics" },
          { id: "cosc-2305", label: "COSC 2305 · Computing Structures" },
        ],
      },
      {
        id: "software",
        label: "Software engineering course",
        options: [
          { id: "cosc-4351", label: "COSC 4351 · Fundamentals of Software Engineering" },
          { id: "cosc-4353", label: "COSC 4353 · Software Design" },
        ],
      },
    ],
    slots: [
      { id: "elective-1", label: "Advanced COSC elective 1" },
      { id: "elective-2", label: "Advanced COSC elective 2" },
      { id: "elective-3", label: "Advanced COSC elective 3" },
      { id: "elective-4", label: "Advanced COSC elective 4" },
      { id: "elective-5", label: "Advanced COSC elective 5" },
    ],
  },
  {
    id: "math",
    title: "Mathematics",
    items: [
      { id: "math-2413", label: "MATH 2413 · Calculus I" },
      { id: "math-2414", label: "MATH 2414 · Calculus II" },
      { id: "math-3339", label: "MATH 3339 · Statistics for the Sciences" },
    ],
    choices: [
      {
        id: "linear",
        label: "Linear algebra or engineering math",
        options: [
          { id: "math-2318", label: "MATH 2318 · Linear Algebra" },
          { id: "math-3321", label: "MATH 3321 · Engineering Mathematics" },
        ],
      },
    ],
  },
  {
    id: "science",
    title: "NSM natural sciences",
    slots: [
      { id: "nsm-lab-1", label: "NSM natural science lab" },
      { id: "nsm-lab-2", label: "NSM natural science lab" },
      { id: "nsm-lec-1", label: "NSM natural science lecture" },
      { id: "nsm-lec-2", label: "NSM natural science lecture" },
      { id: "nsm-lec-3", label: "NSM natural science lecture" },
      { id: "nsm-lec-4", label: "NSM natural science lecture" },
    ],
  },
  {
    id: "core",
    title: "Core",
    items: [
      { id: "engl-1301", label: "ENGL 1301 · First Year Writing I" },
      { id: "engl-1302", label: "ENGL 1302 · First Year Writing II" },
      { id: "hist-1", label: "American History" },
      { id: "hist-2", label: "American History" },
      { id: "govt-2305", label: "GOVT 2305 · U.S. Government" },
      { id: "govt-2306", label: "GOVT 2306 · U.S. and Texas Constitutions" },
      { id: "core-lpc", label: "Language, Philosophy & Culture" },
      { id: "core-sbs", label: "Social & Behavioral Sciences" },
      { id: "core-wid", label: "Writing in the Disciplines" },
    ],
  },
  {
    id: "capstone",
    title: "NSM capstone",
    note: "Courses used for a capstone sequence do not also count as advanced COSC electives.",
    choices: [
      {
        id: "capstone-path",
        label: "Capstone path",
        options: [
          { id: "cap-software", label: "Software: COSC 4353 and COSC 4354 or 4355" },
          { id: "cap-data", label: "Data science: COSC 3337 and COSC 4337" },
          { id: "cap-game", label: "Game development: COSC 4358 and COSC 4359" },
          { id: "cap-minor", label: "Approved minor" },
          { id: "cap-double", label: "Double major" },
          { id: "cap-dual", label: "Dual degree" },
          { id: "cap-research", label: "Senior research: COSC 3396 and COSC 4396" },
          { id: "cap-honors", label: "Senior honors thesis: COSC 3399 and COSC 4399" },
          { id: "cap-teach", label: "teachHOUSTON" },
        ],
      },
    ],
  },
];

function groupUnits(group) {
  const units = [];
  for (const item of group.items || []) units.push({ id: item.id });
  for (const slot of group.slots || []) units.push({ id: slot.id });
  for (const choice of group.choices || []) units.push({ id: choice.id, options: choice.options.map((o) => o.id) });
  return units;
}

export function checklistProgress(checks) {
  let done = 0;
  let total = 0;
  for (const group of CS_CHECKLIST) {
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
