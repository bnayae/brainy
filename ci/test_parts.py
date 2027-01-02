"""Every browser test is in exactly one part, and the parts take about as long as each other. No network."""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(__file__))
import parts as p

TIMES = p.known()


def test(file, title, size="desktop", results=("passed",)):
    return {"size": size, "file": f"{file}.spec.ts", "titles": ["a", title], "results": list(results), "took": 1}


class Share(unittest.TestCase):
    def test_every_test_of_playwright_is_played_once(self):
        all_ = p.listed()
        self.assertEqual(len({p.name(t) for t in all_}), len(all_), "two tests have one name")
        ours = p.ours(all_)
        for only in ((), ("forge", "town")):
            want = [t for t in ours if not only or p.spec(t["file"]) in only]
            got = [p.name(t) for part in p.share(p.ours(all_, only), TIMES, p.many(TIMES, only)) for t in part]
            self.assertEqual(sorted(got), sorted(map(p.name, want)))
        # Whatever isn't in the parts is there because it has a job of its own.
        left = {p.spec(t["file"]) for t in all_} - {p.spec(t["file"]) for t in ours}
        self.assertEqual(left, {spec for spec, title in p.OWN.items() if not title})
        self.assertEqual({t["size"] for t in all_ if p.spec(t["file"]) == "speed"}, {"galaxy-a16"})

    def test_no_part_is_left_at_the_end(self):
        parts = p.share(p.ours(p.listed()), TIMES, p.many(TIMES))
        long = [sum(p.seconds(t, TIMES) for t in part) for part in parts]
        self.assertLess(max(long) - sum(long) / len(long), max(60, *TIMES.values()), long)

    def test_a_new_test_is_in_a_part_and_the_same_list_gives_the_same_parts(self):
        tests = [test("new", str(i)) for i in range(9)]
        parts = p.share(tests, {}, 4)
        self.assertEqual(sorted(map(len, parts)), [2, 2, 2, 3])
        self.assertEqual(parts, p.share(tests[::-1], {}, 4))

    def test_a_try_may_ask_for_a_few(self):
        tests = [test("a", "one"), test("a", "two", "galaxy-a16"), test("b", "two")]
        self.assertEqual(p.ours(tests, ["a"], "two"), [tests[1]])
        self.assertEqual(p.ours(tests, (), r"^\[desktop\].*two"), [tests[2]])

    def test_single_tests_play_beside_whole_files(self):
        tests = [test("a", "one"), test("b", "two"), test("b", "three"), test("solo", "x")]
        two = p.name(tests[1])
        self.assertEqual(p.ours(tests, ["a"], also=[two]), tests[:2])
        self.assertEqual(p.ours(tests, also=[two]), [tests[1]])
        self.assertEqual(p.many({p.name(t): p.PART for t in tests}, ["a"], also=[two]), 2)

    def test_a_test_that_says_nothing_fails_its_part(self):
        asked = [test("a", "1"), test("a", "2")]
        self.assertEqual(p.silent(asked, asked), [])
        self.assertEqual(len(p.silent(asked, asked[:1])), 1)
        for wrong in ((), ("failed",), ("timedOut",), ("interrupted",)):
            self.assertEqual(len(p.silent(asked, [asked[0], test("a", "2", results=wrong)])), 1, wrong)
        self.assertEqual(p.silent(asked, [asked[0], test("a", "2", results=("skipped",))]), [])

    def test_the_builds(self):
        self.assertEqual(p.build_of(test("menu", "1")), "voice")
        self.assertEqual(p.build_of(test("town", "1")), "players")


if __name__ == "__main__":
    unittest.main()
