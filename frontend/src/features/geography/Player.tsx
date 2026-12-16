import { useEffect, useRef, useState } from "react";
import { ArrowRight, Lightbulb, Pause, RotateCcw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FoxAvatar } from "../learning/ui";
import { shuffle } from "../science/session";
import { Illustration } from "./Figures";
import { assisted, exam, firstTry, modes, needsReview, outcome, score, summary, testing, timeText,
  type Adventure, type Answer, type Exercise, type Change, type Run, type Stats, type Mode } from "./engine";

type Save = (change: Change) => Promise<{ current: Run | null; history: Run[] } | undefined>;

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
    {!!entry?.values.length && <p className="text-sm break-words">Tvoj odgovor · {entry.values.join(" · ")} {entry.hints > 0 && " (z namigom)"}</p>}
    {solution(q) && <b className="geo-solution">{q.tag ? "Prava točka" : "Pravilen odgovor"} · {solution(q)}</b>}
    <p>{q.answer}</p>
    {q.kind === "oral" && <ul className="list-disc pl-5">{q.points.map(p => <li key={p}>{p}</li>)}</ul>}
    <small className="block text-muted-foreground">{q.sources.map(id => bank.sources.find(s => s.id === id)?.label).join(" · ")}</small>
    {coach && <div className="geo-tip">
      <FoxAvatar/><div><b>Foxyjev izziv</b><p>{follow?.prompt ?? "Kako s svojimi besedami razložiš pojem »" + unit.concepts[q.concept] + "«?"}</p>
      <details><summary>Primerjaj odgovor</summary>{follow?.answer ?? unit.vocabulary[unit.concepts[q.concept]]}</details></div>
    </div>}
  </section>;
}

function Summary({ run }: { run: Run }) {
  const counts = summary(run.answers);
  const self = run.answers[0]?.self_check;
  return <div className="space-y-4">
    <div className="geo-tip"><FoxAvatar size="lg"/><div>
      <h2>{counts.recovered ? "Odlično, vaja se obrestuje!" : "Bravo za trud!"}</h2>
      <p>{counts.remaining.length ? "Vsaka napaka pomaga pri učenju. Te naloge lahko ponoviš tudi pozneje." : "Za danes je ta vaja opravljena. Privošči si premor!"}</p>
    </div></div>
    <dl className="geo-totals">
      <div><dt>Opravljene naloge</dt><dd>{counts.completed}/{run.queue.length}</dd></div>
      <div><dt>{self ? "Znam v prvo · samoocena" : "Pravilno v prvo"}</dt><dd>{counts.first}</dd></div>
      <div><dt>{self ? "Po ponovitvi · samoocena" : "Osvojeno ob ponovitvi"}</dt><dd>{counts.recovered}</dd></div>
      <div><dt>Še za vajo</dt><dd>{counts.remaining.length}</dd></div>
    </dl>
    <p className="geo-small">Po ponovnem poskusu · {counts.retried} &nbsp; Pravilno s pomočjo · {counts.helped} &nbsp; Preskočeno · {counts.skipped}</p>
  </div>;
}

function Feedback({ entry, q, bank, review, busy, act }: {
  entry: Answer; q: Exercise; bank: Adventure; review: boolean; busy: boolean; act: (action: Change["action"]) => void;
}) {
  const show = entry.ok || entry.revealed;
  const message = entry.ok
    ? assisted(entry) ? "Uspelo je s pomočjo!" : review ? "Bravo! Tokrat je šlo brez pomoči!" : entry.first_wrong ? "Uspelo je v novem poskusu!" : "Tako je! ✨"
    : show ? "Poglejva rešitev skupaj." : "Dober poskus! Poskusiva še enkrat?";
  return <article className="geo-box space-y-4 geo-pop">
    <div className="geo-tip" role="status"><FoxAvatar/><div>
      <h2>{message}</h2>
      {(!entry.ok || assisted(entry) || (!review && !!entry.first_wrong)) &&
        <p>{review ? "Nalogo lahko ponoviš še enkrat ali končaš za danes." : "To nalogo prihraniva še za ponovitev."}</p>}
    </div></div>
    <div className="geo-actions">
      {!entry.ok && <Button variant={show ? "outline" : "primary"} size="lg" disabled={busy} onClick={() => act("retry")}><RotateCcw/> Poskusi znova</Button>}
      {!show && <Button size="lg" disabled={busy} onClick={() => act("reveal")}>Pokaži pravilen odgovor</Button>}
      <Button variant={show ? "primary" : "outline"} size="lg" disabled={busy} onClick={() => act("next")}>Nadaljuj <ArrowRight/></Button>
    </div>
    <p className="font-semibold">{q.prompt}</p>
    {!show && !!entry.values.length && <p>Tvoj odgovor · {entry.values.join(" · ")}</p>}
    {q.visual && <Illustration figure={bank.figures[q.visual]} correct={show && q.tag ? q.correct?.[0] : undefined}/>}
    {show && <Explanation q={q} bank={bank} entry={entry} coach/>}
  </article>;
}

export function Player({ bank, stats, run, elapsed, busy, save, pause, done, home }: {
  bank: Adventure; stats: Stats; run: Run; elapsed: number; busy: boolean; save: Save; pause: () => void;
  done: (r: Run) => void; home: () => void;
}) {
  const review = run.review;
  const index = review?.index ?? run.answers.length;
  const queue = review?.queue ?? run.queue;
  const q = stats.byId[queue[index]];
  const feedback = run.pending && !run.pending.retrying ? run.pending : undefined;
  async function act(action: Change["action"], values?: string[], self_mark?: boolean) {
    const result = await save({ action, question: q?.id, values, self_mark });
    if (!result || result.current) return;
    if (action === "finish" && !run.answers.length && !run.pending) home();
    else done(result.history.at(-1)!);
  }
  const finish = <Button disabled={busy} onClick={() => void act("finish")} variant="outline">Zaključi vajo</Button>;
  if (review && !q) return <section className="geo-player geo-box space-y-4">
    <h1>Ponovitev {review.number} je za tabo!</h1>
    <Summary run={run}/>
    <div className="geo-actions">
      <Button variant="primary" size="lg" disabled={busy} onClick={() => void act("round")}>Ponovi še enkrat</Button>
      {finish}
    </div>
  </section>;
  if (!q) return <Button onClick={() => done(run)}>Poglej rezultat</Button>;
  return <div className="geo-player space-y-5">
    <div className="geo-line">
      <div><b>{review ? "Ponovitev " + review.number : modes[run.mode]}</b><p className="text-sm">{index+1} / {queue.length} {testing(run) && " · Rešitve po oddaji"}</p></div>
      {run.timed && !review && <span className="flex items-center gap-1"><Timer size={18}/>{timeText(run.seconds + elapsed)}</span>}
      <div className="geo-actions"><Button disabled={busy} onClick={pause} variant="outline"><Pause size={17}/> Premor</Button>
        {!testing(run) && finish}</div>
    </div>
    <progress aria-label="Potek vaje" value={index + (feedback ? 1 : 0)} max={queue.length} />
    {review && !index && !run.pending && <aside className="geo-tip" role="status"><FoxAvatar/><div>
      {exam(run) && <b>Rezultat · {run.answers.filter(firstTry).length}/{run.answers.length} ({score(run.answers)} %)</b>}
      <p>{review.number === 1 ? "Odlično! Ponoviva še nekaj nalog, da ti ostanejo v spominu." : "Še en krog v tvojem tempu. Končaš lahko kadar koli."}</p>
      <small>Ponovitev ne spremeni rezultata prvega kroga.</small>
    </div></aside>}
    {feedback ? <Feedback entry={feedback} q={q} bank={bank} busy={busy} review={!!review} act={act}/>
      : <QuestionView key={`${review?.number ?? 0}-${index}`} q={q} bank={bank} busy={busy} run={run}
        hint={() => void act("hint")} skip={() => void act("skip")} showAnswer={() => void act("reveal")}
        submit={(values, mark) => void act("answer", values, mark)}/>}
  </div>;
}

export function QuestionView({ q, bank, busy, run, hint, submit, skip, showAnswer }: {
  q: Exercise; bank: Adventure; busy: boolean; run: Run; hint: () => void; skip: () => void; showAnswer: () => void;
  submit: (values: string[], self?: boolean) => void;
}) {
  const [values, set] = useState<string[]>(() => run.pending?.retrying && (q.items || q.kind === "fill" || q.kind === "oral") ? run.pending.values : []);
  const [shown, reveal] = useState(false);
  const [options] = useState(() => shuffle(q.options ?? []));
  const [fixes] = useState(() => shuffle(q.fixes ?? []));
  const [order] = useState(() => shuffle((q.items ?? []).map((_, i) => i)));
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const inTest = testing(run);
  const last = run.answers.length + 1 === run.queue.length;
  const card = run.mode === "cards";
  const oral = q.kind === "oral";
  const correctFalse = q.kind === "boolean" && values[0] === "Ne drži";
  const complete = q.items?.length ? q.items.every((_, i) => !!values[i]) : !!values[0]?.trim() && (!correctFalse || !!values[1]);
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
          onChange={e => set([e.target.value])} onKeyDown={e => { if (complete && e.key === "Enter" && !inTest && !e.nativeEvent.isComposing) submit(values); }}/>}
        {order.map(i => <label key={i} className="geo-match">{q.items![i]}<select value={values[i] ?? ""} onChange={e => select(i, e.target.value)}>
          <option value="">Izberi …</option>{options.map(o => <option key={o}>{o}</option>)}</select></label>)}
        <Button size="lg" variant="primary" onClick={() => submit(values)} disabled={!complete}>{inTest ? last ? "Oddaj preizkus" : "Shrani in nadaljuj" : "Preveri odgovor"}<ArrowRight/></Button>
      </>}
      <div className="geo-actions">
        <Button size="lg" variant="outline" onClick={skip}>{inTest && last ? "Preskoči in oddaj" : "Preskoči za zdaj"}</Button>
        {!inTest && !card && !oral && <Button variant="ghost" size="lg" onClick={showAnswer}>Pokaži pravilen odgovor</Button>}
      </div>
      {!inTest && !shown && <div className="space-y-3">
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
  const missed = answers.filter(needsReview);
  const target = missed.length ? stats.byId[missed[0].id].topic : null;
  const correct = answers.filter(firstTry).length;
  return <div className="geo-player space-y-5">
    <section className="geo-box space-y-4 geo-pop">
      <div className="science-eyebrow">{modes[run.mode]} · {timeText(run.seconds)}</div>
      <h1>{exam(run) ? `Rezultat · ${correct}/${answers.length} (${score(answers)} %)` : "Povzetek vaje"}</h1>
      <Summary run={run}/>
      <div className="geo-actions"><Button size="lg" onClick={home}>Nazaj na pregled</Button>
        {start && <Button size="lg" variant="primary" onClick={() => target ? start("practice", target) : start("finish")}>{target ? "Vadi prvo težjo temo" : "Kratka ponovitev"}</Button>}</div>
      <h3>Prvi krog po temah</h3>
      {stats.lessons.map(l => {
        const part = answers.filter(a => stats.byId[a.id]?.topic === l.id);
        return part.length ? <div className="geo-line" key={l.id}><span>{l.title}</span><b>{part.filter(firstTry).length}/{part.length} · {score(part)} %</b></div> : null;
      })}
    </section>
    <h2>Pregled odgovorov</h2>
    {[...answers].sort((a,b) => Number(needsReview(b)) - Number(needsReview(a))).map(a => {
      const q = stats.byId[a.id];
      return <details key={a.id} className="geo-box" open={needsReview(a)}>
        <summary>{outcome(a)}{a.mastered_day ? " · ✓ Osvojeno ob ponovitvi" : needsReview(a) ? " · Za ponovitev" : ""} — {q.prompt}</summary>
        {q.visual && <Illustration figure={bank.figures[q.visual]} correct={q.tag ? q.correct?.[0] : undefined}/>}
        <Explanation q={q} entry={a} bank={bank}/>
      </details>;
    })}
  </div>;
}
