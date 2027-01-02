"""Shares the browser tests out between the computers, so that all of them are done at about the same time.

  parts.py run 3 8        The third of eight parts: builds what its tests need, plays them, and sees that each one answered.
  parts.py names 8 3 5    The names of the tests of the third and the fifth of eight parts of a full round.
  parts.py learn FOLDER   Writes ci/times.json anew from the reports of a round (gh run download RUN -p 'part-*' -D FOLDER).

The tests are read from Playwright itself, so a new one is in a part without being named anywhere. How long each one took
is in ci/times.json, and one that isn't there counts as an ordinary one. ONLY holds the spec files that are needed, or
nothing for all of them, and ALSO single tests beside them, by name (ci/plan.py). MATCH is only for a try (.github/workflows/try.yml): a pattern for the size and the
titles. docs/check-once.md tells why.
"""
import json, math, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
WEB = os.path.join(ROOT, "apps/web")
TIMES = os.path.join(HERE, "times.json")
# Tests that need more than a build and a browser have a job of their own in the workflow. By file, and a pattern for the
# title where only some of its tests do.
OWN = {"rooms": "", "solo": "", "site": "", "speed": r"^what it costs to open"}
# Most tests play the build of the players. These need another one, with the microphone, as in the app.
BUILDS = {
    "voice": ({"VITE_VOICE": "1"}, {"menu", "mine", "characters", "about", "notes", "wishes"}),
    # A street that waits for an owner isn't in the build of the players (apps/web/src/games.ts).
    "waiting": ({"VITE_WAITING_GAMES": "1"}, {"electric"}),
}
# Seconds of tests in one part, and a test that nobody measured yet. Shorter parts are sooner played again when one
# fails, and each costs about a minute before it begins.
PART, UNKNOWN = 420, 90


def name(test):
    """A test as Playwright writes it in a list: its size, its file, and its titles."""
    return f"[{test['size']}] › {test['file']} › {' › '.join(test['titles'])}"


def spec(file):
    return os.path.basename(file).removesuffix(".spec.ts")


def found(report):
    """All the tests in a report of Playwright: [{size, file, titles, results}]."""
    out = []

    def go(suite, titles):
        for s in suite.get("specs", []):
            for t in s["tests"]:
                size, results = t["projectName"], [r["status"] for r in t.get("results", [])]
                took = sum(r.get("duration", 0) for r in t.get("results", [])) / 1000
                out.append({"size": size, "file": s["file"], "titles": [*titles, s["title"]], "results": results, "took": took})
        for inner in suite.get("suites", []):
            go(inner, [*titles, inner["title"]])

    for file in report.get("suites", []):
        go(file, [])
    return out


def asked(name, only, also):
    """Whether this test is needed. With neither files nor names, all of them are."""
    return (not only and not also) or spec(name.split(" › ")[1]) in only or name in also


def ours(tests, only=(), match="", also=()):
    """Without those that have a job of their own."""
    own = lambda t: spec(t["file"]) in OWN and re.search(OWN[spec(t["file"])], t["titles"][0])
    return [t for t in tests if not own(t) and asked(name(t), only, also) and re.search(match, name(t))]


def seconds(test, times):
    return times.get(name(test), UNKNOWN)


def many(times, only=(), match="", also=()):
    """How many parts there are."""
    all_ = sum(s for n, s in times.items() if asked(n, only, also) and re.search(match, n))
    return max(1, math.ceil(all_ / PART))


def share(tests, times, parts):
    """The longest first, each to the part that has least. The same list always gives the same parts."""
    out = [[0.0, []] for _ in range(parts)]
    for t in sorted(tests, key=lambda t: (-seconds(t, times), name(t))):
        least = min(out, key=lambda p: p[0])
        least[0] += seconds(t, times)
        least[1].append(t)
    return [p[1] for p in out]


def build_of(test):
    return next((b for b, (_, files) in BUILDS.items() if spec(test["file"]) in files), "players")


def silent(asked, answered):
    """The tests that were asked for and didn't pass, each with what it said. Skipping itself is an answer."""
    said = {name(t): t["results"] for t in answered}
    good = ("passed", "skipped")
    return [f"{name(t)}: {said.get(name(t)) or 'nothing'}" for t in asked if (said.get(name(t)) or [""])[-1] not in good]


# ---- With Playwright


def known():
    with open(TIMES, encoding="utf-8") as f:
        return json.load(f)


def playwright(*args, **env):
    return ["npx", "playwright", "test", *args], {"cwd": WEB, "env": {**os.environ, **env}}


def listed():
    command, where = playwright("--list", "--reporter=json")
    return found(json.loads(subprocess.run(command, check=True, stdout=subprocess.PIPE, text=True, **where).stdout))


def run(part, parts, only, match="", also=()):
    all_ = listed()
    mine = share(ours(all_, only, match, also), known(), parts)[part - 1]
    gone = [s for s in only if os.path.exists(f"{WEB}/e2e/{s}.spec.ts") and not any(spec(t["file"]) == s for t in all_)]
    gone += [n for n in also if n not in set(map(name, all_)) and spec(n.split(" › ")[1]) not in only]
    if match and not ours(all_, only, match):
        sys.exit(f"No test matches {match}.")
    if gone:
        sys.exit(f"No tests were found in {', '.join(gone)}.")
    print(f"Part {part} of {parts}: {len(mine)} tests.", flush=True)
    wrong, answered = [], []
    os.makedirs(f"{WEB}/shots", exist_ok=True)
    for build in ("players", *BUILDS):
        tests = [t for t in mine if build_of(t) == build]
        if not tests:
            continue
        more = BUILDS[build][0] if build in BUILDS else {}
        subprocess.run(["npm", "run", "build"], check=True, cwd=ROOT, env={**os.environ, **more})
        asked, told = f"{WEB}/shots/asked-{build}.txt", f"{WEB}/shots/report-{build}.json"
        with open(asked, "w", encoding="utf-8") as f:
            f.write("\n".join(map(name, tests)) + "\n")
        command, where = playwright(
            "--workers=1", f"--test-list={asked}", "--reporter=list,html,json",
            PLAYWRIGHT_JSON_OUTPUT_NAME=told, PLAYWRIGHT_HTML_OPEN="never",
            PLAYWRIGHT_HTML_OUTPUT_DIR=f"playwright-report/{build}", **more,
        )  # fmt: skip
        if os.path.exists(told):
            os.remove(told)
        if subprocess.run(command, **where).returncode:
            wrong.append(f"the tests on the build of {build} failed")
        if os.path.exists(told):
            with open(told, encoding="utf-8") as f:
                answered += found(json.load(f))
    wrong += silent(mine, answered)
    if wrong:
        sys.exit("\n".join(["This part didn't pass:", *wrong]))
    skipped = sum(t["results"][-1:] == ["skipped"] for t in answered)
    print(f"All {len(mine)} answered: {len(mine) - skipped} passed, {skipped} aren't for their size.")


def learn(folder):
    times = {}
    for at, _, files in os.walk(folder):
        for file in files:
            if re.fullmatch(r"report-\w+\.json", file):
                with open(os.path.join(at, file), encoding="utf-8") as f:
                    times |= {name(t): round(t["took"]) for t in found(json.load(f)) if t["results"]}
    with open(TIMES, "w", encoding="utf-8") as f:
        f.write(json.dumps(dict(sorted(times.items())), ensure_ascii=False, indent=2) + "\n")
    print(f"{len(times)} tests, {sum(times.values()) / 60:.0f} minutes, {many(times)} parts.")


if __name__ == "__main__":
    if sys.argv[1] == "learn":
        learn(sys.argv[2])
    elif sys.argv[1] == "names":
        parts, times = int(sys.argv[2]), known()
        whole = share(ours(listed()), times, parts)
        print(json.dumps([name(t) for one in sys.argv[3:] for t in whole[int(one) - 1]] if parts == many(times) else []))
    else:
        run(int(sys.argv[2]), int(sys.argv[3]), os.environ.get("ONLY", "").split(), os.environ.get("MATCH", ""), json.loads(os.environ.get("ALSO") or "[]"))
