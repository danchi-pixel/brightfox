"""Resume the learner's current adventure, including unfinished tests.

Keys are sent with the topic as in ordinary BrightFox practice. Scores and dates
are recorded here. Test answers stay ungraded until the last answer is submitted.
"""
from copy import deepcopy
from datetime import date
import re
from typing import Annotated, Literal
import unicodedata

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..access import LearnerCtx, learner_in_scope
from ..db import get_db
from ..models import LabProgress
from ..timeutil import local_today
from .lab import save_state
from .learner import TopicId, visible_topic

router = APIRouter(prefix="/api/learners/{lid}/topics/{tid}/adventure", tags=["learning-bank"])
EXAMS = {"diagnostic", "trial", "mock"}
Mode = Literal["diagnostic", "trial", "mock", "practice", "atlas", "explain", "cards", "review", "summit", "finish"]


def load_state(db, ctx, tid):
    topic = visible_topic(db, ctx, tid)
    if "adventure" not in topic:
        raise HTTPException(404, "Ta pustolovščina ni na voljo.")
    row = db.get(LabProgress, (ctx.learner.id, tid))
    state = deepcopy(row.state) if row else {
        "test_date": topic["adventure"]["test_date"], "history": [], "current": None, "seconds": {},
    }
    # Keep completed evidence by stable question ID. Never mix versions in a test.
    if state["current"] and state["current"]["version"] != topic["version"]:
        close_run(state, False)
    return topic, row, state


def close_run(state, complete):
    run = state["current"]
    if complete or (run["mode"] not in EXAMS and run["answers"]):
        state["history"].append({**run, "complete": complete})
    state["current"] = None


@router.get("")
def progress(tid: TopicId, db: Session = Depends(get_db), ctx: LearnerCtx = Depends(learner_in_scope)):
    _, row, state = load_state(db, ctx, tid)
    return {"revision": row.revision if row else 0, **state}


class Change(BaseModel):
    revision: int = Field(ge=0)
    version: int = Field(ge=1)
    action: Literal["start", "answer", "hint", "pause", "discard", "date", "read"]
    test_date: date | None = None
    today: str | None = None
    mode: Mode | None = None
    queue: list[str] = Field(default_factory=list, max_length=40)
    timed: bool = False
    replace: bool = False
    question: str | None = None
    values: list[Annotated[str, Field(max_length=1000)]] = Field(default_factory=list, max_length=12)
    self_mark: bool | None = None
    seconds: int = Field(default=0, ge=0, le=1800)


def normalized(value):
    simple = unicodedata.normalize("NFD", value.casefold())
    simple = "".join(c for c in simple if not unicodedata.combining(c))
    return re.sub(r"(?<=\d)\s+(?=[a-z0-9])", "", " ".join(simple.split()).rstrip(".!?").replace(",", "."))


def accepts(value, key):
    a, b = normalized(value), normalized(key)
    if a == b:
        return True
    # A single typo in a long word. Never approximate numbers, units or directions.
    if min(len(a), len(b)) < 6 or not (a.isalpha() and b.isalpha()) or abs(len(a) - len(b)) > 1:
        return False
    if len(a) < len(b):
        a, b = b, a
    if len(a) > len(b):
        return any(a[:i] + a[i+1:] == b for i in range(len(a)))
    mismatch = [i for i in range(len(a)) if a[i] != b[i]]
    if len(mismatch) == 1:
        return True
    i = mismatch[0]
    return a[:i] + a[i:i+2][::-1] + a[i+2:] == b


def check(q, values):
    if q["kind"] == "fill":
        return len(values) == 1 and any(accepts(values[0], k) for k in q["correct"])
    correction = q["fixes"][:1] if q["kind"] == "boolean" and q["correct"] == ["Ne drži"] else []
    return values == q["correct"] + correction


def require(condition):
    if not condition:
        raise HTTPException(400, "Neveljavna vaja. Preveri izbiro.")


def start(body, state, questions, day):
    if body.replace and state["current"]:
        close_run(state, False)
    require(not state["current"] and body.mode and body.queue and set(body.queue) <= questions.keys())
    require(len(set(body.queue)) == len(body.queue))
    selected = [questions[i] for i in body.queue]
    if body.mode in EXAMS:
        require(all(q["kind"] != "oral" for q in selected))
        for topic in {q["topic"] for q in questions.values()}:
            require(sum(q["topic"] == topic for q in selected) == (2 if body.mode == "mock" else 1))
    if body.mode == "cards":
        require(all(q.get("card") for q in selected))
    state["current"] = dict(mode=body.mode, queue=body.queue, timed=body.timed,
                            answers=[], hints=0, seconds=0, day=day, version=body.version)


def advance(body, state, questions, day):
    run = state["current"]
    require(run)
    index = len(run["answers"])
    queue = run["queue"]
    require(body.question == queue[index])
    q = questions[body.question]
    exam = run["mode"] in EXAMS
    if body.action == "hint":
        require(not exam and run["hints"] < len(q["hints"]))
        run["hints"] += 1
        return
    self_check = q["kind"] == "oral" or run["mode"] == "cards"
    require(self_check == (body.self_mark is not None))
    if not self_check:
        require(body.values and all(v.strip() for v in body.values))
    answer = dict(id=q["id"], values=body.values, hints=run["hints"], day=day, self_check=self_check)
    run["answers"].append(answer)
    run["hints"] = 0
    if exam:
        if index + 1 == len(queue):
            for entry in run["answers"]:
                entry["ok"] = check(questions[entry["id"]], entry["values"])
    else:
        answer["ok"] = body.self_mark if self_check else check(q, body.values)
        # Allow three intervening exercises. Late misses lead the next review.
        if (not answer["ok"] and index + 4 <= len(queue) and queue.count(q["id"]) == 1
                and len(queue) < 20):
            queue.insert(index + 4, q["id"])
    if index + 1 == len(queue):
        close_run(state, True)


@router.put("")
def change(tid: TopicId, body: Change, db: Session = Depends(get_db), ctx: LearnerCtx = Depends(learner_in_scope)):
    if body.action == "date":
        ctx.require_admin()
    else:
        ctx.require_self()
    topic, row, state = load_state(db, ctx, tid)
    if body.version != topic["version"] or body.revision != (row.revision if row else 0):
        raise HTTPException(409, "Snov ali napredek se je spremenil. Osveži stran.")
    day = local_today(ctx.family.timezone, body.today).isoformat()
    questions = {q["id"]: q for q in topic["adventure"]["questions"]}
    if body.action == "date":
        require(body.test_date and 2000 <= body.test_date.year <= 2100)
        state["test_date"] = body.test_date.isoformat()
    else:
        if body.seconds:
            state["seconds"][day] = state["seconds"].get(day, 0) + body.seconds
            if state["current"] and body.action not in ("read", "start"):
                state["current"]["seconds"] += body.seconds
        if body.action == "start":
            start(body, state, questions, day)
        elif body.action == "discard":
            require(state["current"])
            close_run(state, False)
        elif body.action in ("answer", "hint"):
            advance(body, state, questions, day)
    return save_state(db, ctx, tid, row, body.revision, state)
