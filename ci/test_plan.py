"""What is checked again and what isn't. No network."""
import os, re, sys, unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(__file__))
import parts as shared
import plan as p

TEXT = open(os.path.join(os.path.dirname(__file__), "..", p.WORKFLOW), encoding="utf-8").read()
JOBS = p.jobs_of(TEXT)
ALL = set(JOBS)
HEAD, OLD, OLDER = "c" * 40, "b" * 40, "a" * 40


def run(files, green=(OLD,), back=(OLD, OLDER), **more):
    got = files if isinstance(files, dict) else {OLD: files, OLDER: files}
    return p.plan(HEAD, back, set(green), got.get, JOBS, **more)


class Plan(unittest.TestCase):
    def test_a_commit_that_passed_is_not_checked_again(self):
        self.assertEqual(run([], green=(HEAD,)), (set(), HEAD, set()))

    def test_unless_someone_asks(self):
        self.assertEqual(run([], green=(HEAD,), again=True), (ALL, None, set()))

    def test_nothing_passed_so_everything_is_checked(self):
        self.assertEqual(run(["log/2027-01-01-0000-a.md"], green=()), (ALL, None, set()))

    def test_words_ask_only_for_the_rules(self):
        words = ["specs/2027-01-01-0000-a.md", "log/2027-01-01-0000-a.md", "docs/store/whats-new.txt", "AGENTS.md"]
        self.assertEqual(run(words), ({"check"}, OLD, set()))

    def test_a_browser_test_asks_only_for_itself(self):
        self.assertEqual(run(["apps/web/e2e/forge.spec.ts"]), ({"check", "play"}, OLD, {"forge"}))
        two = ["apps/web/e2e/forge.spec.ts", "apps/web/e2e/town.spec.ts"]
        self.assertEqual(run(two), ({"check", "play"}, OLD, {"forge", "town"}))
        # Nobody names a new one, and it is in the parts by itself.
        self.assertEqual(run(["apps/web/e2e/never-seen.spec.ts"]), ({"check", "play"}, OLD, {"never-seen"}))
        # One that needs a database has a job of its own, and what it costs to open too.
        self.assertEqual(run(["apps/web/e2e/solo.spec.ts"]), ({"check", "play-through"}, OLD, set()))
        self.assertEqual(run(["apps/web/e2e/speed.spec.ts"]), ({"check", "play", "play-speed"}, OLD, {"speed"}))

    def test_whatever_reaches_the_app_or_is_not_known_asks_for_everything(self):
        for f in (
            "games/bronze-forge/src/view/Game.tsx",
            "packages/world/src/index.ts",
            # The words that a player reads are the app: one that is too long falls out of its place.
            "games/physics-street/src/packs/rounds.json",
            "languages/en/physics-street.json",
            "apps/web/src/about/credits.ts",
            "apps/web/e2e/gate.ts",
            "apps/web/playwright.config.ts",
            "ci/parts.py",
            "ci/browser.sh",
            "apps/android/android/app/build.gradle",
            "supabase/migrations/20270101000000_a.sql",
            ".github/workflows/ci.yml",
            "ci/plan.py",
            "package-lock.json",
            "budgets.json",
            "something/new.md",
        ):
            self.assertEqual(run([f, "log/2027-01-01-0000-a.md"]), (ALL, None, set()), f)

    def test_what_a_failed_commit_brought_is_still_checked(self):
        # The one before only had words, but it stands on code that never passed.
        code = ["packages/ui/src/Help.tsx", "log/2027-01-01-0000-a.md"]
        self.assertEqual(run({OLD: ["log/2027-01-01-0000-a.md"], OLDER: code}, green=(OLDER,)), (ALL, None, set()))

    def test_the_closest_match_is_relied_on(self):
        got = {OLD: ["apps/web/e2e/town.spec.ts"], OLDER: ["log/2027-01-01-0000-a.md"]}
        self.assertEqual(run(got, green=(OLD, OLDER)), ({"check"}, OLDER, set()))

    def test_the_workflow_is_read_whole(self):
        self.assertEqual(ALL, {"check", "android-later", "play-through", "play", "play-speed", "android"})
        # What the parts leave out has a job that names it, or nobody would run it.
        for test, title in shared.OWN.items():
            named = [line for line in TEXT.splitlines() if "npm run e2e --" in line and f" {test}.spec" in line]
            self.assertEqual(len(named), 1, test)
            self.assertEqual(re.findall('--grep "(.*)"', named[0]), [title[1:]] if title else [], test)
        # Every job waits for the plan and asks it, and the release waits for all of them.
        release = TEXT.split("\n  release:\n", 1)[1]
        for job, body in JOBS.items():
            self.assertIn("needs: plan\n", body, job)
            self.assertIn(f"if: contains(fromJSON(needs.plan.outputs.run), '{job}')\n", body, job)
            self.assertRegex(release.split("if:", 1)[0], rf"[\[ ]{job}[,\]]", job)


class Try(unittest.TestCase):
    def test_what_was_asked_or_what_the_branch_changed(self):
        changed = ["apps/web/e2e/town.spec.ts", "apps/web/e2e/gate.ts", "log/2027-01-01-0000-a.md"]
        self.assertEqual(p.tried([], changed), ["town"])
        self.assertEqual(p.tried(["sea", "forge"], changed), ["forge", "sea"])
        self.assertEqual(p.tried([], changed[1:]), [])

    def test_a_try_never_takes_the_computers_of_a_version(self):
        folder = os.path.join(os.path.dirname(__file__), "..", ".github/workflows")
        text = open(f"{folder}/try.yml", encoding="utf-8").read()
        self.assertIn("      group: try-place-${{ matrix.place }}\n      queue: max\n", text)
        self.assertIn("max-parallel: 2 ", text)
        for first in range(7):
            plays = p.spread(8, first)
            self.assertEqual([one["part"] for one in plays], list(range(1, 9)))
            self.assertEqual({one["place"] for one in plays}, {1, 2, 3})
        self.assertEqual([f for f in os.listdir(folder) if f.startswith("try-")], [], "tries go through try.yml")


class Proof(unittest.TestCase):
    good = {
        "head_sha": HEAD,
        "conclusion": "success",
        "event": "push",
        "path": p.WORKFLOW,
        "head_repository": {"full_name": "a/b"},
    }

    def test_only_this_workflow_in_this_repository_that_succeeded(self):
        self.assertEqual(p.rounds({"workflow_runs": [self.good]}, "a/b"), [self.good])
        for other in (
            {"conclusion": "failure"},
            {"conclusion": None},
            {"event": "pull_request"},
            {"path": ".github/workflows/other.yml"},
            {"head_repository": {"full_name": "x/b"}},
            {"head_repository": None},
        ):
            self.assertEqual(p.rounds({"workflow_runs": [{**self.good, **other}]}, "a/b"), [], other)


class Nearly(unittest.TestCase):
    """A round in which nothing failed but parts of the browser tests."""

    def answered(self, **more):
        ends = {"plan": "success", "release": "skipped", "android-later (34)": "success", "android-later (36)": "success"}
        ends |= {job: "success" for job in ALL - {"play", "android-later"}} | {f"play ({i})": "success" for i in range(1, 6)}
        return [*{**ends, "play (2)": "failure", "play (4)": "cancelled", **more}.items()]

    def without(self, job):
        return [(name, how) for name, how in self.answered() if name != job]

    def test_what_is_left_is_the_parts_that_failed(self):
        self.assertEqual(p.unplayed(self.answered(), ALL), [2, 4])

    def test_anything_else_that_did_not_pass_asks_for_everything(self):
        for job in ("check", "android", "android-later (36)", "play-speed", "play-through", "plan"):
            for how in ("failure", "cancelled", None, *(["skipped"] if job in ("check", "plan", "android-later (36)") else [])):
                self.assertIsNone(p.unplayed(self.answered(**{job: how}), ALL), (job, how))
        for job in ("check", "android", "play-speed", "play-through", "plan", "play (3)"):
            self.assertIsNone(p.unplayed(self.without(job), ALL), f"nobody heard of {job}")
        self.assertIsNone(p.unplayed([one for one in self.answered() if "play (" not in one[0]], ALL))

    def test_a_short_round_counts_too(self):
        """It stood on an older one, and what its plan left out was skipped."""
        left_out = {job: "skipped" for job in ("android", "play-speed", "play-through")}
        short = [(n, left_out.get(n, h)) for n, h in self.answered() if not n.startswith("android-later")]
        self.assertEqual(p.unplayed([*short, ("android-later", "skipped")], ALL), [2, 4])

    def test_the_tests_of_a_part_are_read_from_its_log(self):
        log = "\ufeff2027-01-02T15:16:06.1Z Part 2 of 5: 2 tests.\n2027-01-02T15:16:06.2Z Asked 1 of 2: [desktop] › a.spec.ts › b › 1, 2\n"
        both = log + "2027-01-02T15:16:06.2Z Asked 2 of 2: [galaxy-a16] › ב.spec.ts › d\r\n2027-01-02T15:16:06.3Z Running 2 tests\n"
        self.assertEqual(p.asked_in(both), ["[desktop] › a.spec.ts › b › 1, 2", "[galaxy-a16] › ב.spec.ts › d"])
        # Cut off in the middle, or from before parts wrote it: nobody knows what is left.
        for other in (log, "", "2027-01-02T15:16:06.1Z Running 8 tests using 1 worker\n", both + both):
            self.assertEqual(p.asked_in(other), [], other)

    def go(self, files, jobs=None, tests=("[desktop] › sea.spec.ts › a", "[desktop] › mine.spec.ts › b")):
        run_ = {**Proof.good, "head_sha": OLD, "conclusion": "failure", "id": 7}
        pages = {1: [{"name": n, "conclusion": h, "id": n} for n, h in jobs or self.answered()]}
        logs = {"a/b/actions/jobs/play (2)/logs": tests[:1], "a/b/actions/jobs/play (4)/logs": tests[1:]}
        log = lambda path: "".join(f"2027-01-02T15:16:06.2Z Asked {i} of {len(logs[path])}: {t}\n" for i, t in enumerate(logs[path], 1))
        answer = lambda path, page=0, **_: {"jobs": pages.get(page, [])} if path.endswith("/runs/7/jobs") else {"workflow_runs": [run_]}
        with mock.patch.object(p, "ask", answer), mock.patch.object(p, "read", log):
            return p.nearly("a/b", (OLD, OLDER), {OLD: files, OLDER: files}.get, JOBS)

    def test_a_mended_test_plays_with_those_whose_part_failed(self):
        both = ["[desktop] › sea.spec.ts › a", "[desktop] › mine.spec.ts › b"]
        self.assertEqual(self.go(["apps/web/e2e/run.spec.ts", "log/a.md"]), ({"check", "play"}, OLD, {"run"}, both))
        # One that needs a database is mended too, and its own job runs again.
        self.assertEqual(self.go(["apps/web/e2e/solo.spec.ts"]), ({"check", "play", "play-through"}, OLD, set(), both))

    def test_once_the_app_changed_everything_is_checked(self):
        for file in ("packages/ui/src/Help.tsx", "apps/web/e2e/gate.ts", "ci/plan.py", "ci/browser.sh"):
            self.assertIsNone(self.go(["apps/web/e2e/run.spec.ts", file]), file)
        self.assertIsNone(self.go(["apps/web/e2e/run.spec.ts"], tests=()), "no part says what it played")
        self.assertIsNone(self.go(["apps/web/e2e/run.spec.ts"], tests=("[desktop] › sea.spec.ts › a",)), "one of them doesn't")
        self.assertIsNone(self.go(["apps/web/e2e/run.spec.ts"], jobs=self.answered(check="failure")))


class Confirm(unittest.TestCase):
    def needs(self, **more):
        return {"plan": {"result": "success"}, **{j: {"result": "success"} for j in ALL}, **more}

    def test_all_passed_here(self):
        self.assertEqual(p.confirm(ALL, "", self.needs()), [])

    def test_all_passed_before(self):
        self.assertEqual(p.confirm(set(), HEAD, self.needs(**{j: {"result": "skipped"} for j in ALL})), [])

    def test_anything_else_stays_here(self):
        skipped = {"check": {"result": "skipped"}}
        self.assertTrue(p.confirm(ALL, "", self.needs(**{"play": {"result": "failure"}})))
        self.assertTrue(p.confirm(ALL, "", self.needs(**{"play": {"result": "cancelled"}})))
        self.assertTrue(p.confirm(set(), "", self.needs(**skipped)), "skipped with no proof")
        self.assertTrue(p.confirm({"check"}, HEAD, self.needs(**skipped)), "the plan asked for it")
        self.assertTrue(p.confirm(set(), HEAD, self.needs(plan={"result": "failure"})))
        self.assertTrue(p.confirm(set(), HEAD, {"plan": {"result": "success"}}))


if __name__ == "__main__":
    unittest.main()
