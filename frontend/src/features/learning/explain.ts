/** How deep the notes explain: the learner's last choice, kept on this device. */
import type { StudySection } from "./api";

export type Explain = "simple" | "text" | "detailed";
export const EXPLAIN: Explain[] = ["simple", "text", "detailed"];

const key = (lid: number) => `uc-explain-${lid}`;

export function loadExplain(lid: number): Explain {
  try {
    const v = localStorage.getItem(key(lid)) as Explain;
    return EXPLAIN.includes(v) ? v : "text";
  } catch {
    return "text";
  }
}

export function saveExplain(lid: number, v: Explain) {
  try {
    localStorage.setItem(key(lid), v);
  } catch {
    // Private mode: the choice lasts until the page closes.
  }
}

/** The levels a topic really has; a single one means no switch. */
export function levelsOf(sections: StudySection[]): Explain[] {
  return EXPLAIN.filter((l) => l === "text" || sections.some((s) => s[l]));
}

export const sectionText = (s: StudySection, level: Explain) => s[level] ?? s.text;
