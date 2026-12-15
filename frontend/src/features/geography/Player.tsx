import { useEffect, useRef, useState } from "react";
import { ArrowRight, Lightbulb, Pause, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FoxAvatar } from "../learning/ui";
import { shuffle } from "../science/session";
import { Illustration } from "./Figures";
import { exam, modes, percent, score, timeText, type Adventure, type Answer, type Exercise, type Change, type Run, type Stats, type Mode } from "./engine";

type Save = (change: Change) => Promise<ProgressResult>;
type ProgressResult = { current: Run | null; history: Run[] } | undefined;

function solution(q: Exercise) {
  if (q.kind === "oral") return "";
  if (q.kind === "fill") return q.correct?.[0];
  return q.items ? q.items.map((item, i) => item + " → " + q.correct![i]).join(" · ")
    : [q.correct![0], q.correct![0] === "Ne drži" && q.fixes?.[0]].filter(Boolean).join(" · ");
}

export function Explanation({ q, bank, entry, coach }: { q: Exercise; bank: Adventure; entry?: Answer; coach?: boolean }) {
  const follow = bank.questions.find(p => p.concept === q.concept && p.id !== q.id && !p.visual && p.kind === "fill");
  const unit = bank.lessons.find(l => l.id === q.topic)!;
  return <section className="geo-explain space-y-3">
    {entry && <p className="text-sm break-words">Tvoj odgovor · {entry.values.join(" · ") || "Ustna vaja"} {entry.hints > 0 && " (z namigom)"}</p>}
    {solution(q) && <b className="block">{solution(q)}</b>}
    <p>{q.answer}</p>
    {q.kind === "oral" && <ul className="list-disc pl-5">{q.points.map(p => <li key={p}>{p}</li>)}</ul>}
    <small className="block text-muted-foreground">{q.sources.map(id => bank.sources.find(s => s.id === id)?.label).join(" · ")}</small>
    {coach && <div className="geo-tip">
      <FoxAvatar/><div><b>Foxyjev izziv</b><p>{follow?.prompt ?? "Kako s svojimi besedami razložiš pojem »" + unit.concepts[q.concept] + "«?"}</p>
      <details><summary>Primerjaj odgovor</summary>{follow?.answer ?? unit.vocabulary[unit.concepts[q.concept]]}</details></div>
    </div>}
  </section>;
}

export function Player({ bank, stats, run, elapsed, busy, save, pause, done }: {
  bank: Adventure; stats: Stats; run: Run; elapsed: number; busy: boolean; save: Save; pause: () => void; done: (r: Run) => void;
}) {
  const [feedback, setFeedback] = useState<Answer | null>(null);
  const isExam = exam(run);
  const index = run.answers.length;
  const q = stats.byId[feedback?.id ?? run.queue[index]];
  function next() {
    if (run.complete) done(run);
    else setFeedback(null);
  }
  async function submit(values: string[], self_mark?: boolean) {
    const result = await save({ action: "answer", question: q.id, values, self_mark });
    if (!result) return;
    if (!isExam) setFeedback((result.current ?? result.history.at(-1)!).answers.at(-1)!);
    else if (!result.current) done(result.history.at(-1)!);
  }
  if (!q) return <Button onClick={next}>Prikaži rezultat</Button>;
  return <div className="geo-player space-y-5">
    <div className="geo-line">
      <div><b>{modes[run.mode]}</b><p className="text-sm">{Math.min(index + (feedback ? 0 : 1), run.queue.length)} / {run.queue.length} {isExam && " · Rešitve po oddaji"}</p></div>
      {run.timed && <span className="flex items-center gap-1"><Timer size={18}/>{timeText(run.seconds + elapsed)}</span>}
      {!run.complete && <Button disabled={busy} onClick={pause} variant="outline"><Pause size={17}/> Premor</Button>}
    </div>
    <progress aria-label="Potek vaje" value={index} max={run.queue.length} />
    {feedback ? <article className="geo-box space-y-4 geo-pop" role="status">
      <h2>{feedback.self_check ? "Primerjava" : feedback.ok ? feedback.hints ? "Uspelo je z namigom!" : "Tako je! ✨" : "Še en korak do razumevanja"}</h2>
      <p className="font-semibold">{q.prompt}</p>
      {q.visual && <Illustration figure={bank.figures[q.visual]}/>}
      <Explanation q={q} bank={bank} entry={feedback} coach/>
      <Button variant="primary" size="lg" onClick={next}>{run.complete ? "Poglej rezultat" : "Naprej"}<ArrowRight/></Button>
    </article> : <QuestionView key={index} q={q} bank={bank} busy={busy} run={run}
      hint={() => void save({ action: "hint", question: q.id })} submit={submit}/>}
  </div>;
}

export function QuestionView({ q, bank, busy, run, hint, submit }: {
  q: Exercise; bank: Adventure; busy: boolean; run: Run; hint: () => void; submit: (values: string[], self?: boolean) => void;
}) {
  const [values, set] = useState<string[]>([]);
  const [shown, reveal] = useState(false);
  const [options] = useState(() => shuffle(q.options ?? []));
  const [fixes] = useState(() => shuffle(q.fixes ?? []));
  const [order] = useState(() => shuffle((q.items ?? []).map((_, i) => i)));
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const testing = exam(run);
  const last = run.answers.length + 1 === run.queue.length;
  const card = run.mode === "cards";
  const oral = q.kind === "oral";
  const correctFalse = q.kind === "boolean" && values[0] === "Ne drži";
  const complete = q.items ? q.items.every((_, i) => !!values[i]) : !!values[0]?.trim() && (!correctFalse || !!values[1]);
  const unit = bank.lessons.find(l => l.id === q.topic)!;
  function select(index: number, value: string) {
    set(prev => { const copy = prev.slice(); copy[index] = value; return copy; });
  }
  return <article className="geo-box space-y-5">
    <div className="science-eyebrow">{card ? "Prikliči iz spomina" : oral ? "Nauči sošolca" : q.tag ? "Izberi točko" : q.kind === "boolean" ? "Ali trditev drži?" : q.items ? "Poveži pojme" : q.kind === "fill" ? "Vpiši odgovor" : "Izberi odgovor"}</div>
    <h2 tabIndex={-1} ref={heading}>{q.prompt}</h2>
    <fieldset disabled={busy} className="space-y-4 min-w-0">
      <legend className="sr-only">Tvoj odgovor</legend>
      {q.visual && <Illustration figure={bank.figures[q.visual]} tag={q.tag} value={values[0]} choose={q.tag ? v => set([v]) : undefined}/>}
      {card || oral ? <>
        {oral && <label className="block">Najprej razloži na glas ali napiši odgovor za primerjavo.
          <textarea maxLength={1000} rows={4} readOnly={shown} value={values[0] ?? ""} onChange={e => set([e.target.value])}/>
          <small>Zapis se shrani ob samooceni in ga lahko preberejo starši.</small></label>}
        {!shown ? <Button variant="primary" size="lg" onClick={() => reveal(true)}>{card ? "Obrni kartico" : "Primerjaj z razlago"}</Button> :
          <section className="space-y-4 geo-pop">
            {card && !q.visual && <Illustration figure={bank.figures[unit.visual]}/>}
            <Explanation q={q} bank={bank}/>
            <p>So v tvojem odgovoru vse glavne misli? Samoocena ne šteje v točnost.</p>
            <div className="flex flex-wrap gap-2"><Button onClick={() => submit(values, false)} size="lg">Še vadim</Button><Button onClick={() => submit(values, true)} variant="primary" size="lg">Znam razložiti</Button></div>
          </section>}
      </> : <>
        {q.tag && <p className="font-semibold">Izbira · {values[0] || "—"}</p>}
        {!q.tag && (q.kind === "boolean" || q.kind === "choice") && options.map((o, i) =>
          <button type="button" className="geo-option" aria-pressed={values[0] === o} key={o} onClick={() => set([o])}><span>{String.fromCharCode(65 + i)}</span>{o}</button>)}
        {correctFalse && <label className="block">Popravi trditev.
          <select aria-label="Popravek" value={values[1] ?? ""} onChange={e => select(1, e.target.value)}><option value="">Izberi popravek …</option>{fixes.map(x => <option key={x}>{x}</option>)}</select></label>}
        {q.kind === "fill" && <input aria-label="Tvoj odgovor" placeholder="Vpiši odgovor …" autoComplete="off" maxLength={160} value={values[0] ?? ""}
          onChange={e => set([e.target.value])} onKeyDown={e => { if (complete && e.key === "Enter" && !testing && !e.nativeEvent.isComposing) submit(values); }}/>}
        {order.map(i => <label key={i} className="geo-match">{q.items![i]}<select value={values[i] ?? ""} onChange={e => select(i, e.target.value)}>
          <option value="">Izberi …</option>{options.map(o => <option key={o}>{o}</option>)}</select></label>)}
        <Button size="lg" variant="primary" onClick={() => submit(values)} disabled={!complete}>{testing ? last ? "Oddaj preizkus" : "Shrani in nadaljuj" : "Preveri odgovor"}<ArrowRight/></Button>
      </>}
      {!testing && !shown && <div className="space-y-3">
        {run.hints < q.hints.length && <Button variant="outline" size="lg" onClick={hint}><Lightbulb/> Namig {run.hints + 1}</Button>}
        {!!run.hints && <aside className="geo-tip" role="status"><FoxAvatar/><div><b>Foxy · geografski trener</b>{q.hints.slice(0, run.hints).map(h => <p key={h}>{h}</p>)}</div></aside>}
      </div>}
    </fieldset>
  </article>;
}

export function Results({ run, bank, stats, home, start }: {
  run: Run; bank: Adventure; stats: Stats; home: () => void; start?: (m: Mode, lesson?: string) => void;
}) {
  const answers = run.answers.filter(a => stats.byId[a.id]);
  const missed = answers.filter(a => !a.ok || a.hints);
  const target = missed.length ? stats.byId[missed[0].id].topic : null;
  const correct = answers.filter(a => a.ok).length;
  return <div className="geo-player space-y-5">
    <section className="geo-box space-y-4 geo-pop">
      <div className="science-eyebrow">{modes[run.mode]} · {timeText(run.seconds)}</div>
      <h1>{answers[0]?.self_check ? "Samoocena" : "Rezultat"} · {correct}/{answers.length} ({score(answers)} %)</h1>
      <p>{missed.length ? "Najprej poglej razlage nalog z napako ali namigom." : "Odlično! Naslednjič poskusi še drug primer."} Po 15–25 minutah učenja si vzemi 5 minut odmora.</p>
      {stats.lessons.map(l => {
        const part = answers.filter(a => stats.byId[a.id]?.topic === l.id);
        return part.length ? <div className="geo-line" key={l.id}><span>{l.title}</span><b>{part.filter(a => a.ok).length}/{part.length} · {percent(part.filter(a => a.ok).length, part.length)} %</b></div> : null;
      })}
      <div className="flex flex-wrap gap-3"><Button size="lg" onClick={home}>Nazaj na pregled</Button>
        {start && <Button size="lg" variant="primary" onClick={() => target ? start("practice", target) : start("finish")}>{target ? "Vadi prvo težjo temo" : "Kratka ponovitev"}</Button>}</div>
    </section>
    <h2>Pregled odgovorov</h2>
    {[...answers].sort((a,b) => Number(!!a.ok) - Number(!!b.ok)).map((a,i) => {
      const q = stats.byId[a.id];
      return <details key={i} className="geo-box" open={!a.ok || !!a.hints}>
        <summary>{a.ok ? a.hints ? "💡" : "✓" : "↻"} {q.prompt}</summary>
        {q.visual && <Illustration figure={bank.figures[q.visual]}/>}<Explanation q={q} entry={a} bank={bank}/>
      </details>;
    })}
  </div>;
}
