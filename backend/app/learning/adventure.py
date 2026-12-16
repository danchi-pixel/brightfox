"""One fixed first pass, followed by bounded, opt-in repeat rounds.

Only original answers count toward the score. A pending attempt is durable
through pause/reload. Review updates the corresponding answer in place.
"""
EXAMS = {"diagnostic", "trial", "mock"}


def needs_review(answer):
    return not answer.get("mastered_day") and (
        not answer.get("ok") or answer["hints"] or answer.get("revealed") or answer.get("first_wrong") is not None
    )


def upgrade_run(run):
    """Fold repeats inserted by older players into the original question."""
    if len(set(run["queue"])) == len(run["queue"]):
        return
    original = {}
    for entry in run["answers"]:
        key = entry["id"]
        if key not in original:
            original[key] = entry
        elif entry.get("ok") and not entry["hints"]:
            original[key]["mastered_day"] = entry["day"]
    run["answers"] = list(original.values())
    run["queue"] = list(dict.fromkeys(run["queue"]))
    # The only item left in an old paused session may be an inserted repeat.
    if "complete" not in run and len(run["answers"]) == len(run["queue"]):
        start_round(run, run["answers"][-1]["id"])


def start_round(run, previous):
    queue = [a["id"] for a in run["answers"] if needs_review(a)]
    if not queue:
        return False
    if len(queue) > 1 and queue[0] == previous:
        queue.append(queue.pop(0))
    run["review"] = dict(number=run.get("review", {}).get("number", 0) + 1, queue=queue, index=0)
    return True


def current_question(run):
    review = run.get("review")
    if review:
        i = review["index"]
        return review["queue"][i] if i < len(review["queue"]) else None
    return run["queue"][len(run["answers"])]


def attempt(run, q, day, values, ok, *, reveal=False, skip=False):
    """Keep the first mistake for the parent report even after a successful retry."""
    item = run.setdefault("pending", dict(
        id=q["id"], day=day, values=[], ok=False, tries=0,
        self_check=q["kind"] == "oral" or run["mode"] == "cards",
    ))
    item.pop("retrying", None)
    item["hints"] = run["hints"]
    if reveal:
        item["revealed"] = True
    elif skip:
        item["skipped"] = True
    else:
        item.update(values=values, ok=ok, tries=item["tries"] + 1)
        if not ok:
            item.setdefault("first_wrong", values)


def commit_attempt(run):
    """Resolve one slot. Returns True when there is no further work."""
    item = run.pop("pending")
    item.pop("retrying", None)
    run["hints"] = 0
    review = run.get("review")
    if not review:
        run["answers"].append(item)
        return len(run["answers"]) == len(run["queue"]) and not start_round(run, item["id"])

    original = next(a for a in run["answers"] if a["id"] == item["id"])
    if item["ok"] and not item["hints"] and not item.get("revealed"):
        original["mastered_day"] = item["day"]
    review["index"] += 1
    # When questions remain, stop at a choice between another round and finishing.
    return review["index"] == len(review["queue"]) and not any(map(needs_review, run["answers"]))


def close_run(state):
    run = state["current"]
    if run.get("pending"):
        commit_attempt(run)
    complete = len(run["answers"]) == len(run["queue"])
    if complete or (run["mode"] not in EXAMS and run["answers"]):
        run.pop("review", None)
        state["history"].append({**run, "complete": complete})
    state["current"] = None
