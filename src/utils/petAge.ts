const pad = (n: number) => String(n).padStart(2, "0");

/** Today as YYYY-MM-DD (same as the web's <input type="date"> value). */
export const todayInputValue = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Build a YYYY-MM-DD string from loose text parts. Returns null when not a real date. */
export function toIso(day: string, month: string, year: string): string | null {
  const d = parseInt(day, 10),
    m = parseInt(month, 10),
    y = parseInt(year, 10);
  if (!d || !m || !y || year.length !== 4) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d)
    return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

export const isoToParts = (iso?: string) => {
  const [y = "", m = "", d = ""] = (iso || "").split("-");
  return { day: d, month: m, year: y };
};

export const formatIsoDate = (iso?: string | null) => {
  if (!iso) return "";
  const { day, month, year } = isoToParts(iso);
  return `${day}/${month}/${year}`;
};

/** Whole years / months / days since the date of birth (same maths as the web). null for a bad or future date. */
export function getAgeParts(dobIso?: string, now = new Date()) {
  if (!dobIso) return null;
  const [y, m, d] = dobIso.split("-").map(Number);
  if (!y || !m || !d) return null;
  let years = now.getFullYear() - y;
  let months = now.getMonth() + 1 - m;
  let days = now.getDate() - d;
  if (days < 0) {
    months -= 1;
    days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return years < 0 ? null : { years, months, days };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "2 years 3 months", "5 months" or - for a newborn - "13 days". */
export const formatAgeFromDob = (dobIso?: string, now = new Date()) => {
  const p = getAgeParts(dobIso, now);
  if (!p) return "";
  if (p.years >= 1) return p.months > 0 ? `${plural(p.years, "year")} ${plural(p.months, "month")}` : plural(p.years, "year");
  if (p.months >= 1) return plural(p.months, "month");
  return plural(p.days, "day");
};

type AgeSource = { dob?: string; age?: string };

export function getPetAgeLabel(pet: AgeSource, fallback = "Age unknown") {
  const fromDob = formatAgeFromDob(pet.dob);
  return fromDob || pet.age || fallback;
}

export function getPetAgeYears(pet: AgeSource): number | null {
  const p = getAgeParts(pet.dob);
  if (p) return p.years + p.months / 12;
  if (!pet.age) return null;
  const y = /(\d+)\s*year/i.exec(pet.age),
    m = /(\d+)\s*month/i.exec(pet.age);
  if (!y && !m) return null;
  return (y ? +y[1] : 0) + (m ? +m[1] : 0) / 12;
}


/* Life stage: scaled to the animal's typical lifespan (a 1-year-old hamster is old, a dog that age is young). Same tables as the web. */
const LIFESPAN_YEARS: Record<string, number> = { dog: 13, cat: 15, rabbit: 9, horse: 28, bird: 12, parrot: 40, fish: 8, turtle: 50, hamster: 3, "guinea pig": 7, reptile: 15 };
const ANIMAL_ALIASES: Record<string, string> = { dogs: "dog", puppy: "dog", cats: "cat", kitten: "cat", rabbits: "rabbit", horses: "horse", birds: "bird", parrots: "parrot", fishes: "fish", "aquatic pet": "fish", turtles: "turtle", tortoise: "turtle", hamsters: "hamster", "guinea pigs": "guinea pig", reptiles: "reptile" };

export const getLifespanYears = (pet: { animalType?: string }) => {
  const raw = String(pet.animalType || "").trim().toLowerCase();
  return LIFESPAN_YEARS[ANIMAL_ALIASES[raw] || raw] || 12;
};

/** Age in decimal years (13 days -> 0.04, not rounded down to 0). */
export function getPetAgeDecimalYears(pet: AgeSource, now = new Date()): number | null {
  const p = getAgeParts(pet.dob, now);
  if (p) return p.years + p.months / 12 + p.days / 365;
  return getPetAgeYears({ age: pet.age });
}

/** Baby / Young / Adult / Senior for this animal. */
export function getPetLifeStage(pet: AgeSource & { animalType?: string }, now = new Date()) {
  const years = getPetAgeDecimalYears(pet, now);
  if (years === null) return "Unknown";
  const ratio = years / getLifespanYears(pet);
  return ratio < 0.08 ? "Baby" : ratio < 0.25 ? "Young" : ratio < 0.6 ? "Adult" : "Senior";
}

/** 0-1: how far through a typical lifespan the pet is; never empty when the age is known. */
export function getPetLifeProgress(pet: AgeSource & { animalType?: string }, now = new Date()) {
  const years = getPetAgeDecimalYears(pet, now);
  if (years === null) return 0;
  return Math.min(100, Math.max(3, Math.round((years / getLifespanYears(pet)) * 100))) / 100;
}

/* ------------------------- health / activity scores ------------------------- */
/** Bar colour of the health score: 80+ green (Healthy), 50-79 amber (Needs Care), below 50 red (Critical) - web healthBarColor. */
export const healthColor = (v?: number | null) => (v == null ? '#D1D5DB' : v >= 80 ? '#22C55E' : v >= 50 ? '#F59E0B' : '#EF4444');

/** "Healthy" / "Needs Care" / "Critical" / "No data". */
export const healthLabel = (v?: number | null) => (v == null ? 'No data' : v >= 80 ? 'Healthy' : v >= 50 ? 'Needs Care' : 'Critical');

/** "Active" / "Moderate" / "Low" / "No data" (80%+, 50-79%, below 50%). */
export const activityLabel = (v?: number | null) => (v == null ? 'No data' : v >= 80 ? 'Active' : v >= 50 ? 'Moderate' : 'Low');

const HEALTH_RULES = [
  ['Vaccinations', '-10 for each vaccine whose latest dose is overdue (max -30)'],
  ['Checkup', '-10 if the last vet visit was over 6 months ago, -20 if over a year'],
  ['Follow-up', "-10 if a doctor's follow-up date passed with no visit after it"],
  ['Recent illness', '-10 for an emergency or surgery visit in the last 30 days'],
  ['Care routine', 'up to -20 when care tasks are left undone (needs at least 5 tasks in 30 days)'],
];

/** The text of the web "How Health works" dialog, with what is lowering this pet's score right now. */
export function healthExplanation(pet: { name?: string; health?: number | null; healthFactors?: { label: string; points: string | number; detail: string }[] }): string {
  const lines = [
    `Health is a score out of 100 worked out from ${pet.name || 'your pet'}'s real records. It starts at 100 and loses points for:`,
    ...HEALTH_RULES.map(([n, r]) => `• ${n}: ${r}`),
    '80 or above is Healthy, 50 to 79 Needs Care, below 50 is Critical.',
    '',
  ];
  const factors = pet.healthFactors || [];
  if (pet.health == null) lines.push('Right now: No data yet. Add vaccinations, complete a vet visit or finish a few care tasks to start the score.');
  else if (!factors.length) lines.push(`Right now: ${pet.health}%. Nothing is lowering the score. Vaccinations, checkups and care routine are on track.`);
  else lines.push(`Right now: ${pet.health}%`, ...factors.map((f) => `${f.points} ${f.label} - ${f.detail}`));
  return lines.join('\n');
}

export const ACTIVITY_EXPLANATION = [
  "Activity is the share of this pet's care tasks completed over the last 30 days: daily care, medicine reminders, your own tasks and one-time schedules.",
  "Appointments don't count, and today's tasks only count once their time has passed. With no tasks yet it shows \"No data\". 80% or more is Active, 50 to 79% Moderate, below 50% Low.",
  'A low Activity score also lowers Health a little (up to 20 points).',
].join('\n\n');

/**
 * Why the add / edit pet form can't be saved ('' = fine) - web AddPet / EditPetDrawer rules.
 * Date of birth is required for a new pet and for a pet that already had one; an older pet saved without one can stay without.
 */
export function petFormError(f: { name: string; dob: string; gender: string; animalType: string; breed: string; weight: string | number }, dobRequired = true, today = todayInputValue()): string {
  if (!f.name.trim() || !f.gender || !f.animalType || !f.breed || !String(f.weight).trim()) return 'Please fill all required fields.';
  if (dobRequired && !f.dob) return 'Date of birth is required.';
  if (f.dob && f.dob > today) return "Date of birth can't be in the future.";
  if (!(Number(f.weight) > 0)) return 'Enter a valid weight.';
  return '';
}

/** Doctor's vaccination form (web VaccinationModal): name and date are required; the next due date can't be before it. '' = fine. */
export function vaccinationFormError(f: { vaccineName: string; vaccinationDate: string; nextDueDate: string; doseNumber: string }) {
  if (!f.vaccineName.trim()) return 'Please enter the vaccine name.';
  if (!f.vaccinationDate) return 'Please choose the vaccination date.';
  if (f.doseNumber && !(Number(f.doseNumber) >= 1)) return 'Dose number must be 1 or more.';
  if (f.nextDueDate && f.nextDueDate < f.vaccinationDate) return "The next due date can't be before the vaccination date.";
  return '';
}
