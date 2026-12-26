/**
 * The mastery tracker: localStorage-persisted record of visited routes,
 * completed labs, and quiz results, with JSON export/import, CSV export,
 * and a reset. Timestamps are ISO 8601; the shape is versioned so future
 * imports stay forward-compatible.
 */
const KEY = "dgw.mastery.v1";

export interface QuizRecord {
  score: number;
  total: number;
  timestamp: string;
}

export interface MasteryState {
  version: 1;
  visited: Record<string, string>; // route id -> ISO timestamp
  labs: Record<string, string>; // lab id -> ISO timestamp
  quiz: Record<string, QuizRecord>; // quiz id -> record
  updatedAt: string;
}

export function emptyMastery(): MasteryState {
  return { version: 1, visited: {}, labs: {}, quiz: {}, updatedAt: new Date().toISOString() };
}

export function loadMastery(): MasteryState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyMastery();
    const parsed = JSON.parse(raw) as MasteryState;
    if (parsed.version !== 1 || typeof parsed !== "object") return emptyMastery();
    return {
      version: 1,
      visited: parsed.visited ?? {},
      labs: parsed.labs ?? {},
      quiz: parsed.quiz ?? {},
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return emptyMastery();
  }
}

function save(state: MasteryState): MasteryState {
  const next = { ...state, updatedAt: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function markVisited(routeId: string, state?: MasteryState): MasteryState {
  const current = state ?? loadMastery();
  if (current.visited[routeId]) return current;
  return save({ ...current, visited: { ...current.visited, [routeId]: new Date().toISOString() } });
}

export function markLabComplete(labId: string, state?: MasteryState): MasteryState {
  const current = state ?? loadMastery();
  const next = { ...current };
  if (next.labs[labId]) {
    // toggling off = mark incomplete
    const labs = { ...next.labs };
    delete labs[labId];
    return save({ ...next, labs });
  }
  return save({ ...current, labs: { ...current.labs, [labId]: new Date().toISOString() } });
}

export function recordQuiz(quizId: string, score: number, total: number, state?: MasteryState): MasteryState {
  const current = state ?? loadMastery();
  return save({
    ...current,
    quiz: {
      ...current.quiz,
      [quizId]: { score, total, timestamp: new Date().toISOString() },
    },
  });
}

export function resetMastery(): MasteryState {
  return save(emptyMastery());
}

/** Import validation: rejects shapes we cannot trust rather than merging
 * silently. Returns the imported state, or throws with a readable message. */
export function importMastery(json: string): MasteryState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("not valid JSON");
  }
  const p = parsed as Partial<MasteryState>;
  if (!p || typeof p !== "object") throw new Error("expected an object");
  if (p.version !== 1) throw new Error("unsupported mastery version");
  for (const key of ["visited", "labs"] as const) {
    const value = (p as Record<string, unknown>)[key];
    if (value !== undefined && (typeof value !== "object" || value === null || Array.isArray(value))) {
      throw new Error(`field "${key}" must be an object`);
    }
    const entries = Object.values((value ?? {}) as Record<string, unknown>);
    if (entries.some((v) => typeof v !== "string")) {
      throw new Error(`field "${key}" must map ids to timestamps`);
    }
  }
  const quiz = (p.quiz ?? {}) as Record<string, unknown>;
  for (const [id, rec] of Object.entries(quiz)) {
    const r = rec as Partial<QuizRecord>;
    if (
      typeof r.score !== "number" ||
      typeof r.total !== "number" ||
      r.score < 0 ||
      r.total <= 0 ||
      r.score > r.total
    ) {
      throw new Error(`quiz record "${id}" has an invalid score/total`);
    }
  }
  return save({
    version: 1,
    visited: (p.visited ?? {}) as Record<string, string>,
    labs: (p.labs ?? {}) as Record<string, string>,
    quiz: quiz as Record<string, QuizRecord>,
    updatedAt: new Date().toISOString(),
  });
}

export function exportMastery(): string {
  return JSON.stringify(loadMastery(), null, 1);
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function masteryCsv(): string {
  const state = loadMastery();
  const rows: string[] = ["kind,id,timestamp,score,total"];
  for (const [id, ts] of Object.entries(state.visited)) {
    rows.push([csvCell("visited"), csvCell(id), csvCell(ts), "", ""].join(","));
  }
  for (const [id, ts] of Object.entries(state.labs)) {
    rows.push([csvCell("lab"), csvCell(id), csvCell(ts), "", ""].join(","));
  }
  for (const [id, rec] of Object.entries(state.quiz)) {
    rows.push([csvCell("quiz"), csvCell(id), csvCell(rec.timestamp), String(rec.score), String(rec.total)].join(","));
  }
  return rows.join("\n") + "\n";
}

export function downloadText(filename: string, text: string, mime = "application/json"): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
