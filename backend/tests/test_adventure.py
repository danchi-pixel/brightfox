"""Private, source-referenced preparation using only the scratch household."""
from collections import Counter

import pytest
from sqlalchemy import delete

from app.config import settings
from app.content.adventure import Adventure
from app.content.registry import content
from app.db import SessionLocal
from app.models import LabProgress
from app.routers.adventure import accepts, check

TID = "2026-12-14-erik-geografija"


@pytest.fixture
def geo(dan, monkeypatch):
    monkeypatch.setattr(settings, "local_family", "danijel")
    lid = dan.learners["Erik"]
    with SessionLocal() as db:
        db.execute(delete(LabProgress).where(LabProgress.learner_id == lid, LabProgress.topic_id == TID))
        db.commit()
    return dan.kids["Erik"], f"/api/learners/{lid}/topics/{TID}/adventure"


def change(revision, action, **kwargs):
    return {"revision": revision, "version": content().topics[TID]["version"], "action": action, **kwargs}


def test_adventure_visibility_and_parent_date(geo, dan, fam_b, monkeypatch):
    kid, url = geo
    assert kid.get(url).json()["test_date"] == "2026-12-18"
    assert fam_b.admin.get(url).status_code == 404
    assert dan.kids["Alan"].get(url).status_code == 404
    assert dan.kids["Alan"].get(f'/api/learners/{dan.learners["Alan"]}/topics/{TID}/adventure').status_code == 404
    body = change(0, "date", test_date="2026-12-22")
    assert kid.put(url, json=body).status_code == 403
    assert dan.admin.put(url, json=body).status_code == 200
    assert kid.get(url).json()["test_date"] == "2026-12-22"
    assert dan.admin.put(url, json=change(1, "read", seconds=30)).status_code == 403
    assert kid.put(url, json=change(1, "start", mode="practice", queue=["bogus"])).status_code == 400
    monkeypatch.setattr(settings, "local_family", None)
    assert kid.get(url).status_code == 404


def test_practice_retries_hints_and_stale_tabs(geo, dan):
    kid, url = geo
    queue = ["veda-1", "veda-2", "teren-1", "teren-2", "del-1"]
    assert kid.put(url, json=change(0, "start", mode="practice", queue=queue)).status_code == 200
    assert kid.put(url, json=change(1, "hint", question=queue[0], seconds=12)).status_code == 200
    attempt = change(2, "answer", question=queue[0], values=["napačno"], seconds=8)
    run = kid.put(url, json=attempt).json()["current"]
    assert run["queue"][4] == queue[0] and run["seconds"] == 20
    assert run["answers"][0]["hints"] == 1 and not run["answers"][0]["ok"]
    assert kid.put(url, json=attempt).status_code == 409
    assert kid.put(url, json=change(3, "pause", version=999)).status_code == 409
    assert dan.admin.get(url).json()["current"] == run
    closed = kid.put(url, json=change(3, "discard")).json()
    assert not closed["current"] and not closed["history"][0]["complete"]


def test_exam_grade_only_on_submission_and_resume(geo):
    kid, url = geo
    bank = content().topics[TID]["adventure"]
    qs = [q for l in bank["lessons"] for q in
          [x for x in bank["questions"] if x["topic"] == l["id"] and x["kind"] == "choice"][:2]]
    queue = [q["id"] for q in qs]
    assert kid.put(url, json=change(0, "start", mode="mock", queue=queue[:-1])).status_code == 400
    assert kid.put(url, json=change(0, "start", mode="mock", timed=True, queue=queue)).status_code == 200
    assert kid.put(url, json=change(1, "hint", question=queue[0])).status_code == 400
    for i, q in enumerate(qs):
        body = change(i+1, "answer", question=q["id"], values=q["correct"] if i else ["?"])
        assert kid.put(url, json=body).status_code == 200
        data = kid.get(url).json()
        if i < len(qs)-1:
            assert "ok" not in data["current"]["answers"][-1]
            assert not data["history"]
    assert data["current"] is None
    run = data["history"][0]
    assert run["timed"] and run["complete"] and sum(a["ok"] for a in run["answers"]) == len(qs)-1


def test_geography_source_and_answer_integrity():
    data = content().topics[TID]
    assert data["for"] == ["Erik"]
    bank = Adventure.model_validate(data["adventure"])
    assert len(bank.sources) == 24 and len(bank.lessons) == 12
    assert {s.id for s in bank.sources} == {s for q in bank.questions for s in q.sources}
    counts = Counter(q.concept for q in bank.questions if q.kind != "oral")
    assert len(counts) == 36 and min(counts.values()) >= 2
    for q in bank.questions:
        if q.kind == "oral":
            continue
        if q.correct == ["Ne drži"]:
            assert not check(q.model_dump(), q.correct)
        answer = q.correct[:1] if q.kind == "fill" else q.correct
        assert check(q.model_dump(), answer + (q.fixes[:1] if q.correct == ["Ne drži"] else []))
    assert accepts("Izohípsa", "izohipsa") and accepts("georgafija", "geografija")
    assert accepts("7.5 km", "7,5 km") and not accepts("7,5 m", "7,5 km")
    assert not accepts("24", "42") and not accepts("magma", "lava")
