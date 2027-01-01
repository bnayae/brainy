"""What this run has to check. A commit that passed is never checked again, and the upload relies on that.

  plan.py plan      Decides which jobs run, and writes it for the workflow: run, proof.
  plan.py confirm   Before an upload: every job passed now, or the plan has the proof that it passed before.

The proof is a run of this same workflow that succeeded, in this repository, on the very same commit. A commit that only
adds words or tests to one that passed runs only what that touches. Whatever isn't known here is checked in full, and
so is everything when GitHub gives no answer. docs/check-once.md tells how to carry it to another repository.
"""
import json, os, re, subprocess, sys, urllib.parse, urllib.request

WORKFLOW = ".github/workflows/ci.yml"
# Never part of what is decided: the plan itself, and what comes after the checks.
AROUND = {"plan", "release"}
# The rules, lint, types, unit tests and the build. It always runs for a new commit.
BASE = "check"
# Nothing here reaches the app. The rules check reads them, and it is in BASE.
WORDS = re.compile(r"^(specs|log|ideas|docs|\.agents)/|^[A-Z]+\.md$")
# Run by BASE alone.
UNIT = re.compile(r"\.test\.(ts|tsx|mjs)$|^ci/test_\w+\.py$")
# A browser test. What the tests share isn't one, so it counts as unknown.
BROWSER = re.compile(r"^apps/web/e2e/([\w-]+)\.spec\.ts$")
# How far back one looks for a commit that passed.
BACK = 40


def jobs_of(text):
    """The jobs of the workflow, each with its own part of the file."""
    parts = re.split(r"(?m)^  ([\w-]+):\n", text.split("\njobs:\n", 1)[1])
    return {name: body for name, body in zip(parts[1::2], parts[2::2]) if name not in AROUND}


def browser_jobs(jobs):
    """Which jobs run a browser test, read from the workflow itself: {test: jobs}, and the jobs that take all the rest."""
    named, rest = {}, {}
    for job, body in jobs.items():
        for line in re.findall(r"npm run e2e --(.*)", body):
            left_out = re.search(r'--grep-invert "([^"]*\.spec[^"]*)"', line)
            if left_out:
                rest[job] = set(re.findall(r"([\w-]+)\.spec", left_out[1]))
            for test in re.findall(r"([\w-]+)\.spec", line.replace(left_out[0], "") if left_out else line):
                named.setdefault(test, set()).add(job)
    return named, rest


def needed(files, jobs):
    """The jobs that a change of these files asks for."""
    named, rest = browser_jobs(jobs)
    run = {BASE}
    for f in files:
        if WORDS.search(f) or UNIT.search(f):
            continue
        test = BROWSER.match(f)
        takes = named.get(test[1], set()) | {j for j, out in rest.items() if test[1] not in out} if test else set()
        if not takes:
            return set(jobs)
        run |= takes
    return run


def plan(head, back, green, changed, jobs, again=False):
    """(jobs to run, the commit that is relied on). `green`: commits that passed. `changed(a)`: files from a to head."""
    if again:
        return set(jobs), None
    if head in green:
        return set(), head
    best = set(jobs), None
    for sha in back:
        if sha not in green:
            continue
        files = changed(sha)
        run = needed(files, jobs)
        if len(run) < len(best[0]):
            best = run, sha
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
        run, proof = plan(head, back, green, changed, jobs, os.environ.get("AGAIN") == "true")
    except Exception as e:  # no answer is no proof
        print(f"No answer ({type(e).__name__}: {e}), so everything is checked.")
        run, proof = set(jobs), None
    if proof == head:
        print(f"{head[:7]} already passed. Nothing is checked again.")
    else:
        print(f"{head[:7]} stands on {proof[:7]}, which passed." if proof else "Everything is checked.")
        print("Runs: " + ", ".join(sorted(run)))
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a", encoding="utf-8") as out:
        out.write(f"run={json.dumps(sorted(run))}\nproof={proof or ''}\n")


def main_confirm():
    needs = json.loads(os.environ["NEEDS"])
    said = needs.get("plan", {}).get("outputs", {})
    proof = said.get("proof", "")
    wrong = confirm(set(json.loads(said.get("run") or "[]")), proof, needs)
    if wrong:
        sys.exit("This commit didn't pass, so it doesn't go out: " + "; ".join(wrong))
    print(f"Every check passed, here or on {proof[:7]}." if proof else "Every check passed here.")


if __name__ == "__main__":
    {"plan": main_plan, "confirm": main_confirm}[sys.argv[1]]()
