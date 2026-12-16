import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Records, StatsRow } from "./Dashboard";
import { levels, score, shortDate, summary, timeText, type Adventure, type Run, type Stats, type Progress, type Unit } from "./engine";

export function Parent({ name, bank, stats: s, state, setDate, show, open }: {
  name: string; bank: Adventure; stats: Stats; state: Progress; setDate: (date: string) => void; show: (run: Run) => void; open: (u: Unit) => void;
}) {
  const [date, edit] = useState(state.test_date);
  const daily = [...new Set([...Object.keys(state.seconds), ...s.attempts.map(a => a.day)])].sort().reverse();
  const counts = summary(s.graded);
  const errors = s.concepts.map(c => ({ ...c, missed: c.evidence.filter(a => a.first_wrong || (!a.ok && a.tries !== 0)) }))
    .filter(c => c.missed.length).sort((a, b) => b.missed.length - a.missed.length);
  const focus = [...new Set([...s.weak, ...s.concepts.filter(c => !c.level || c.due)])].slice(0, 3);
  const pending = s.outstanding.map(a => s.byId[a.id]);
  return <>
    <div className="geo-line"><h1>{name} · Geografija</h1><Link className="geo-link" to="/">Pregled družine →</Link></div>
    <section className="geo-box space-y-3">
      <div className="geo-line">
        <label>Datum testa<input type="date" min="2000-01-01" max="2100-12-31" value={date} onChange={e => edit(e.target.value)}/></label>
        <Button variant="primary" disabled={!date || date === state.test_date} onClick={() => setDate(date)}>Shrani datum</Button>
      </div>
      <p className="geo-small">Načrt se ravna po datumu {shortDate(state.test_date)}. Ogled razlag in rezultatov ne vpliva na otrokovo znanje.</p>
    </section>
    <StatsRow stats={s}/>
    <div className="geo-two">
      <section className="geo-box space-y-3">
        <h2>Vaja v paru</h2>
        <p>Največ težav · {s.ranked[0]?.title ?? "Še ni odgovorov"}</p>
        <p>Največ uspeha · {s.ranked.at(-1)?.title ?? "Še ni odgovorov"}</p>
        <p>Osvojeno {s.mastered}/{s.concepts.length} · Še brez vaje {s.concepts.length - s.seen}</p>
        {focus.map(c => <details key={c.id}><summary>{c.title} · {levels[c.level]}</summary>
          <p>{pending.find(q => q.concept === c.id)?.prompt ?? s.byId[c.last?.id ?? ""]?.prompt ?? bank.questions.find(q => q.concept === c.id)?.prompt}</p>
          <button className="geo-link" onClick={() => open(s.lessons.find(l => l.id === c.lesson)!)}>Skupaj preberite razlago →</button></details>)}
      </section>
      <section className="geo-box space-y-3">
        <h2>Čas in dejavnost</h2>
        <p>Približno {timeText(Object.values(state.seconds).reduce((a,b) => a+b, 0))} · {s.finished.length} zaključenih vaj</p>
        <p>Samostojno pravilno v prvo · {counts.first} / {s.graded.length}</p>
        <p>Po novem poskusu · {counts.retried} · Pravilno s pomočjo · {counts.helped}</p>
        <p>Preskočeno · {counts.skipped} · Osvojeno ob ponovitvi · {counts.recovered}</p>
        <p>Samoocene · {s.attempts.length - s.graded.length}</p>
        {daily.map(d => {
          const answers = s.graded.filter(a => a.day === d);
          return <div key={d} className="geo-line"><span>{shortDate(d)} · {timeText(state.seconds[d] ?? 0)}</span>
            <b>{answers.length} nalog · {answers.length ? score(answers) + " %" : "—"}</b></div>;
        })}
        <p className="geo-small">Čas vključuje dejavne razlage in vaje do zadnjega shranjevanja. Odstotki kažejo samostojne uspehe v prvo. Ponovitve ne dodajo novih točk ali nalog. Kartice in lastne razlage štejejo ločeno.</p>
      </section>
    </div>
    <section className="geo-box space-y-4">
      <h2>Znanje po temah</h2>
      <p className="geo-small">Pripravljenost je ocena iz samostojnih odgovorov. Prvi uspeh prinese tretjino, različni nalogi z zahtevnejšim primerom dve tretjini, uspeh na različnih dnevih pa celoto. Po napaki ali namigu je treba pojem spet dokazati.</p>
      {s.lessons.map(l => <details key={l.id}><summary>{l.title} · {l.readiness} % · obravnavano {l.seen}/{l.parts.length} · osvojeno {l.mastered}/{l.parts.length}</summary>
        {l.parts.map(c => <p key={c.id}>{c.title} · {levels[c.level]} · {c.evidence.length} poskusov</p>)}
        <button className="geo-link" onClick={() => open(l)}>Odpri razlago →</button>
      </details>)}
    </section>
    <section className="geo-box space-y-3">
      <h2>Najpogostejše napake</h2>
      {errors.length === 0 && <p>Še ni zabeleženih napak.</p>}
      {errors.map(c => <details key={c.id}><summary>{c.title} · {c.missed.length}× · {levels[c.level]}</summary>
        {c.missed.slice(-3).map((a,i) => <div key={i} className="my-3 break-words"><b>{s.byId[a.id].prompt}</b><p>{(a.first_wrong ?? a.values).join(" · ")}</p><p>{s.byId[a.id].answer}</p></div>)}
      </details>)}
    </section>
    <Records stats={s} name={name} show={show}/>
    <section className="geo-box space-y-2"><h2>Obseg gradiva</h2>{bank.review_notes.map(n => <p key={n}>{n}</p>)}</section>
  </>;
}
