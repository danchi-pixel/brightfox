import type { Lesson, Question } from "../science/types";
import { shuffle } from "../science/session";

export const modes = {
  diagnostic: "Začetni preizkus", practice: "Učenje po korakih", atlas: "Nemi zemljevidi in slike",
  explain: "Razloži po svoje", cards: "Kartice", review: "Moje težje naloge",
  trial: "Kratki preizkus", mock: "Poskusni test", summit: "Vzpon na vrh", finish: "Za samozavest",
};
export type Mode = keyof typeof modes;
export const exams: Mode[] = ["diagnostic", "trial", "mock"];
export type Unit = Lesson & { concepts: Record<string, string>; visual: string; weight: number; trick: string };
export type Exercise = Question & { concept: string; visual?: string; tag?: string; fixes?: string[] };
export type Figure = { scene: string; alt: string; points: Record<string, [number, number]> };
export type Adventure = {
  title: string; lessons: Unit[]; questions: Exercise[]; figures: Record<string, Figure>;
  sources: { id: string; label: string }[]; review_notes: string[];
};
export type Answer = {
  id: string; values: string[]; ok?: boolean; day: string; hints: number; self_check: boolean;
  tries?: number; first_wrong?: string[]; revealed?: boolean; skipped?: boolean; mastered_day?: string;
};
export type Run = {
  queue: string[]; mode: Mode; day: string; answers: Answer[]; seconds: number; timed: boolean;
  hints: number; complete?: boolean; pending?: Answer & { retrying?: boolean };
  review?: { number: number; queue: string[]; index: number };
};
export type Progress = { revision: number; test_date: string; current: Run | null; history: Run[]; seconds: Record<string, number> };
export type Change = {
  action: "start" | "hint" | "answer" | "discard" | "date" | "pause" | "read"
    | "retry" | "reveal" | "skip" | "next" | "round" | "finish"; question?: string;
  values?: string[]; self_mark?: boolean; queue?: string[]; mode?: Mode; timed?: boolean; test_date?: string; replace?: boolean;
};
export const levels = ["Še brez vaje", "Potrebujem vajo", "Napredujem", "Dobro razumem", "Obvladam"];
export const percent = (n: number, total: number) => total ? Math.round(100 * n / total) : 0;
export const assisted = (a: Answer) => !!a.hints || !!a.revealed;
export const firstTry = (a: Answer) => !!a.ok && !a.first_wrong && !a.skipped && !assisted(a);
export const needsReview = (a: Answer) => !firstTry(a) && !a.mastered_day;
export const score = (a: Answer[]) => percent(a.filter(firstTry).length, a.length);
export function summary(answers: Answer[]) {
  return {
    completed: answers.filter(a => a.tries !== 0 && !a.skipped).length,
    first: answers.filter(firstTry).length,
    retried: answers.filter(a => a.ok && a.first_wrong && !assisted(a)).length,
    helped: answers.filter(a => a.ok && assisted(a)).length,
    skipped: answers.filter(a => a.skipped).length,
    recovered: answers.filter(a => a.mastered_day).length,
    remaining: answers.filter(needsReview),
  };
}
export function outcome(a: Answer) {
  if (a.skipped) return "Preskočeno";
  if (a.ok && assisted(a)) return "Pravilno s pomočjo";
  if (a.ok && a.first_wrong) return "Pravilno po ponovnem poskusu";
  if (a.revealed) return "Ogled rešitve";
  if (a.self_check) return a.ok ? "Znam razložiti" : "Še vadim";
  return a.ok ? "Pravilno v prvo" : "Še vadim";
}
export const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
export const timeText = (seconds: number) => Math.floor(seconds / 60) + " min " + seconds % 60 + " s";
export const independent = (a: Answer) => firstTry(a) && !a.self_check;
export const assessed = (a: Answer) => !a.self_check && a.ok !== undefined;
export const exam = (run: Run) => exams.includes(run.mode);
export const testing = (run: Run) => exam(run) && !run.review;
export const shortDate = (d: string) => d.split("-").reverse().map(Number).join(". ");

export function analyse(bank: Adventure, state: Progress, today: string) {
  const byId = Object.fromEntries(bank.questions.map(q => [q.id, q]));
  const attempts = [...state.history, ...(state.current ? [state.current] : [])]
    .flatMap(run => run.pending && !run.review ? [...run.answers, run.pending] : run.answers)
    .filter(a => byId[a.id] && a.ok !== undefined);
  const graded = attempts.filter(assessed);
  // Keep the latest outcome per question. Another question on the same
  // concept can improve understanding without clearing this particular miss.
  const pendingById = new Map<string, Answer>();
  for (const a of graded) {
    pendingById.delete(a.id);
    if (needsReview(a)) pendingById.set(a.id, a);
  }
  const outstanding = [...pendingById.values()];
  const weakConcepts = new Set(outstanding.map(a => byId[a.id].concept));
  let xp = 0;
  const concepts = bank.lessons.flatMap(l => Object.entries(l.concepts).map(([id, title]) => {
    const evidence = graded.filter(a => byId[a.id].concept === id);
    const wins = new Set<string>(), variations = new Set<string>();
    let level = 0, peak = 0, corrected = false, harder = false;
    for (const a of evidence) {
      if (!independent(a)) {
        level = 1;
        wins.clear();
        variations.clear();
        harder = false;
      } else {
        if (level === 1) corrected = true;
        wins.add(a.day);
        variations.add(a.id);
        harder ||= byId[a.id].difficulty >= 2;
        level = harder && variations.size >= 2 ? (wins.size >= 2 ? 4 : 3) : 2;
      }
      peak = Math.max(peak, level);
    }
    // Review is evidence of recovery, never a second scored attempt or another day of mastery.
    const last = evidence.at(-1);
    if (last?.mastered_day) level = 2;
    corrected ||= evidence.some(a => !!a.mastered_day);
    xp += new Set(evidence.filter(a => a.tries !== 0).map(a => a.id)).size * 2
      + new Set(evidence.filter(independent).map(a => a.id)).size * 8 + (corrected ? 5 : 0);
    const due = !!last && days(last.mastered_day ?? last.day, today) >= [0, 0, 1, 1, Math.min(7, 2 ** (wins.size - 1))][level];
    return { id, title, lesson: l.id, level, peak, due, corrected, last, evidence };
  }));
  const lessons = bank.lessons.map(unit => {
    const parts = concepts.filter(c => c.lesson === unit.id);
    const seen = parts.filter(c => c.level > 0).length;
    const mastered = parts.filter(c => c.level === 4).length;
    return { ...unit, parts, seen, mastered, star: parts.every(c => c.peak >= 3),
      readiness: percent(parts.reduce((v, c) => v + [0, 0, 1, 2, 3][c.level], 0), parts.length * 3) };
  });
  const ranked = lessons.filter(l => l.seen).sort((a, b) => a.readiness - b.readiness);
  const weak = concepts.filter(c => weakConcepts.has(c.id));
  const finished = state.history.filter(r => r.complete);
  if (state.current?.review) finished.push(state.current);
  const mocks = finished.filter(r => r.mode === "mock");
  const best = Math.max(0, ...mocks.map(r => score(r.answers)));
  const stars = lessons.filter(l => l.star).length;
  const mastered = concepts.filter(c => c.level === 4).length;
  const seen = concepts.filter(c => c.level > 0).length;
  const readiness = percent(concepts.reduce((v, c) => v + [0, 0, 1, 2, 3][c.level], 0), concepts.length * 3);
  const remaining = days(today, state.test_date);
  const day = Math.max(1, Math.min(4, 5 - remaining));
  // Balance the two introduction days by the workload supplied with each unit.
  const split = lessons.findIndex((_, i) => lessons.slice(0, i + 1).reduce((s, l) => s + l.weight, 0)
    >= lessons.reduce((s, l) => s + l.weight, 0) / 2) + 1;
  const first = lessons.slice(0, split).map(l => l.id);
  const now = finished.filter(r => r.answers.at(-1)?.day === today);
  const did = (mode: Mode) => now.some(r => r.mode === mode);
  const isNew = !finished.some(r => r.mode === "diagnostic") && !graded.length;
  const pending = concepts.filter(c => !c.level && (day > 1 || first.includes(c.lesson)));
  const mission: Mode = isNew ? "diagnostic"
    : day === 4 && !did("mock") ? "mock"
    : day === 3 && !did("trial") && (!weak.length || did("review")) ? "trial"
    : weak.length && (!did("review") || (day !== 4 && !pending.length)) ? "review"
    : day === 4 && !did("finish") ? "finish"
    : day === 2 && !did("atlas") && did("practice") ? "atlas" : "practice";
  return { byId, attempts, graded, concepts, lessons, ranked, weak, outstanding, finished, mocks, best, xp, stars, mastered,
    readiness, seen, remaining, day, first, mission, today, now, champion: best >= 80 && concepts.every(c => c.peak >= 2) };
}
export type Stats = ReturnType<typeof analyse>;

export function makeQueue(bank: Adventure, s: Stats, mode: Mode, lesson?: string) {
  if (mode === "review" && !lesson && s.outstanding.length) {
    const ids = s.outstanding.map(a => a.id);
    if (ids.length > 1 && ids[0] === s.attempts.at(-1)?.id) ids.push(ids.shift()!);
    return ids.slice(0, 12);
  }
  let pool = shuffle(bank.questions.filter(q => !lesson || q.topic === lesson));
  if (exams.includes(mode)) {
    // Stratify by topic and difficulty. Rotate formats, preferring less recently tested questions.
    const result: Exercise[] = [];
    const recent = s.finished.filter(exam).at(-1)?.queue ?? [];
    const select = (items: Exercise[]) => items.sort((a, b) => Number(recent.includes(a.id)) - Number(recent.includes(b.id)))[0];
    for (const [i, l] of shuffle(bank.lessons).entries()) {
      const unit = pool.filter(q => q.topic === l.id && q.kind !== "oral");
      const easy = unit.filter(q => q.difficulty === 1);
      const hard = unit.filter(q => q.difficulty > 1);
      const basic = select(easy.length ? easy : unit);
      const harder = hard.filter(q => q.concept !== basic.concept);
      const target = i % 3 ? 3 : 2;
      const choice = (harder.length ? harder : hard).filter(q => q.difficulty === target);
      const applied = select(choice.length ? choice : hard.length ? hard : unit);
      if (mode === "mock") result.push(basic, applied);
      else result.push(mode === "trial" && i % 3 !== 0 ? applied : basic);
    }
    return shuffle([...new Set(result.map(q => q.id))]);
  }
  if (mode === "cards") pool = pool.filter(q => q.card);
  else if (mode === "explain") pool = pool.filter(q => q.kind === "oral");
  else pool = pool.filter(q => q.kind !== "oral");
  if (mode === "atlas") pool = pool.filter(q => q.visual);
  if (mode === "summit") pool = pool.filter(q => q.difficulty === 3);
  if (mode === "finish") pool = pool.filter(q => q.difficulty === 1);
  const concepts = shuffle(s.concepts);
  const priority = (c: typeof concepts[number]) => {
    if (mode === "finish") return -c.level;
    if (c.level === 1) return 0;
    if (c.due) return 1;
    if (!c.level) return s.day !== 1 || s.first.includes(c.lesson) ? 2 : 4;
    return c.level === 4 ? 6 : 3;
  };
  const groups = concepts.sort((a, b) => priority(a) - priority(b)).map(c => {
    const goal = c.level < 2 ? 1 : c.level === 2 ? 2 : 3;
    const rank = (q: Exercise) => {
      const count = s.attempts.filter(a => a.id === q.id).length;
      return Math.abs(q.difficulty - goal) * 2 + (c.last?.id === q.id ? 4 : 0) + count * 2;
    };
    return pool.filter(q => q.concept === c.id).sort((a, b) => rank(a) - rank(b));
  });
  const result: string[] = [];
  while (groups.some(g => g.length)) for (const group of groups) {
    const q = group.shift();
    if (q) result.push(q.id);
  }
  return result.slice(0, mode === "finish" ? 5 : mode === "explain" ? 4 : mode === "cards" ? 8 : 12);
}
