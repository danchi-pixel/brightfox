"""Private, source-referenced preparation using only the scratch household."""
from collections import Counter

import pytest
from sqlalchemy import delete

from app.config import settings
from app.content.adventure import Adventure
from app.content.registry import content
from app.db import SessionLocal
from app.learning.adventure import upgrade_run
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
    assert run["queue"] == queue and run["seconds"] == 20
    assert run["pending"]["hints"] == 1 and not run["pending"]["ok"]
    assert kid.put(url, json=attempt).status_code == 409
    assert kid.put(url, json=change(3, "pause", version=999)).status_code == 409
    assert dan.admin.get(url).json()["current"] == run
    assert kid.put(url, json=change(3, "retry", question=queue[0])).status_code == 200
    assert kid.get(url).json()["current"]["pending"]["retrying"]
    assert kid.put(url, json=change(4, "answer", question=queue[0],
                                   values=["Kako strmina vpliva na lego hiš?"])).status_code == 200
    advanced = kid.put(url, json=change(5, "next", question=queue[0])).json()["current"]
    a = advanced["answers"][0]
    assert a["ok"] and a["first_wrong"] == ["napačno"] and a["hints"] == 1 and a["tries"] == 2
    assert advanced["queue"] == queue and len(advanced["answers"]) == 1
    closed = kid.put(url, json=change(6, "finish")).json()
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
    assert kid.put(url, json=change(1, "reveal", question=queue[0])).status_code == 400
    for i, q in enumerate(qs):
        body = change(i+1, "answer" if i else "skip", question=q["id"], values=q["correct"])
        assert kid.put(url, json=body).status_code == 200
        data = kid.get(url).json()
        if i < len(qs)-1:
            assert "ok" not in data["current"]["answers"][-1]
            assert not data["history"]
    assert data["current"]["review"]["queue"] == queue[:1]
    assert data["current"]["answers"][0]["skipped"]
    assert kid.put(url, json=change(data["revision"], "answer", question=queue[0], values=qs[0]["correct"])).status_code == 200
    end = kid.put(url, json=change(data["revision"]+1, "next", question=queue[0])).json()
    assert not end["current"] and len(end["history"]) == 1
    run = end["history"][0]
    assert run["timed"] and run["complete"] and sum(a["ok"] for a in run["answers"]) == len(qs)-1
    assert run["answers"][0]["mastered_day"]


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


@pytest.fixture
def play(geo):
    kid, url = geo

    def send(action, question=None, values=None, **options):
        before = kid.get(url).json()
        body = change(before["revision"], action, question=question, values=values or [], **options)
        response = kid.put(url, json=body)
        assert response.status_code == 200, response.text
        return response.json()

    return send


def test_wrong_skip_assist_reveal_and_finite_review(play):
    ids = ["veda-2", "teren-2", "globus-2", "del-2", "zrak-2"]
    play("start", mode="practice", queue=ids)
    play("answer", ids[0], ["jezero"])
    play("retry", ids[0])
    play("answer", ids[0], ["geografija"])
    play("next", ids[0])
    play("skip", ids[1])
    play("hint", ids[2])
    play("answer", ids[2], ["atlas"])
    play("next", ids[2])
    play("answer", ids[3], ["pokrajina"])
    play("next", ids[3])
    play("reveal", ids[4])
    play("retry", ids[4])
    play("answer", ids[4], ["atmosfera"])
    run = play("next", ids[4])["current"]
    assert run["queue"] == ids and len(run["answers"]) == 5
    assert run["answers"][0]["first_wrong"] == ["jezero"]
    assert run["answers"][1]["skipped"] and run["answers"][1]["tries"] == 0
    assert run["answers"][2]["hints"] == 1
    assert run["answers"][4]["revealed"] and run["answers"][4]["ok"]
    assert run["review"] == dict(number=1, queue=[ids[0], ids[1], ids[2], ids[4]], index=0)

    play("answer", ids[0], ["geografija"])
    play("next", ids[0])
    play("answer", ids[1], ["atlas"])
    play("reveal", ids[1])
    resumed = play("pause")["current"]
    assert resumed["pending"]["revealed"] and resumed["review"]["index"] == 1
    play("next", ids[1])
    play("hint", ids[2])
    play("answer", ids[2], ["atlas"])
    play("next", ids[2])
    stopped = play("skip", ids[4])["current"]
    assert stopped["review"]["index"] == len(stopped["review"]["queue"])
    assert stopped["answers"][0]["mastered_day"]
    assert "mastered_day" not in stopped["answers"][2]
    another = play("round")["current"]
    assert another["review"] == dict(number=2, queue=[ids[1], ids[2], ids[4]], index=0)
    play("answer", ids[1], ["geograf"])
    end = play("finish")
    assert end["current"] is None and len(end["history"]) == 1
    result = end["history"][0]
    assert result["complete"] and len(result["answers"]) == len(ids)
    assert result["answers"][1]["mastered_day"] and result["answers"][1]["skipped"]
    assert "review" not in result


def test_wrong_continue_without_reveal_and_stop_at_round_boundary(play):
    play("start", mode="atlas", queue=["celine-4"])
    play("answer", "celine-4", ["A"])
    run = play("next", "celine-4")["current"]
    assert run["review"]["queue"] == ["celine-4"] and not run["answers"][0]["ok"]
    play("answer", "celine-4", ["A"])
    play("retry", "celine-4")
    play("answer", "celine-4", ["C"])
    play("next", "celine-4")
    end = play("finish")
    assert end["current"] is None and len(end["history"][0]["answers"]) == 1
    assert not end["history"][0]["answers"][0].get("mastered_day")


@pytest.mark.parametrize(("mode", "key"), [("explain", "uporaba-3"), ("cards", "veda-2")])
def test_self_checks_can_retry_and_review_separately(play, mode, key):
    play("start", mode=mode, queue=[key])
    play("answer", key, self_mark=False)
    play("retry", key)
    play("answer", key, self_mark=True)
    assert play("next", key)["current"]["review"]["queue"] == [key]
    play("answer", key, self_mark=True)
    end = play("next", key)
    item = end["history"][0]["answers"][0]
    assert item["self_check"] and item["mastered_day"] and item["tries"] == 2


def test_round_boundary_avoids_consecutive_repeats(play):
    play("start", mode="practice", queue=["veda-2", "teren-2", "del-2"])
    for key in ["veda-2", "teren-2", "del-2"]:
        play("skip", key)
    play("answer", "veda-2", ["geografija"])
    play("next", "veda-2")
    play("skip", "teren-2")
    play("skip", "del-2")
    assert play("round")["current"]["review"]["queue"] == ["teren-2", "del-2"]


def test_existing_inserted_repeats_are_not_extra_score_or_completion():
    a = dict(id="veda-2", ok=False, hints=0, day="2026-12-14")
    b = dict(a, id="del-2", ok=True)
    old = dict(queue=[a["id"], b["id"], a["id"]], answers=[a, b])
    upgrade_run(old)
    assert old["queue"] == [a["id"], b["id"]] and old["review"]["queue"] == [a["id"]]
    history = dict(queue=[a["id"], b["id"], a["id"]], answers=[a, b, dict(a, ok=True)], complete=True)
    upgrade_run(history)
    assert len(history["answers"]) == 2 and not history["answers"][0]["ok"]
    assert history["answers"][0]["mastered_day"] == a["day"]
