"""What this run has to check. A commit that passed is never checked again, and the upload relies on that.

  plan.py plan      Decides which jobs run, and writes it for the workflow: run, proof, and for the browser tests: parts, only, also.
  plan.py try       For a try on a branch (.github/workflows/try.yml): which tests, and where each part waits for its turn.
  plan.py confirm   Before an upload: every job passed now, or the plan has the proof that it passed before.

The proof is a run of this same workflow that succeeded, in this repository, on the very same commit. A commit that only
adds words or tests to one that passed runs only what that touches. Whatever isn't known here is checked in full, and
so is everything when GitHub gives no answer.

A round in which nothing failed but parts of the browser tests is the proof of all the rest, also when it was a short one that
stood on a round before it. When only words and tests changed since then, what is played is the tests that changed and every
test of the parts that failed, as those parts wrote them in their logs. docs/check-once.md tells how to carry it to another
repository.
"""
import json, os, re, subprocess, sys, urllib.parse, urllib.request

import parts as shared

WORKFLOW = ".github/workflows/ci.yml"
# Never part of what is decided: the plan itself, and what comes after the checks.
AROUND = {"plan", "release"}
# The rules, lint, types, unit tests and the build. It always runs for a new commit.
BASE = "check"
# The browser tests, in parts of equal length: ci/parts.py.
PLAY = "play"
# Documents, and nothing that a player sees. The rules check reads them, and it is in BASE.
WORDS = re.compile(r"^(specs|log|ideas|docs|\.agents)/|^[A-Z]+\.md$")
# Run by BASE alone. How long each test took only says who plays it, never whether.
UNIT = re.compile(r"\.test\.(ts|tsx|mjs)$|^ci/test_\w+\.py$|^ci/times\.json$")
# A browser test. What the tests share isn't one, so it counts as unknown.
BROWSER = re.compile(r"^apps/web/e2e/([\w-]+)\.spec\.ts$")
# Computers that the tries of all branches take together, of the twenty that all runs share.
PLACES = 3
# How far back one looks for a commit that passed.
BACK = 40


def jobs_of(text):
    """The jobs of the workflow, each with its own part of the file."""
    parts = re.split(r"(?m)^  ([\w-]+):\n", text.split("\njobs:\n", 1)[1])
    return {name: body for name, body in zip(parts[1::2], parts[2::2]) if name not in AROUND}


def takes(test, jobs):
    """The jobs that run a browser test: those that name it, and the parts unless all of it has a job of its own."""
    named = {job for job, body in jobs.items() for line in re.findall(r"npm run e2e --(.*)", body) if f" {test}.spec" in line}
    return named | (set() if shared.OWN.get(test) == "" else {PLAY})


def needed(files, jobs):
    """(the jobs that a change of these files asks for, the browser tests that the parts play or nothing for all)."""
    run, only = {BASE}, set()
    for f in files:
        if WORDS.search(f) or UNIT.search(f):
            continue
        test = BROWSER.match(f)
        if not test:
            return set(jobs), set()
        run |= takes(test[1], jobs)
        only |= {test[1]} if PLAY in takes(test[1], jobs) else set()
    return run, only


def plan(head, back, green, changed, jobs, again=False):
    """(jobs to run, the commit that is relied on, the browser tests or nothing for all). `green`: commits that passed.
    `changed(a)`: files from a to head."""
    if again:
        return set(jobs), None, set()
    if head in green:
        return set(), head, set()
    best = set(jobs), None, set()
    for sha in back:
        if sha not in green:
            continue
        run, only = needed(changed(sha), jobs)
        if (len(run), len(only)) < (len(best[0]), len(best[2])):
            best = run, sha, only
    return best


def unplayed(answered, jobs):
    """The parts of the browser tests that didn't pass, when everything else in a round did, or else nothing. In a round that
    stood on an older one, what its plan left out was skipped. `answered`: [(job, how it ended)], with the names that GitHub
    shows."""
    parts, rest = {}, {}
    for name, how in answered:
        job, _, one = name.removesuffix(")").partition(" (")
        if job == PLAY and one.isdigit():
            parts[int(one)] = how
        elif job != "release":
            rest.setdefault(job, set()).add(how)
    whole = set(rest) == (set(jobs) | {"plan"}) - {PLAY} and set(parts) == set(range(1, len(parts) + 1))
    good = lambda job, how: how == {"success"} or (how == {"skipped"} and job not in ("plan", BASE))
    if not whole or not parts or not all(good(*one) for one in rest.items()):
        return None
    return sorted(one for one, how in parts.items() if how != "success")


def asked_in(log):
    """The tests that a part was asked for, as it wrote them before it began, or nothing when they aren't all there."""
    told = re.findall(r"(?m)^(?:\S+Z )?Asked (\d+) of (\d+): (.+?)\r?$", log)
    return [name for _, _, name in told] if [(i, n) for i, n, _ in told] == [(str(i + 1), str(len(told))) for i in range(len(told))] else []


def confirm(run, proof, needs):
    """Why this commit may not go out, or nothing."""
    wrong = []
    if needs.get("plan", {}).get("result") != "success":
        wrong.append("there is no plan")
    for job, now in needs.items():
        result = now.get("result")
        if job == "plan" or result == "success":
            continue
        if result == "skipped" and proof and job not in run:
            continue
        wrong.append(f"{job}: {result}")
    if len(needs) < 2:
        wrong.append("nothing was checked")
    return wrong


# ---- What GitHub and git say


def read(path, **query):
    url = f"{os.environ.get('GITHUB_API_URL', 'https://api.github.com')}/repos/{path}?" + urllib.parse.urlencode(query)
    it = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json"})
    # A log lies with another host, and the key isn't for it.
    it.add_unredirected_header("Authorization", f"Bearer {os.environ['GITHUB_TOKEN']}")
    with urllib.request.urlopen(it, timeout=30) as answer:
        return answer.read().decode("utf-8", "replace")


def ask(path, **query):
    return json.loads(read(path, **{"per_page": 100, **query}))


def rounds(answer, repo, how="success"):
    """Only runs from this repository count, and only those that were pushed or started by hand here."""
    return [
        r
        for r in answer.get("workflow_runs", [])
        if r.get("conclusion") == how
        and r.get("event") in ("push", "workflow_dispatch")
        and (r.get("head_repository") or {}).get("full_name") == repo
        and r.get("path", "").split("@")[0] == WORKFLOW
    ]


def passed(repo, **query):
    """The commits on which this workflow succeeded, by what GitHub answers to the query."""
    answer = ask(f"{repo}/actions/workflows/{os.path.basename(WORKFLOW)}/runs", status="success", **query)
    return {r["head_sha"] for r in rounds(answer, repo)}


def nearly(repo, back, changed, jobs):
    """The same answer as `plan` and the single tests to play, from a round in which only browser tests failed."""
    answer = ask(f"{repo}/actions/workflows/{os.path.basename(WORKFLOW)}/runs", status="failure")
    ids = {r["head_sha"]: r["id"] for r in reversed(rounds(answer, repo, "failure"))}
    for sha in back:
        run, only = needed(changed(sha), jobs)
        if run == set(jobs):
            return None  # the app changed here, so it did since every older one too
        if sha not in ids:
            continue
        answered, page = [], 1
        while got := ask(f"{repo}/actions/runs/{ids[sha]}/jobs", per_page=30, page=page)["jobs"]:
            answered, page = answered + got, page + 1
        left = unplayed([(j["name"], j["conclusion"]) for j in answered], jobs)
        job = {j["name"]: j["id"] for j in answered}
        also = [asked_in(read(f"{repo}/actions/jobs/{job[f'{PLAY} ({one})']}/logs")) for one in left or []]
        if also and all(also):
            return run | {PLAY}, sha, only, sum(also, [])
    return None


def git(*args):
    return subprocess.run(["git", "-c", "core.quotepath=off", *args], check=True, capture_output=True, text=True).stdout


def main_plan():
    jobs = jobs_of(open(WORKFLOW, encoding="utf-8").read())
    head = git("rev-parse", "HEAD").strip()
    also = []
    try:
        repo = os.environ["GITHUB_REPOSITORY"]
        green = passed(repo, head_sha=head) | passed(repo)
        back = git("rev-list", f"--max-count={BACK}", "--skip=1", "HEAD").split()
        changed = lambda sha: git("diff", "--name-only", "--no-renames", sha, head).splitlines()
        again = os.environ.get("AGAIN") == "true"
        run, proof, only = plan(head, back, green, changed, jobs, again)
        if run == set(jobs) and not again:
            run, proof, only, also = nearly(repo, back, changed, jobs) or (run, proof, only, also)
    except Exception as e:  # no answer is no proof
        print(f"No answer ({type(e).__name__}: {e}), so everything is checked.")
        run, proof, only, also = set(jobs), None, set(), []
    if proof == head:
        print(f"{head[:7]} already passed. Nothing is checked again.")
    else:
        which = f"where everything passed but parts with {len(also)} browser tests" if also else "which passed"
        print(f"{head[:7]} stands on {proof[:7]}, {which}." if proof else "Everything is checked.")
        print("Runs: " + ", ".join(sorted(run)) + (f" (only {', '.join(sorted(only))})" if only else ""))
        print("\n".join(["And these, whose part failed there:", *also] if also else []))
    parts = shared.many(shared.known(), only, also=also)
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a", encoding="utf-8") as out:
        out.write(f"run={json.dumps(sorted(run))}\nproof={proof or ''}\n")
        out.write(f"parts={json.dumps(list(range(1, parts + 1)))}\nonly={' '.join(sorted(only))}\nalso={json.dumps(also)}\n")


def tried(asked, changed):
    """The spec files that a try plays: those that were asked for, or else those that the branch changed."""
    return sorted(set(asked) or {m[1] for m in map(BROWSER.match, changed) if m})


def spread(parts, first, places=PLACES):
    """Where each part of a try waits for its turn. All branches share these places, and one part plays in each."""
    return [{"part": part, "place": (first + part) % places + 1} for part in range(1, parts + 1)]


def main_try():
    only = tried(os.environ.get("TESTS", "").split(), git("diff", "--name-only", "origin/main...HEAD").splitlines())
    if not only:
        sys.exit("This branch changed no browser test. Say which ones to play, such as: town forge")
    parts = spread(shared.many(shared.known(), only, os.environ.get("MATCH", "")), int(os.environ.get("GITHUB_RUN_NUMBER", 0)))
    print(f"Plays {', '.join(only)} in {len(parts)} parts. {PLACES} parts play at a time, of all branches together.")
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a", encoding="utf-8") as out:
        out.write(f"parts={json.dumps(parts)}\nonly={' '.join(only)}\n")


def main_confirm():
    needs = json.loads(os.environ["NEEDS"])
    said = needs.get("plan", {}).get("outputs", {})
    proof = said.get("proof", "")
    wrong = confirm(set(json.loads(said.get("run") or "[]")), proof, needs)
    if wrong:
        sys.exit("This commit didn't pass, so it doesn't go out: " + "; ".join(wrong))
    print(f"Every check passed, here or on {proof[:7]}." if proof else "Every check passed here.")


if __name__ == "__main__":
    {"plan": main_plan, "try": main_try, "confirm": main_confirm}[sys.argv[1]]()
