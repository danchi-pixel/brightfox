import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { PageLoader, ErrorState } from "@/components/ui/misc";
import { api, errorMessage } from "@/lib/api";
import { todayISO } from "@/lib/dates";
import { useLearnerHome, useLearnerTopic } from "../learning/api";
import { StudyHubHeader, StudyHubNav } from "../learning/StudyHub";
import { analyse, makeQueue, modes, type Adventure, type Change, type Mode, type Progress, type Run, type Unit } from "./engine";
import { Overview, Practice, Records, StatsRow, Study, Topics, type View } from "./Dashboard";
import { Player, Results } from "./Player";
import { Parent } from "./Parent";
import "./geography.css";

export default function GeographyPage() {
  const { lid = "", tid = "" } = useParams();
  const id = Number(lid);
  const home = useLearnerHome(id);
  const topic = useLearnerTopic(id, tid);
  const path = `/api/learners/${id}/topics/${tid}/adventure`;
  const progress = useQuery({ queryKey: ["uc", path], queryFn: () => api.get<Progress>(path), staleTime: 0, refetchOnWindowFocus: false });
  const problem = home.error ?? topic.error ?? progress.error;
  if (problem) return <ErrorState error={problem} onRetry={() => location.reload()}/>;
  if (!home.data || !topic.data || !progress.data) return <PageLoader/>;
  if (!topic.data.adventure) return <ErrorState error={new Error("Tema ni na voljo.")}/>;
  return <main className="science-shell geo">
    <StudyHubHeader lid={id}/>
    <Session key={path} path={path} name={home.data.learner.name} owner={home.data.owner} version={topic.data.version}
      state={progress.data} bank={topic.data.adventure}/>
  </main>;
}

const nav = [["home","Moja pot"],["learn","Razlage"],["practice","Vaje in testi"],["results","Dosežki"]] as const;

// Count visible time only, stopping after 90 seconds of inactivity.
function useClock(enabled: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = Date.now();
    const update = () => { active = Date.now(); };
    const events = ["pointerdown","keydown","scroll","visibilitychange"];
    events.forEach(e => document.addEventListener(e, update));
    const timer = window.setInterval(() => {
      if (!document.hidden && Date.now() - active < 90000) setSeconds(n => n + 1);
    }, 1000);
    return () => { window.clearInterval(timer); events.forEach(e => document.removeEventListener(e, update)); };
  }, [enabled]);
  return [seconds, () => setSeconds(0)] as const;
}

function Session({ path, name, owner, version, bank, state }: {
  path: string; name: string; owner: boolean; version: number; bank: Adventure; state: Progress;
}) {
  const client = useQueryClient();
  const [tab, setTab] = useState<View>(owner ? "home" : "parent");
  const [lesson, setLesson] = useState<Unit>();
  const [playing, play] = useState(false);
  const [result, setResult] = useState<Run>();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [issue, report] = useState("");
  const [pending, confirm] = useState<Change>();
  const [elapsed, reset] = useClock(owner && (!!lesson || playing));
  const stats = analyse(bank, state, todayISO());
  const current = state.current;
  function top() { window.scrollTo(0,0); }
  async function save(change: Change) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    report("");
    try {
      const updated = await api.put<Progress>(path, { ...change, revision: state.revision, version, today: todayISO(), seconds: Math.min(elapsed, 1800) });
      client.setQueryData(["uc", path], updated);
      reset();
      if (change.action !== "hint") top();
      return updated;
    } catch (e) {
      report(errorMessage(e));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  async function view(v: View) {
    if (lesson && owner && elapsed && !await save({ action:"read" })) return;
    setTab(v); setLesson(undefined); setResult(undefined); play(false); confirm(undefined); reset(); top();
  }
  function resume() { confirm(undefined); setLesson(undefined); setResult(undefined); play(true); top(); }
  function open(l: Unit) { setLesson(l); setTab(owner ? "learn" : "parent"); setResult(undefined); top(); }
  function show(r: Run) { play(false); setResult(r); setTab(owner ? "results" : "parent"); top(); }
  async function start(mode: Mode, id?: string, timed = false) {
    const queue = makeQueue(bank, stats, mode, id);
    if (!queue.length) return;
    const change: Change = { action: "start", mode, queue, timed };
    if (current) { confirm(change); top(); return; }
    if (await save(change)) resume();
  }
  async function replace() {
    if (!pending) return;
    if (await save({ ...pending, replace:true })) resume();
  }
  async function pause() { if (await save({ action:"pause" })) { play(false); setTab("home"); top(); } }
  return <div className="geo-body">
    {issue && <aside role="alert" className="geo-box sticky top-2 z-20">{issue} <Button onClick={() => location.reload()}>Osveži stran</Button></aside>}
    {playing && current ? <Player bank={bank} stats={stats} run={current} elapsed={elapsed} busy={busy} save={save} pause={pause} done={show} home={() => void view("home")}/>
    : <>
      {owner && <StudyHubNav label="Geografija" items={nav} current={tab} onSelect={v => void view(v as View)}/>}
      {pending ? <div className="geo-box space-y-4">
        <h2>Vaja že poteka</h2>
        <p>Trenutna vaja · {current && modes[current.mode]}. {current?.review ? "Če začneš novo vajo, se ponovitev konča. Rezultat prvega kroga ostane shranjen." : "Če začneš novo, se nedokončan preizkus izbriše. Preverjeni odgovori pri navadni vaji ostanejo shranjeni."}</p>
        <div className="flex flex-wrap gap-3"><Button size="lg" variant="primary" onClick={resume}>Nadaljuj trenutno</Button>
          <Button size="lg" disabled={busy} onClick={replace}>Začni novo</Button><Button size="lg" onClick={() => confirm(undefined)}>Prekliči</Button></div>
      </div> : result ? <Results run={result} stats={stats} bank={bank} home={() => void view(owner ? "home" : "parent")} start={owner ? start : undefined}/>
      : lesson ? <Study unit={lesson} stats={stats} bank={bank} start={owner ? start : undefined} back={() => void view(owner ? "learn" : "parent")}/>
      : !owner ? <Parent name={name} bank={bank} stats={stats} state={state} setDate={date => void save({ action:"date", test_date:date })} show={show} open={open}/>
      : tab === "home" ? <Overview name={name} stats={stats} state={state} start={start} resume={resume} openLesson={open} view={view}/>
      : tab === "learn" ? <><h1>Razlage in ponazorila</h1><Topics stats={stats} open={open}/></>
      : tab === "practice" ? <Practice stats={stats} start={start}/>
      : <><StatsRow stats={stats}/><Records name={name} stats={stats} show={show}/></>}
    </>}
  </div>;
}
