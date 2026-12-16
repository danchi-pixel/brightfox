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
from ..learning.adventure import (EXAMS, attempt, close_run, commit_attempt,
                                  current_question, start_round, upgrade_run)
from ..models import LabProgress
from ..timeutil import local_today
from .lab import save_state
from .learner import TopicId, visible_topic

router = APIRouter(prefix="/api/learners/{lid}/topics/{tid}/adventure", tags=["learning-bank"])
Mode = Literal["diagnostic", "trial", "mock", "practice", "atlas", "explain", "cards", "review", "summit", "finish"]


def load_state(db, ctx, tid):
    topic = visible_topic(db, ctx, tid)
    if "adventure" not in topic:
        raise HTTPException(404, "Ta pustolovščina ni na voljo.")
    row = db.get(LabProgress, (ctx.learner.id, tid))
    state = deepcopy(row.state) if row else {
        "test_date": topic["adventure"]["test_date"], "history": [], "current": None, "seconds": {},
    }
    for run in state["history"]:
        upgrade_run(run)
    if state["current"]:
        upgrade_run(state["current"])
    # Keep completed evidence by stable question ID. Never mix versions in a test.
    if state["current"] and state["current"]["version"] != topic["version"]:
        close_run(state)
    return topic, row, state


@router.get("")
def progress(tid: TopicId, db: Session = Depends(get_db), ctx: LearnerCtx = Depends(learner_in_scope)):
    _, row, state = load_state(db, ctx, tid)
    return {"revision": row.revision if row else 0, **state}


class Change(BaseModel):
    revision: int = Field(ge=0)
    version: int = Field(ge=1)
    action: Literal["start", "answer", "hint", "pause", "discard", "date", "read",
                    "retry", "reveal", "skip", "next", "round", "finish"]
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
        close_run(state)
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


def exam_answer(body, state, questions, day):
    run = state["current"]
    skip = body.action == "skip"
    require(skip or body.action == "answer" and body.self_mark is None and
            body.values and all(v.strip() for v in body.values))
    run["answers"].append(dict(id=body.question, values=[] if skip else body.values, hints=0,
                               day=day, self_check=False, skipped=skip, tries=int(not skip)))
    if len(run["answers"]) == len(run["queue"]):
        for entry in run["answers"]:
            entry["ok"] = not entry["skipped"] and check(questions[entry["id"]], entry["values"])
        if not start_round(run, body.question):
            close_run(state)


def advance(body, state, questions, day):
    run = state["current"]
    require(run)
    review = run.get("review")
    testing = run["mode"] in EXAMS and not review
    if body.action == "finish":
        require(not testing)
        close_run(state)
        return
    key = current_question(run)
    if body.action == "round":
        require(review and key is None)
        require(start_round(run, review["queue"][-1]))
        return
    require(key and body.question == key)
    if testing:
        exam_answer(body, state, questions, day)
        return

    q = questions[key]
    pending = run.get("pending")
    feedback = pending and not pending.get("retrying")
    if body.action == "retry":
        require(feedback and not pending["ok"])
        pending["retrying"] = True
    elif body.action == "hint":
        require(not feedback and run["hints"] < len(q["hints"]))
        run["hints"] += 1
    elif body.action == "answer":
        require(not feedback)
        self_check = q["kind"] == "oral" or run["mode"] == "cards"
        require(self_check == (body.self_mark is not None))
        require(self_check or body.values and all(v.strip() for v in body.values))
        attempt(run, q, day, body.values, body.self_mark if self_check else check(q, body.values))
    elif body.action == "reveal":
        require(not feedback or not pending["ok"])
        attempt(run, q, day, [], False, reveal=True)
    else:
        if body.action == "skip":
            require(not feedback)
            attempt(run, q, day, [], False, skip=True)
        else:
            require(body.action == "next" and feedback)
        if commit_attempt(run):
            close_run(state)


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
            run = state["current"]
            if run and body.action not in ("read", "start") and not (run["mode"] in EXAMS and run.get("review")):
                run["seconds"] += body.seconds
        if body.action == "start":
            start(body, state, questions, day)
        elif body.action == "discard":
            require(state["current"])
            close_run(state)
        elif body.action not in ("read", "pause"):
            advance(body, state, questions, day)
    return save_state(db, ctx, tid, row, body.revision, state)
