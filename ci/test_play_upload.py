"""Runs the uploader against a stand-in for Google Play. No network, no real app."""
import hashlib, http.server, json, os, sys, tempfile, threading, unittest

sys.path.insert(0, os.path.dirname(__file__))
import play_upload as p

AAB = b"signed bundle bytes"


class FakePlay(http.server.BaseHTTPRequestHandler):
    draft_app = False
    fail_upload = None
    bad_hash = False
    calls = []
    release = None

    def log_message(self, *a):
        pass

    def answer(self, code, body):
        b = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def handle_any(self):
        c = type(self)
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        c.calls.append((self.command, self.path))
        if self.headers.get("Authorization") != "Bearer tok":
            return self.answer(401, {"error": {"message": "no token"}})
        if "/bundles" in self.path:
            if c.fail_upload:
                return self.answer(403, {"error": {"message": c.fail_upload}})
            h = "0" * 64 if c.bad_hash else hashlib.sha256(body).hexdigest()
            return self.answer(200, {"versionCode": 111, "sha256": h})
        if self.command == "DELETE":
            return self.answer(200, {})
        if self.command == "GET":
            return self.answer(200, {"track": "internal", "releases": [{"status": "completed", "versionCodes": ["4"]}]})
        if "/tracks/" in self.path:
            c.release = json.loads(body)
            return self.answer(200, c.release)
        if self.path.endswith((":commit", ":validate")):
            if c.draft_app and c.release["releases"][0]["status"] != "draft":
                return self.answer(400, {"error": {"message": "Only releases with status draft may be created on draft app."}})
            return self.answer(200, {"id": "e1"})
        return self.answer(200, {"id": "e1"})

    do_POST = do_PUT = do_GET = do_DELETE = handle_any


class Upload(unittest.TestCase):
    def setUp(self):
        for k, v in dict(draft_app=False, fail_upload=None, bad_hash=False, calls=[], release=None).items():
            setattr(FakePlay, k, v)
        self.srv = http.server.HTTPServer(("127.0.0.1", 0), FakePlay)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        p.BASE = f"http://127.0.0.1:{self.srv.server_port}"
        os.environ["PLAY_TOKEN"] = "tok"
        os.environ["no_proxy"] = "127.0.0.1"
        f = tempfile.NamedTemporaryFile(delete=False)
        f.write(AAB)
        f.close()
        self.aab = f.name

    def tearDown(self):
        self.srv.shutdown()
        self.srv.server_close()
        os.unlink(self.aab)

    def commits(self):
        return [c for c in FakePlay.calls if c[1].endswith(":commit")]

    def test_full_release_goes_to_internal_only(self):
        self.assertEqual(p.publish(self.aab, "תיקון"), (111, "completed"))
        self.assertTrue(all("/tracks/internal" in u for _, u in FakePlay.calls if "/tracks/" in u))
        r = FakePlay.release["releases"][0]
        self.assertEqual((r["versionCodes"], r["status"], r["releaseNotes"][0]["text"]), (["111"], "completed", "תיקון"))
        self.assertEqual(len(self.commits()), 1)

    def test_draft_app_falls_back_to_a_draft_release(self):
        FakePlay.draft_app = True
        self.assertEqual(p.publish(self.aab), (111, "draft"))

    def test_other_refusals_stop_and_commit_nothing(self):
        FakePlay.fail_upload = "The caller does not have permission"
        with self.assertRaisesRegex(p.PlayError, "permission"):
            p.publish(self.aab)
        self.assertEqual(self.commits(), [])

    def test_damaged_upload_is_not_released(self):
        FakePlay.bad_hash = True
        with self.assertRaises(p.PlayError):
            p.publish(self.aab)
        self.assertEqual(self.commits(), [])

    def test_check_publishes_nothing_and_cleans_up(self):
        self.assertEqual(p.check(), (["4"], None))
        self.assertEqual(self.commits(), [])
        self.assertEqual(FakePlay.calls[-1][0], "DELETE")

    def test_check_of_a_bundle_asks_about_that_bundle_and_publishes_nothing(self):
        self.assertEqual(p.check(self.aab), (["4"], None))
        self.assertEqual(FakePlay.release["releases"][0]["versionCodes"], ["111"])
        self.assertEqual(self.commits(), [])
        self.assertEqual(FakePlay.calls[-1][0], "DELETE")

    def test_check_of_a_bundle_says_why_play_refuses_it(self):
        FakePlay.fail_upload = "a form is missing"
        self.assertIn("a form is missing", p.check(self.aab)[1])
        self.assertEqual(self.commits(), [])
        self.assertEqual(FakePlay.calls[-1][0], "DELETE")

    def test_check_reports_a_draft_app_and_cleans_up(self):
        FakePlay.draft_app = True
        live, refused = p.check()
        self.assertIn("draft app", refused)
        self.assertEqual(self.commits(), [])
        self.assertEqual(FakePlay.calls[-1][0], "DELETE")

    def test_after_the_upload_play_is_asked_whether_it_is_live(self):
        self.assertTrue(p.live_now(4, tries=1))
        self.assertFalse(p.live_now(5, tries=2, pause=0))
        self.assertEqual(self.commits(), [])
        self.assertEqual([c[0] for c in FakePlay.calls].count("DELETE"), 3)

    def test_notes_keep_every_line(self):
        self.assertEqual(p.release_notes("New place\nNew menu\n"), "New place\nNew menu")
        self.assertEqual(p.release_notes(None), "")

    def test_the_text_for_testers_fits_in_play(self):
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs", "store", "whats-new.txt")
        text = open(path, encoding="utf8").read().strip()
        self.assertTrue(text)
        self.assertLessEqual(len(text), 500)


if __name__ == "__main__":
    unittest.main()
