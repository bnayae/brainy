"""What this run has to check. A commit that passed is never checked again, and the upload relies on that.

  plan.py plan      Decides which jobs run, and writes it for the workflow: run, proof, and for the browser tests: parts, only.
  plan.py try       For a try on a branch (.github/workflows/try.yml): which tests, and on how many computers.
  plan.py confirm   Before an upload: every job passed now, or the plan has the proof that it passed before.

The proof is a run of this same workflow that succeeded, in this repository, on the very same commit. A commit that only
adds words or tests to one that passed runs only what that touches. Whatever isn't known here is checked in full, and
so is everything when GitHub gives no answer. docs/check-once.md tells how to carry it to another repository.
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
# Nothing here reaches the app. The rules check reads them, and it is in BASE.
WORDS = re.compile(r"^(specs|log|ideas|docs|\.agents)/|^[A-Z]+\.md$")
# Run by BASE alone. How long each test took only says who plays it, never whether.
UNIT = re.compile(r"\.test\.(ts|tsx|mjs)$|^ci/test_\w+\.py$|^ci/times\.json$")
# A browser test. What the tests share isn't one, so it counts as unknown.
BROWSER = re.compile(r"^apps/web/e2e/([\w-]+)\.spec\.ts$")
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


def passed(repo, query):
    """The commits on which this workflow succeeded, by what GitHub answers to the query."""
    url = f"{os.environ.get('GITHUB_API_URL', 'https://api.github.com')}/repos/{repo}/actions/workflows/"
    url += f"{os.path.basename(WORKFLOW)}/runs?" + urllib.parse.urlencode({"status": "success", "per_page": 100, **query})
    ask = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json"})
    ask.add_header("Authorization", f"Bearer {os.environ['GITHUB_TOKEN']}")
    with urllib.request.urlopen(ask, timeout=30) as answer:
        return commits(json.load(answer), repo)


def commits(answer, repo):
    """Only runs from this repository count, and only those that were pushed or started by hand here."""
    return {
        r["head_sha"]
        for r in answer.get("workflow_runs", [])
        if r.get("conclusion") == "success"
        and r.get("event") in ("push", "workflow_dispatch")
        and (r.get("head_repository") or {}).get("full_name") == repo
        and r.get("path", "").split("@")[0] == WORKFLOW
    }


def git(*args):
    return subprocess.run(["git", "-c", "core.quotepath=off", *args], check=True, capture_output=True, text=True).stdout


def main_plan():
    jobs = jobs_of(open(WORKFLOW, encoding="utf-8").read())
    head = git("rev-parse", "HEAD").strip()
    try:
        repo = os.environ["GITHUB_REPOSITORY"]
        green = passed(repo, {"head_sha": head}) | passed(repo, {})
        back = git("rev-list", f"--max-count={BACK}", "--skip=1", "HEAD").split()
        changed = lambda sha: git("diff", "--name-only", "--no-renames", sha, head).splitlines()
        run, proof, only = plan(head, back, green, changed, jobs, os.environ.get("AGAIN") == "true")
    except Exception as e:  # no answer is no proof
        print(f"No answer ({type(e).__name__}: {e}), so everything is checked.")
        run, proof, only = set(jobs), None, set()
    if proof == head:
        print(f"{head[:7]} already passed. Nothing is checked again.")
    else:
        print(f"{head[:7]} stands on {proof[:7]}, which passed." if proof else "Everything is checked.")
        print("Runs: " + ", ".join(sorted(run)) + (f" (only {', '.join(sorted(only))})" if only else ""))
    parts = shared.many(shared.known(), only)
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a", encoding="utf-8") as out:
        out.write(f"run={json.dumps(sorted(run))}\nproof={proof or ''}\n")
        out.write(f"parts={json.dumps(list(range(1, parts + 1)))}\nonly={' '.join(sorted(only))}\n")


def tried(asked, changed):
    """The spec files that a try plays: those that were asked for, or else those that the branch changed."""
    return sorted(set(asked) or {m[1] for m in map(BROWSER.match, changed) if m})


def busy(repo):
    """Whether the checks of a commit are running or waiting. They need all the computers, so a try takes only one."""
    url = f"{os.environ.get('GITHUB_API_URL', 'https://api.github.com')}/repos/{repo}/actions/workflows/{os.path.basename(WORKFLOW)}/runs"
    for status in ("in_progress", "queued", "pending"):
        ask = urllib.request.Request(f"{url}?status={status}&per_page=1", headers={"Accept": "application/vnd.github+json"})
        ask.add_header("Authorization", f"Bearer {os.environ['GITHUB_TOKEN']}")
        with urllib.request.urlopen(ask, timeout=30) as answer:
            if json.load(answer)["total_count"]:
                return True
    return False


def main_try():
    only = tried(os.environ.get("TESTS", "").split(), git("diff", "--name-only", "origin/main...HEAD").splitlines())
    if not only:
        sys.exit("This branch changed no browser test. Say which ones to play, such as: town forge")
    try:
        most = 1 if busy(os.environ["GITHUB_REPOSITORY"]) else 2
    except Exception as e:  # no answer, so the version may be waiting
        print(f"No answer ({type(e).__name__}: {e}).")
        most = 1
    parts = shared.many(shared.known(), only, os.environ.get("MATCH", ""))
    print(f"Plays {', '.join(only)} in {parts} parts, {most} at a time.")
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a", encoding="utf-8") as out:
        out.write(f"parts={json.dumps(list(range(1, parts + 1)))}\nonly={' '.join(only)}\nmost={most}\n")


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
