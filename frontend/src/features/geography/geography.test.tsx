// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyse, makeQueue, type Adventure, type Answer, type Progress, type Run } from "./engine";
import { QuestionView } from "./Player";

const bank: Adventure = JSON.parse(readFileSync("../backend/app/content/data/families/danijel/topics/2026-12-14-erik-geografija.json", "utf8")).adventure;
const blank: Progress = { history: [], current: null, test_date: "2026-12-18", revision: 0, seconds: {} };
const run: Run = { queue: ["veda-1"], mode: "practice", hints: 0, answers: [], seconds: 0, timed: false, day: "2026-12-14" };
const evidence = (id: string, day = run.day, hints = 0): Answer => ({ id, day, ok: true, values: [], hints, self_check: false });
const stats = (...answers: Answer[]) => analyse(bank, { ...blank, history: [{ ...run, answers, complete: true }] }, "2026-12-15");
afterEach(cleanup);

describe("Geography scheduling and evidence", () => {
  it("uses the nearest study day and balances both introductory days", () => {
    const s = analyse(bank, blank, run.day);
    expect(s.day).toBe(1);
    expect(s.mission).toBe("diagnostic");
    expect(s.remaining).toBe(4);
    expect(s.first.length).toBeGreaterThan(3);
    expect(s.first.length).toBeLessThan(9);
    const started = { ...blank, history: [{ ...run, complete: true, answers: [evidence("veda-1")] }] };
    expect(analyse(bank, started, "2026-12-16").mission).toBe("trial");
    expect(analyse(bank, started, "2026-12-17").mission).toBe("mock");
  });

  it("requires different days and different forms, without losing earned rewards", () => {
    const a = evidence("veda-1"), b = evidence("veda-2"), c = evidence("veda-2","2026-12-15");
    expect(stats(a,a).concepts[0].level).toBe(2);
    expect(stats(a,b).concepts[0].level).toBe(3);
    expect(stats(a,c).concepts[0].level).toBe(4);
    const helped = stats(a,c,{ ...b, hints:1 });
    expect(helped.concepts[0]).toMatchObject({ level:1, peak:4, due:true });
    expect(makeQueue(bank, helped, "review")[0]).toBe(b.id);
    expect(stats({ ...a, self_check:true }).xp).toBe(0);
    expect(stats({ ...a, ok:undefined }).graded).toHaveLength(0);
    expect(stats(a,a).xp).toBe(stats(a).xp);
  });

  it("covers every unit with mixed formats and independent questions on each full test", () => {
    const s = stats();
    for (let i=0; i<20; i++) {
      const ids = makeQueue(bank, s, "mock");
      expect(new Set(ids).size).toBe(24);
      const questions = ids.map(id => s.byId[id]);
      expect(new Set(questions.map(q => q.kind)).size).toBeGreaterThan(1);
      expect(questions.some(q => q.kind === "oral")).toBe(false);
      for (const l of bank.lessons) {
        const part = questions.filter(q => q.topic === l.id);
        expect(part).toHaveLength(2);
        expect(part.some(q => q.difficulty === 1)).toBe(true);
        expect(part.some(q => q.difficulty > 1)).toBe(true);
      }
    }
    for (const lesson of bank.lessons) {
      expect(makeQueue(bank,s,"cards",lesson.id).length).toBeGreaterThan(0);
      expect(makeQueue(bank,s,"practice",lesson.id).every(id => s.byId[id].topic === lesson.id)).toBe(true);
    }
    expect(makeQueue(bank,s,"atlas").every(id => s.byId[id].visual)).toBe(true);
  });
});

describe("Geography player", () => {
  it("requires a correction for a false answer and hides solutions and hints on tests", () => {
    const q = bank.questions.find(q => q.correct?.[0] === "Ne drži")!;
    const submit = vi.fn();
    render(<QuestionView q={q} bank={bank} run={{...run,mode:"mock"}} busy={false} hint={vi.fn()} submit={submit}/>);
    expect(screen.queryByText(q.answer)).toBeNull();
    expect(screen.queryByText(/Namig/)).toBeNull();
    fireEvent.click(screen.getByText("Ne drži"));
    const next = screen.getByRole("button",{name:"Oddaj preizkus"});
    expect(next.hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByRole("combobox"), {target:{value:q.fixes![0]}});
    fireEvent.click(next);
    expect(submit).toHaveBeenCalledWith(["Ne drži",q.fixes![0]]);
    expect(screen.queryByText(q.answer)).toBeNull();
  });

  it("exposes map points as buttons and sends the selected point", () => {
    const q = bank.questions.find(q => q.tag === "Afrika")!;
    const submit = vi.fn();
    render(<QuestionView q={q} bank={bank} run={run} busy={false} hint={vi.fn()} submit={submit}/>);
    fireEvent.click(screen.getByRole("button",{name:"D"}));
    fireEvent.click(screen.getByText("Preveri odgovor"));
    expect(submit).toHaveBeenCalledWith(["D"]);
  });

  it("keeps flashcards two-sided and assessed separately", () => {
    const q = bank.questions.find(q => q.card)!;
    const submit = vi.fn();
    render(<QuestionView q={q} bank={bank} run={{...run, mode:"cards"}} busy={false} hint={vi.fn()} submit={submit}/>);
    expect(screen.queryByText(q.answer)).toBeNull();
    fireEvent.click(screen.getByText("Obrni kartico"));
    expect(screen.getByText(q.answer)).toBeTruthy();
    fireEvent.click(screen.getByText("Znam razložiti"));
    expect(submit).toHaveBeenCalledWith([], true);
  });
});
