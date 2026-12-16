import { useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, ChevronRight, Flag, Medal, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FoxAvatar } from "../learning/ui";
import { Expedition, Illustration } from "./Figures";
import { exam, independent, levels, modes, score, shortDate, timeText, type Adventure, type Mode, type Progress, type Run, type Stats, type Unit } from "./engine";

type Start = (m: Mode, lesson?: string, timed?: boolean) => void;
export type View = "home" | "learn" | "practice" | "results" | "parent";
const days = ["Odkrij in razumi", "Vadi in si zapomni", "Utrdi težje pojme", "Preveri znanje"];

export function StatsRow({ stats: s }: { stats: Stats }) {
  return <section className="geo-stats">
    <div><b>{s.seen}/{s.concepts.length}</b>Obravnavani pojmi<progress value={s.seen} max={s.concepts.length}/></div>
    <div><b>{s.graded.length}</b>Naloge v prvem krogu</div>
    <div><b>{s.graded.length ? score(s.graded) + " %" : "—"}</b>Pravilno v prvo</div>
    <div><b>{s.readiness} %</b>Pripravljenost<progress value={s.readiness} max={100}/></div>
  </section>;
}

export function Overview({ name, stats: s, state, start, resume, openLesson, view }: {
  name: string; stats: Stats; state: Progress; start: Start; resume: () => void; openLesson: (l: Unit) => void; view: (v: View) => void;
}) {
  const [picked, pick] = useState(s.day);
  const plans = [
    "Začni s kratkim preverjanjem vseh tem. Nato razišči prve enote in preizkusi osnovne pojme.",
    "Ponovi včerajšnje pojme, dopolni manjkajoče teme in vadi na nemih zemljevidih.",
    "Začni z napakami, poveži snov različnih poglavij in reši kratki preizkus.",
    "Reši poskusni test. Preglej napake, vadi težje pojme in končaj s petimi kratkimi nalogami.",
  ];
  const active = state.current;
  const mission = active?.mode ?? s.mission;
  const targets = s.weak.length ? s.weak : s.concepts.filter(c => c.due);
  return <>
    <section className="geo-hero">
      <div>
        <span className="geo-count"><CalendarDays size={16}/> {s.remaining > 0 ? "Do testa še " + s.remaining + (s.remaining === 1 ? " dan" : s.remaining === 2 ? " dneva" : s.remaining < 5 ? " dni" : " dni") : s.remaining === 0 ? "Dan testa" : "Ponovitev"} · {shortDate(state.test_date)}</span>
        <h1>{name === "Erik" ? "Erikova geografska pustolovščina" : "Geografska pustolovščina"}</h1>
        <p>Živjo, {name}! {active ? "Nadaljujeva tam, kjer se pot ustavi." : "Danes naju čaka nova odprava."}</p>
        <p className="geo-task"><Flag size={17}/> {active?.review
          ? `Ponovitev ${active.review.number} · ${active.review.index}/${active.review.queue.length}`
          : modes[mission] + (active ? " · " + active.answers.length + "/" + active.queue.length : "")}</p>
        <Button size="lg" variant="primary" onClick={() => active ? resume() : start(mission)}>{active || s.attempts.length ? "Nadaljuj učenje" : "Začni učenje"}<ArrowRight/></Button>
      </div>
      <Expedition/>
    </section>
    <StatsRow stats={s}/>
    <div className="geo-two">
      <section className="geo-box space-y-4">
        <h2>Štiridnevni načrt</h2>
        <div className="geo-days">{days.map((title,i) =>
          <button key={title} aria-pressed={picked === i + 1} onClick={() => pick(i + 1)}>{i+1}. dan {s.day === i+1 && <small>danes</small>}</button>)}</div>
        <h3>{days[picked-1]}</h3><p>{plans[picked-1]}</p>
        {picked <= 2 && <p className="geo-small">{s.lessons.filter(l => s.first.includes(l.id) === (picked === 1)).map(l => l.title).join(" · ")}</p>}
        {picked === s.day && <p className="geo-small">Danes zaključenih vaj · {s.now.length} &nbsp; / &nbsp; {timeText(state.seconds[s.today] ?? 0)}</p>}
        <p className="geo-small">Vadi 15–25 minut, nato počivaj 5 minut. Težje pojme ponoviva prej.</p>
        {picked >= 3 && <Button onClick={() => view("practice")}>Izberi preizkus<ChevronRight/></Button>}
      </section>
      <section className="geo-box space-y-4">
        <h2 className="flex items-center gap-2"><Target size={23}/> Kaj ponovim?</h2>
        {targets.length ? <><p>{targets.slice(0, 5).map(c => c.title).join(" · ")}</p><Button variant="primary" onClick={() => start("review")}>Vadi zdaj <ArrowRight/></Button></>
          : <p>{s.seen ? "Za danes je ponovitev opravljena. Razišči še druge pojme." : "Po prvih odgovorih ti Foxy tu pokaže, kaj potrebuje več vaje."}</p>}
        <div className="geo-rewards"><span>⭐ {s.stars} / {s.lessons.length}</span><span>⚡ {s.xp} XP</span></div>
        <button className="geo-link" onClick={() => view("results")}>Dosežki in testi <ChevronRight size={17}/></button>
      </section>
    </div>
    <div className="geo-line"><h2>Moje teme</h2><button className="geo-link" onClick={() => view("learn")}>Vse razlage <BookOpen size={18}/></button></div>
    <Topics stats={s} open={openLesson}/>
  </>;
}

export function Topics({ stats, open }: { stats: Stats; open: (l: Unit) => void }) {
  return <div className="geo-grid">{stats.lessons.map(l =>
    <button className="geo-box geo-topic" key={l.id} onClick={() => open(l)}>
      <span className="geo-line"><span className="text-3xl">{l.icon}</span><span>{l.star ? "⭐" : l.readiness + " %"}</span></span>
      <b>{l.title}</b><progress value={l.readiness} max={100}/>
      <span className="geo-small">Obravnavano {l.seen}/{l.parts.length} · Obvladam {l.mastered}/{l.parts.length}</span>
    </button>)}</div>;
}

export function Study({ unit, bank, stats, start, back }: {
  unit: Unit; bank: Adventure; stats: Stats; start?: Start; back: () => void;
}) {
  const l = stats.lessons.find(t => t.id === unit.id)!;
  const visuals = new Set([unit.visual, ...bank.questions.filter(q => q.topic === unit.id && q.visual).map(q => q.visual!)]);
  return <div className="space-y-5">
    <button className="geo-link" onClick={back}>← Vse teme</button>
    <h1>{unit.icon} {unit.title}</h1>
    <p className="text-lg">{unit.summary}</p>
    <div className="geo-two">
      <div className="space-y-3">{l.parts.map(c => <section key={c.id} className="geo-box">
        <span className="geo-small">{levels[c.level]}</span><h3>{c.title}</h3><p>{l.vocabulary[c.title]}</p>
      </section>)}</div>
      <div className="space-y-4">
        {[...visuals].map(id => <figure key={id} className="geo-box space-y-2">
          <Illustration figure={bank.figures[id]}/>
          <figcaption className="geo-small">{bank.figures[id].alt}</figcaption>
          <div className="geo-key">{Object.entries(bank.figures[id].points).map(([k]) => {
            const tag = bank.questions.find(q => q.visual === id && q.tag && q.correct?.[0] === k)?.tag;
            return tag ? <span key={k}><b>{k}</b> {tag}</span> : null;
          })}</div>
        </figure>)}
        <aside className="geo-tip"><FoxAvatar/><div><b>Foxyjev trik</b><p>{unit.trick}</p></div></aside>
        {["okolje", "meje"].includes(unit.id) && <p className="geo-small">{bank.review_notes[0]}</p>}
      </div>
    </div>
    <p className="geo-small">{unit.sources.map(id => bank.sources.find(s => s.id === id)?.label).join(" · ")}</p>
    {start && <div className="flex flex-wrap gap-3"><Button size="lg" variant="primary" onClick={() => start("practice", l.id)}>Vadi to temo <ArrowRight/></Button>
      <Button size="lg" onClick={() => start("cards", l.id)}>Kartice</Button></div>}
  </div>;
}

export function Practice({ stats, start }: { stats: Stats; start: Start }) {
  const [timed, setTimed] = useState(false);
  const activities: [Mode,string,string,boolean?][] = [
    ["practice","🧭","Mešane naloge glede na tvoje znanje."],["review","🔍","Najprej ponovi napake in zapadle pojme."],
    ["atlas","🗺️","Poišči točke in prepoznaj oblike."],["cards","🗂️","Odgovori in obrni kartico."],
    ["explain","💬","Povej ali zapiši odgovor in ga primerjaj."],["finish","🌱","Pet kratkih nalog za zaključek."],
    ["summit","🏔️","Zahtevne povezave. Odkleneš po 8 različnih samostojnih uspehih.",stats.concepts.filter(c => c.peak >= 2).length < 8],
  ];
  return <div className="space-y-5">
    <h1>Vadnica</h1>
    <div className="geo-grid">{activities.map(([m,icon,text,locked]) => <button key={m} className="geo-box geo-topic" disabled={locked} onClick={() => start(m)}>
      <span className="text-3xl">{locked ? "🔒" : icon}</span><b>{modes[m]}</b><span>{text}</span></button>)}</div>
    <section className="geo-box space-y-4">
      <h2>Preizkusi znanje</h2>
      <p>V vsakem preizkusu te čakajo vse teme. Odgovarjaj brez namigov. Vsaka naloga šteje eno točko. Ko shraniš odgovor, greš naprej. Razlage dobiš po oddaji.</p>
      <label className="flex items-center gap-3"><input type="checkbox" checked={timed} onChange={e => setTimed(e.target.checked)}/> Prikaži štoparico brez časovne omejitve</label>
      <div className="flex flex-wrap gap-3">{(["diagnostic", "trial", "mock"] as const).map(m => <Button size="lg" key={m} variant={m === "mock" ? "primary" : "outline"} onClick={() => start(m, undefined, timed)}>{modes[m]} · {stats.lessons.length * (m === "mock" ? 2 : 1)}</Button>)}</div>
    </section>
  </div>;
}

export function Records({ stats: s, name, show }: { stats: Stats; name: string; show: (r: Run) => void }) {
  const tests = s.finished.filter(exam).reverse();
  const badges: [string,boolean][] = [
    ["Prvi koraki",s.concepts.some(c => c.peak >= 2)], ["Vztrajnost",s.concepts.some(c => c.corrected)],
    ["Kartografija",new Set(s.graded.filter(a => independent(a) && s.byId[a.id].tag).map(a => a.id)).size >= 5],
    ["Na vrhu",s.finished.some(r => r.mode === "summit" && score(r.answers.filter(a => !a.hints)) >= 80 && r.answers.every(a => !a.hints))],
  ];
  return <>
    <section className="geo-box space-y-3">
      <h2>Moji dosežki</h2>
      <p>⚡ {s.xp} XP · ⭐ {s.stars}/{s.lessons.length} · Najboljši poskusni test {s.mocks.length ? s.best + " %" : "—"}</p>
      <div className="geo-key">{badges.map(([title,unlocked]) => <span key={title}>{unlocked ? "🏅" : "🔒"} {title}</span>)}</div>
      <p className="geo-small">Za prvo vajo pri nalogi dobiš 2 XP, za prvi samostojni uspeh še 8 XP, za popravo pojma 5 XP. Zvezdo obdržiš, ko vse pojme teme dobro razumeš. Za priznanje vsaj enkrat samostojno reši nalogo za vsak pojem in dosezi vsaj 80 % na poskusnem testu.</p>
      {s.champion && <div className="geo-certificate"><Medal size={50}/><h2>Priznanje za geografsko odličnost</h2><h1>{name}</h1><p>Za znanje vseh {s.concepts.length} pojmov in uspeh na poskusnem testu · {s.best} %</p><b>BrightFox · Foxy 🦊</b><Button onClick={() => window.print()}>Natisni priznanje</Button></div>}
    </section>
    <section className="geo-box space-y-3"><h2>Preizkusi in popravki</h2>
      {!tests.length && <p>Tu se po oddaji prikažejo rezultati preizkusov.</p>}
      {tests.map((r,i) => <button key={i} onClick={() => show(r)} className="geo-line w-full py-3 border-b text-left">
        <span>{modes[r.mode]} · {shortDate(r.day)}</span><b>{score(r.answers)} % →</b></button>)}
    </section>
  </>;
}
