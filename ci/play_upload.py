#!/usr/bin/env python3
"""Uploads a signed bundle to Google Play Internal testing. Standard library only.

Usage: PLAY_TOKEN=... play_upload.py app-release.aab
       PLAY_TOKEN=... play_upload.py --check [app-release.aab]   asks Play what it would say, and publishes nothing
The track is fixed to "internal" on purpose; there is no option for another one.
"""
import hashlib, json, os, sys, time, urllib.error, urllib.request

PACKAGE = "com.eshet.byebored"
TRACK = "internal"
BASE = os.environ.get("PLAY_API_BASE", "https://androidpublisher.googleapis.com")


class PlayError(Exception):
    pass


def call(method, path, body=None, raw=None):
    data, ctype = None, None
    if raw is not None:
        data, ctype = raw, "application/octet-stream"
    elif body is not None:
        data, ctype = json.dumps(body).encode(), "application/json"
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + os.environ["PLAY_TOKEN"])
    if ctype:
        req.add_header("Content-Type", ctype)
    elif method == "POST":
        req.add_header("Content-Length", "0")
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        text = e.read().decode(errors="replace")
        try:
            text = json.loads(text)["error"]["message"]
        except (ValueError, KeyError, TypeError):
            pass
        raise PlayError(f"{e.code}: {text}") from None


def put_release(edit, code, status, notes):
    release = {"versionCodes": [str(code)], "status": status}
    if notes:
        release["releaseNotes"] = [{"language": "he-IL", "text": notes}]
    call("PUT", f"/androidpublisher/v3/applications/{PACKAGE}/edits/{edit}/tracks/{TRACK}",
         {"track": TRACK, "releases": [release]})


def send(edit, aab):
    """Puts the bundle in an open edit. Returns its version code."""
    raw = open(aab, "rb").read()
    up = call("POST", f"/upload/androidpublisher/v3/applications/{PACKAGE}/edits/{edit}/bundles?uploadType=media", raw=raw)
    if up.get("sha256") != hashlib.sha256(raw).hexdigest():
        raise PlayError("Play received a different file than the one built")
    return up["versionCode"]


def publish(aab, notes=""):
    """Returns (version code, "completed" or "draft")."""
    app = f"/androidpublisher/v3/applications/{PACKAGE}"
    edit = call("POST", app + "/edits", {})["id"]
    code = send(edit, aab)
    status = "completed"
    try:
        put_release(edit, code, status, notes)
        call("POST", f"{app}/edits/{edit}:commit")
    except PlayError as e:
        # Google can refuse a full release while the app itself is still marked "draft" in Play Console.
        if "draft app" not in str(e).lower():
            raise
        status = "draft"
        put_release(edit, code, status, notes)
        call("POST", f"{app}/edits/{edit}:commit")
    return code, status


def completed(edit):
    """The version codes that are live, as Play tells them in an open edit."""
    track = call("GET", f"/androidpublisher/v3/applications/{PACKAGE}/edits/{edit}/tracks/{TRACK}")
    return [str(c) for r in track.get("releases", []) if r.get("status") == "completed" for c in r.get("versionCodes", [])]


def live_now(code, tries=10, pause=6):
    """Asks Play anew after the upload whether this version is live. So nobody builds once more only to ask."""
    for again in range(tries):
        if again:
            time.sleep(pause)
        edit = call("POST", f"/androidpublisher/v3/applications/{PACKAGE}/edits", {})["id"]
        try:
            if str(code) in completed(edit):
                return True
        finally:
            call("DELETE", f"/androidpublisher/v3/applications/{PACKAGE}/edits/{edit}")
    return False


def check(aab=None):
    """Opens an edit, reads the track, asks Play to validate a release, and throws the edit away. With a bundle it is the
    release of that bundle, so a form that Play waits for is known before the upload. Without one it is what is already live.
    An edit that is never committed changes nothing. Returns (live version codes, None or why Play would refuse)."""
    app = f"/androidpublisher/v3/applications/{PACKAGE}"
    edit = call("POST", app + "/edits", {})["id"]
    try:
        live = completed(edit)
        refused = None
        if aab or live:
            try:
                put_release(edit, send(edit, aab) if aab else live[0], "completed", "")
                call("POST", f"{app}/edits/{edit}:validate")
            except PlayError as e:
                refused = str(e)
        return live, refused
    finally:
        call("DELETE", f"{app}/edits/{edit}")


def release_notes(text):
    """All of docs/store/whats-new.txt. Play takes up to 500 characters, and a test holds the file to that."""
    return (text or "").strip()[:500]


def main():
    if sys.argv[1:2] == ["--check"]:
        aab = sys.argv[2] if len(sys.argv) > 2 else None
        try:
            live, refused = check(aab)
        except PlayError as e:
            print(f"::error title=No access to Play::{e}")
            return 1
        print(f"Play access works. Live on {TRACK}: {', '.join(live) or 'nothing'}. Nothing was published.")
        if refused:
            print(f"::warning title=Play would refuse a full release::{refused}")
        else:
            print("Play accepts a full release from here." if live or aab else "Nothing is live yet, so a full release couldn't be tried.")
        return 0
    try:
        code, status = publish(sys.argv[1], release_notes(os.environ.get("NOTES")))
    except PlayError as e:
        print(f"::error title=Not uploaded to Play::{e}")
        return 1
    if status == "completed":
        msg = f"Version {code} is out on Internal testing."
        try:
            seen = live_now(code)
        except PlayError as e:  # it went up, and only the question failed
            print(f"Play didn't answer: {e}")
            seen = False
        if seen:
            msg += f" Play was asked again and answered: live on {TRACK}: {code}."
        else:
            print(f"::warning title=Not seen live yet::Version {code} was sent, and Play doesn't show it yet. Ask again with a rehearsal.")
    else:
        msg = (f"Version {code} is in Play as a draft. Google doesn't allow a full release yet, "
               "so one press on Internal testing in Play Console is left.")
        print(f"::warning title=One press left in Play Console::{msg}")
    print(msg)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
            f.write(msg + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
