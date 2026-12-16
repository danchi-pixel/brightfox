// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyse, makeQueue, score, summary, outcome, type Adventure, type Answer, type Progress, type Run } from "./engine";
import { Player, QuestionView, Results } from "./Player";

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

  it("brings back specific unresolved questions once, even after success on a related task", () => {
    const skipped = { ...evidence("veda-1"), skipped:true, ok:false, tries:0 };
    const other = evidence("veda-2");
    const assisted = evidence("teren-1",run.day,1);
    const s = stats(skipped, skipped, other, assisted);
    expect(makeQueue(bank, s, "review")).toEqual(["veda-1","teren-1"]);
    expect(stats(skipped,other,evidence("veda-1"),{...assisted, mastered_day:run.day}).outstanding).toEqual([]);
  });
});

describe("Geography player", () => {
  it("requires a correction for a false answer and hides solutions and hints on tests", () => {
    const q = bank.questions.find(q => q.correct?.[0] === "Ne drži")!;
    const submit = vi.fn();
    render(<QuestionView q={q} bank={bank} run={{...run,mode:"mock"}} busy={false} hint={vi.fn()} skip={vi.fn()} showAnswer={vi.fn()} submit={submit}/>);
    expect(screen.queryByText(q.answer)).toBeNull();
    expect(screen.queryByText(/Namig/)).toBeNull();
    expect(screen.queryByText("Pokaži pravilen odgovor")).toBeNull();
    expect(screen.getByText("Preskoči in oddaj")).toBeTruthy();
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
    render(<QuestionView q={q} bank={bank} run={run} busy={false} hint={vi.fn()} skip={vi.fn()} showAnswer={vi.fn()} submit={submit}/>);
    fireEvent.click(screen.getByRole("button",{name:"D"}));
    fireEvent.click(screen.getByText("Preveri odgovor"));
    expect(submit).toHaveBeenCalledWith(["D"]);
  });

  it("keeps flashcards two-sided and assessed separately", () => {
    const q = bank.questions.find(q => q.card)!;
    const submit = vi.fn();
    render(<QuestionView q={q} bank={bank} run={{...run, mode:"cards"}} busy={false} hint={vi.fn()} skip={vi.fn()} showAnswer={vi.fn()} submit={submit}/>);
    expect(screen.queryByText(q.answer)).toBeNull();
    fireEvent.click(screen.getByText("Obrni kartico"));
    expect(screen.getByText(q.answer)).toBeTruthy();
    fireEvent.click(screen.getByText("Znam razložiti"));
    expect(submit).toHaveBeenCalledWith([], true);
  });
});

describe("Forgiving practice", () => {
  const geo = stats();
  const view = (session: Run, save = vi.fn()) => <Player bank={bank} stats={geo} run={session}
    busy={false} save={save} done={vi.fn()} pause={vi.fn()} home={vi.fn()} elapsed={0}/>;
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const wrong = { ...evidence("celine-4"), ok:false, tries:1, first_wrong:["A"], values:["A"] };
  const practice = { ...run, queue:[wrong.id], pending:wrong };

  it("keeps all three choices visible after a miss and only highlights the map on reveal", () => {
    const save = vi.fn();
    const { container, rerender } = render(view(practice, save));
    expect(screen.queryByText(geo.byId[wrong.id].answer)).toBeNull();
    expect(container.querySelector("[data-correct]")).toBeNull();
    click("Poskusi znova");
    click("Nadaljuj");
    click("Pokaži pravilen odgovor");
    expect(save.mock.calls.map(([body]) => body.action)).toEqual(["retry","next","reveal"]);
    rerender(view({ ...practice, pending:{...wrong, revealed:true} },save));
    expect(container.querySelector("[data-correct]")?.textContent).toBe("D✓");
    expect(screen.getByText(geo.byId[wrong.id].answer)).toBeTruthy();
    click("Nadaljuj");
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ action:"next", question:wrong.id }));
  });

  it.each(["choice","fill","boolean","match","sort","label","oral","cards","map"])("can skip an incomplete %s", kind => {
    const q = bank.questions.find(p => kind === "cards" ? p.card : kind === "map" ? p.tag : p.kind === kind)!;
    const save = vi.fn();
    render(view({ ...run, mode:kind === "cards" ? "cards" : "practice", queue:[q.id] },save));
    click("Preskoči za zdaj");
    expect(save).toHaveBeenCalledWith(expect.objectContaining({action:"skip",question:q.id}));
  });

  it("returns to the same input for a retry, including on the last question", () => {
    const save = vi.fn();
    const pending = { ...wrong, id:"veda-2", values:["atlas"], retrying:true };
    render(view({ ...run, queue:[pending.id], pending },save));
    const input = screen.getByRole("textbox") as HTMLInputElement;
    expect(input.value).toBe("atlas");
    fireEvent.change(input, { target:{ value:"geografija" } });
    click("Preveri odgovor");
    expect(save).toHaveBeenCalledWith(expect.objectContaining({action:"answer",question:pending.id,values:["geografija"]}));
  });

  it("offers a real exit during and between optional review rounds, including after a mock", () => {
    const save = vi.fn();
    const active: Run = { ...run, mode:"mock", queue:[wrong.id], answers:[wrong], review:{number:1,queue:[wrong.id],index:0} };
    const { rerender } = render(view(active,save));
    expect(screen.getByText(/Odlično!/)).toBeTruthy();
    expect(screen.getByText(/Rezultat · 0\/1/)).toBeTruthy();
    click("Namig 1");
    click("Zaključi vajo");
    rerender(view({ ...active, review:{number:1,queue:[wrong.id],index:1} },save));
    expect(screen.queryByText("Preveri odgovor")).toBeNull();
    click("Ponovi še enkrat");
    click("Zaključi vajo");
    expect(save.mock.calls.map(([body]) => body.action)).toEqual(["hint","finish","round","finish"]);
  });

  it("counts each original once, keeping assisted and retried answers out of independent success", () => {
    const answers: Answer[] = [
      evidence("teren-1"),
      {...evidence("veda-2"), first_wrong:["jezero"],tries:2},
      evidence("zrak-1",run.day,1),
      {...evidence("del-2"), ok:false, skipped:true, tries:0},
      {...wrong, mastered_day:"2026-12-15"},
      {...evidence("del-1"), revealed:true, tries:1},
    ];
    expect(summary(answers)).toMatchObject({ completed:5, first:1, retried:1, helped:2, skipped:1, recovered:1 });
    expect(summary(answers).remaining).toHaveLength(4);
    expect(score(answers)).toBe(17);
    expect(outcome(answers[1])).toBe("Pravilno po ponovnem poskusu");
    const s = stats(...answers);
    expect(s.graded).toHaveLength(6);
    expect(s.concepts.find(c => c.id === "veda")?.level).toBe(1);
    expect(s.concepts.find(c => c.id === "celine")?.level).toBe(2);
    expect(s.mastered).toBe(0);
    render(<Results run={{...run,answers,queue:answers.map(a=>a.id)}} stats={s} home={vi.fn()} bank={bank}/>);
    expect(screen.getByText("Opravljene naloge").nextElementSibling?.textContent).toBe("5/6");
    expect(screen.getByText("Osvojeno ob ponovitvi").nextElementSibling?.textContent).toBe("1");
    expect(screen.getByText("Še za vajo").nextElementSibling?.textContent).toBe("4");
  });
});
