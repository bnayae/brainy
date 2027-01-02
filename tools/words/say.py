"""The voice of the street of words: every word of a language and how somebody asks for it, in one small recording.

    python3 tools/words/say.py <folder with model.onnx, tokenizer.json, af_heart.bin and am_michael.bin> [en-now]

The voice is Kokoro-82M (Apache 2.0, onnx-community/Kokoro-82M-v1.0-ONNX). How each line sounds is written here by hand,
so nothing guesses it. With the name of a part only
that one is said anew. It needs onnxruntime, numpy, soundfile and ffmpeg. Writes one `voice-*.mp3`
for each part into the assets, and `voice.json` beside the code of the street: where each clip begins and ends, in seconds.
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import onnxruntime
import soundfile

RATE = 24000
ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "packages/world/assets/words"
TABLE = ROOT / "packages/world/src/town/words/voice.json"
# The word alone is said slower than the sentence.
WORD, ASK = 0.8, 0.9
LINES = {
    "hello": (ASK, "həlˈO!"),
    "apple": (WORD, "ˈæpᵊl."),
    "apple-ask": (ASK, "ɐn ˈæpᵊl, plˈiz!"),
    "milk": (WORD, "mˈɪlk."),
    "milk-ask": (ASK, "sˌʌm mˈɪlk, plˈiz!"),
    "book": (WORD, "bˈʊk."),
    "book-ask": (ASK, "ɐ bˈʊk, plˈiz!"),
    "hat": (WORD, "hˈæt."),
    "hat-ask": (ASK, "wˌɛɹ ɪz mI hˈæt?"),
    "door": (WORD, "dˈɔɹ."),
    "door-ask": (ASK, "wˌɛɹ ɪz ðə dˈɔɹ?"),
    "tree": (WORD, "tɹˈi."),
    "tree-ask": (ASK, "lˈʊk! ɐ tɹˈi!"),
    "pin": (WORD, "pˈɪn."),
    "pin-ask": (ASK, "ɐ pˈɪn, plˈiz!"),
    "pine": (WORD, "pˈIn."),
    "pine-ask": (ASK, "kæn ju sˈi ɐ pˈIn?"),
    # On the letter stones one hears only how the word changes.
    "bat": (WORD, "bˈæt."),
    "map": (WORD, "mˈæp."),
    "pan": (WORD, "pˈæn."),
    "cap": (WORD, "kˈæp."),
    "cup": (WORD, "kˈʌp."),
    "cape": (WORD, "kˈAp."),
    "can": (WORD, "kˈæn."),
    "cane": (WORD, "kˈAn."),
}
# What is told at the library is a recording of its own, because it comes only with the library.
STORIES = {
    "hat-start": "wˌɛɹ ɪz mI hˈæt?",
    "hat-tree": "nˈO hˈæt ɪn ðə tɹˈi. I sˈi ɐ mˈæp!",
    "hat-door": "mI hˈæt ɪz nˌɑt hˈɪɹ. I sˈi ɐ bˈʊk!",
    "hat-map": "ðə mˈæp sˈɛz: ɡˌO tə ðə pˈIn!",
    "hat-book": "ðə bˈʊk sˈɛz: lˈʊk ɪn ðə pˈIn!",
    "hat-apple": "jˈʌm, ɐn ˈæpᵊl! bˌʌt wˈɛɹ ɪz mI hˈæt?",
    "hat-pan": "ɐ pˈæn ɪz nˌɑt ɐ hˈæt! lˈʊk əɡˈɛn.",
    "hat-cup": "nˈO hˈæt ɪn ðə kˈʌp. lˈʊk ɪn ðə pˈIn!",
    "hat-pine": "hˈɪɹ ɪz mI hˈæt! ɪt wʌz ɪn ðə pˈIn.",
    "hat-asked": "wˌɛɹ wʌz mI hˈæt?",
    "cup-start": "I wˈɑnt tu dɹˈɪŋk. wˌɛɹ ɪz mI kˈʌp?",
    "cup-door": "I ˈOpᵊn ðə dˈɔɹ. I sˈi ɐ kˈæn!",
    "cup-tree": "nˈO kˈʌp ɪn ðə tɹˈi. I sˈi ɐ bˈæt!",
    "cup-can": "nˈO mˈɪlk ɪn ðə kˈæn. lˈʊk bI ðə bˈʊk!",
    "cup-bat": "ɐ bˈæt ɪz nˌɑt ɐ kˈʌp! lˈʊk bI ðə bˈʊk.",
    "cup-hat": "I pˌʊt ˌɑn mI hˈæt. nˈW, ɡˌO tə ðə bˈʊk!",
    "cup-book": "hˈɪɹ ɪz mI bˈʊk, ænd hˈɪɹ ɪz mI kˈʌp!",
    "cup-map": "I dˈu nˌɑt dɹˈɪŋk ɐ mˈæp! wˌɛɹ ɪz mI kˈʌp?",
    "cup-cup": "nˈW I dɹˈɪŋk mˈɪlk fɹʌm mI kˈʌp. jˈʌm!",
    "cup-asked": "wˌʌt wʌz ɪn mI kˈʌp?",
}
# `alone`, `speed` and `cut`: some words by themselves come out clean only in another way.
# The shelves of the stall: how each word sounds is beside its meaning, in en.json, and how one asks for it is as in pack.ts.
EN = json.loads((TABLE.parent / "en.json").read_text())
ASKS = {
    "a": "{a} {w}, plˈiz!",
    "some": "sˌʌm {w}, plˈiz!",
    "can": "kæn I hˌæv {a} {w}?",
    "see": "kæn ju sˈi {a} {w}?",
    "look": "lˈʊk! {a} {w}!",
    "where": "wˌɛɹ ɪz ðə {w}?",
}


def shelf(words: list[dict]) -> dict:
    out = {}
    for w in words:
        a = "ɐn" if w.get("word", w["id"])[0] in "aeiou" else "ɐ"
        out[w["id"]] = (w.get("speed", ASK), f"{w.get('alone', w['sounds'])}.", w.get("cut", 0))
        out[f"{w['id']}-ask"] = (ASK, ASKS[w["asks"]].format(a=a, w=w["sounds"]))
    return out


# The things of the letter stones are asked for at the stall too.
STONES = {
    "bat-ask": (ASK, "ɐ bˈæt, plˈiz!"),
    "map-ask": (ASK, "wˌɛɹ ɪz ðə mˈæp?"),
    "pan-ask": (ASK, "kæn I hˌæv ɐ pˈæn?"),
    "cap-ask": (ASK, "ɐ kˈæp, plˈiz!"),
    "cup-ask": (ASK, "kæn I hˌæv ɐ kˈʌp?"),
    "cape-ask": (ASK, "lˈʊk! ɐ kˈAp!"),
    "can-ask": (ASK, "kæn ju sˈi ɐ kˈæn?"),
    "cane-ask": (ASK, "wˌɛɹ ɪz ðə kˈAn?"),
}
# What the friends do now, and what returns on the days of the week (tenses.ts).
WHO = {"she": "ʃi", "he": "hi", "they": "ðA"}
# As one sees it happen, once again and again, and for some of them together.
VERBS = {
    "run": ("ɹˈʌnɪŋ", "ɹˈʌnz", "ɹˈʌn"),
    "wave": ("wˈAvɪŋ", "wˈAvz", "wˈAv"),
    "drink": ("dɹˈɪŋkɪŋ", "dɹˈɪŋks mˈɪlk", "dɹˈɪŋk mˈɪlk"),
    "eat": ("ˈitɪŋ", "ˈits ɐn ˈæpᵊl", "ˈit ɐn ˈæpᵊl"),
    "jump": ("ʤˈʌmpɪŋ", "ʤˈʌmps", "ʤˈʌmp"),
    "read": ("ɹˈidɪŋ", "ɹˈidz", "ɹˈid"),
}
WAYS = {
    "every": "{who} {verb} ˈɛvɹi dˈA.",
    "mon": "{who} {verb} ˌɑn mˈʌndˌAz.",
    "sat": "{who} {verb} ˌɑn sˈæTəɹdˌAz.",
    "two": "{who} {verb} ˌɑn sˈʌndˌAz ænd wˈɛnzdˌAz.",
    "never": "{who} nˈɛvəɹ {verb}.",
    "some": "{who} sˈʌmtˌImz {verb}.",
}
DAYS = "run-every drink-mon read-sat eat-every run-two read-every drink-never eat-some run-never read-some drink-every"


def now() -> dict:
    out = {}
    for act, (ing, again, many) in VERBS.items():
        for who in ("she", "he"):
            out[f"{who}-is-{act}"] = (ASK, f"{WHO[who]} ˈɪz {ing}.")
            out[f"{who}-not-{act}"] = (ASK, f"{WHO[who]} ɪz nˈɑt {ing}.")
        out[f"they-is-{act}"] = (ASK, f"ðA ˈɑɹ {ing}.")
        out[f"me-{act}"] = (ASK, f"I ˈæm {ing}.")
        # He says it himself.
        out[f"me-he-{act}"] = (ASK, f"I ˈæm {ing}.", 0, "am_michael")
    return out


def days() -> dict:
    # What returns is compared with what happens now, so that is here too.
    out = {k: v for k, v in now().items() if k.split("-")[1] == "is" and k.split("-")[2] in DAYS}
    for day in DAYS.split():
        act, way = day.split("-")
        for who in ("she", "he"):
            out[f"{who}-{way}-{act}"] = (ASK, WAYS[way].format(who=WHO[who], verb=VERBS[act][1]))
        # Where "never" or "sometimes" is new, nothing else is.
        if way not in ("never", "some"):
            out[f"they-{way}-{act}"] = (ASK, WAYS[way].format(who="ðA", verb=VERBS[act][2]))
    return out


# What was going on when the bell rang (midst.ts), and what is done already (done.ts).
AMID = {
    "spill": ("he", "spˈɪlɪŋ", "spˈɪld", " ðə mˈɪlk"),
    "plant": ("they", "plˈæntɪŋ", "plˈæntᵻd", " ɐ flˈWəɹ"),
    "eat": ("she", "ˈitɪŋ", "ˈAt", " ðə kˈAk"),
    "open": ("they", "ˈOpənɪŋ", "ˈOpənd", " ðə bˈɑks"),
    "write": ("she", "ɹˈITɪŋ", "ɹˈOt", " ɐ lˈɛTəɹ"),
    "paint": ("he", "pˈAntɪŋ", "pˈAntᵻd", " ðə wˈɔl"),
    "rain": ("it", "ɹˈAnɪŋ", "ɹˈAnd", ""),
}
NAMES = {"she": "ʃi", "he": "hi", "they": "ðA", "it": "ɪt"}
RANG = "wɛn ðə bˈɛl ɹˈæŋ."
FEATS = {
    "plant": ("she", "plˈæntᵻd", "ɐ flˈWəɹ"),
    "open": ("he", "ˈOpənd", "ðə bˈɑks"),
    "eat": ("they", "ˈiTᵊn", "ðə kˈAk"),
    "write": ("he", "ɹˈɪTᵊn", "ɐ lˈɛTəɹ"),
    "paint": ("they", "pˈAntᵻd", "ðə wˈɔl"),
    "spill": ("she", "spˈɪld", "ðə mˈɪlk"),
}
LONG = {
    "ten": "fɔɹ tˈɛn mˈɪnəts",
    "two": "fɔɹ tˈu dˈAz",
    "monday": "sˈɪns mˈʌndˌA",
    "morning": "sˈɪns ðɪs mˈɔɹnɪŋ",
}


def chime(seconds: float = 1.5) -> np.ndarray:
    """A small bell of our own: some clear tones that fade, the high ones first."""
    t = np.arange(int(seconds * RATE)) / RATE
    tones = ((1, 1, 2.6), (2.0, 0.55, 3.6), (2.41, 0.5, 4.4), (3.01, 0.35, 6), (4.17, 0.25, 9), (5.43, 0.15, 13))
    a = sum(much * np.sin(2 * np.pi * 784 * k * t) * np.exp(-fades * t) for k, much, fades in tones)
    a *= np.minimum(1, t / 0.004) * np.minimum(1, (seconds - t) / 0.08)
    return (a / abs(a).max() * 0.5).astype(np.float32)


def bell() -> dict:
    out = {"chime": None}
    for who in ("she", "he", "they"):
        out[f"stops-{who}"] = (ASK, f"{NAMES[who]} fˈɪnɪʃt {RANG}")
    for act, (who, doing, did, what) in AMID.items():
        was = "wɜɹ" if who == "they" else "wʌz"
        out[f"midst-{act}"] = (ASK, f"{NAMES[who]} {was} {doing}{what} {RANG}")
        out[f"starts-{act}"] = (ASK, f"{NAMES[who]} {did}{what} {RANG}")
    return out


def done() -> dict:
    out = {}
    for feat, (who, form, what) in FEATS.items():
        have = "hæv" if who == "they" else "hæz"
        out[f"has-{feat}"] = (ASK, f"{NAMES[who]} {have} {form} {what}.")
        out[f"not-{feat}"] = (ASK, f"{NAMES[who]} {have} nˈɑt {form} {what} jˈɛt.")
    out["once-open"] = (ASK, "hi ˈOpənd ðə bˈɑks jˈɛstəɹdˌA.")
    for of, time in LONG.items():
        out[f"long-{of}"] = (ASK, f"ʃi hæz wˈATᵻd {time}.")
    return out


# The same deed in three times (thrice.ts): who, and what one sees of it.
WHOSE = {"she": ("ʃi", "ɪz"), "he": ("hi", "ɪz"), "they": ("ðA", "ɑɹ")}
SEEN = {
    "spill": ("spˈɪld", "spˈɪlɪŋ", "spˈɪl", "ðə mˈɪlk"),
    "plant": ("plˈæntᵻd", "plˈæntɪŋ", "plˈænt", "ɐ flˈWəɹ"),
    "eat": ("ˈAt", "ˈitɪŋ", "ˈit", "ðə kˈAk"),
    "open": ("ˈOpənd", "ˈOpənɪŋ", "ˈOpən", "ðə bˈɑks"),
    "write": ("ɹˈOt", "ɹˈITɪŋ", "ɹˈIt", "ɐ lˈɛTəɹ"),
    "paint": ("pˈAntᵻd", "pˈAntɪŋ", "pˈAnt", "ðə wˈɔl"),
}


def thrice(deeds: str) -> dict:
    out = {}
    for deed in deeds.split():
        if deed == "rain":
            out["did-rain-it"] = (ASK, "ɪt ɹˈAnd jˈɛstəɹdˌA.")
            out["is-rain-it"] = (ASK, "ɪt ɪz ɹˈAnɪŋ nˈW.")
            out["going-rain-it"] = (ASK, "ɪt ɪz ɡˌOɪŋ tə ɹˈAn.")
            continue
        did, doing, do, what = SEEN[deed]
        for who, (name, be) in WHOSE.items():
            out[f"did-{deed}-{who}"] = (ASK, f"{name} {did} {what} jˈɛstəɹdˌA.")
            out[f"is-{deed}-{who}"] = (ASK, f"{name} {be} {doing} {what} nˈW.")
            out[f"going-{deed}-{who}"] = (ASK, f"{name} {be} ɡˌOɪŋ tə {do} {what}.")
    return out


# What the street's newspaper says besides what is said at the stations already (news.ts).
AGAIN = {
    "spill": "spˈɪlz",
    "plant": "plˈænts",
    "eat": "ˈits",
    "open": "ˈOpənz",
    "write": "ɹˈIts",
    "paint": "pˈAnts",
}


def news(deeds: str) -> dict:
    out = {}
    for deed in deeds.split():
        if deed == "rain":
            out["every-rain-it"] = (ASK, "ɪt ɹˈAnz ˈɛvɹi dˈA.")
            continue
        _, _, do, what = SEEN[deed]
        for who, (name, _) in WHOSE.items():
            out[f"every-{deed}-{who}"] = (ASK, f"{name} {do if who == 'they' else AGAIN[deed]} {what} ˈɛvɹi dˈA.")
            if who != FEATS[deed][0]:
                out[f"has-{deed}-{who}"] = (ASK, f"{name} {'hæv' if who == 'they' else 'hæz'} {FEATS[deed][1]} {what}.")
            if who != AMID[deed][0]:
                was = "wɜɹ" if who == "they" else "wʌz"
                out[f"midst-{deed}-{who}"] = (ASK, f"{name} {was} {AMID[deed][1]} {what} {RANG}")
    return out


# Single words need every high sound. Whole sentences are clear with less.
FILES = {
    "en": ("32k", LINES),
    "en-first": ("32k", {**STONES, **shelf(EN["first"])}),
    "en-food": ("32k", shelf(EN["food"])),
    "en-animals": ("32k", shelf(EN["animals"])),
    **{f"en-{k}": ("32k", shelf(EN[k])) for k in ("home", "clothes", "school", "city", "nature", "tools", "adventure")},
    "en-now": ("24k", now()),
    "en-days": ("24k", days()),
    "en-thrice": ("24k", thrice("spill plant eat rain")),
    "en-thrice-more": ("24k", thrice("open write paint")),
    "en-bell": ("24k", bell()),
    "en-done": ("24k", done()),
    "en-news": ("24k", news("spill plant eat rain")),
    "en-news-more": ("24k", news("open write paint")),
    "en-stories": ("24k", {k: (ASK, v) for k, v in STORIES.items()}),
}


def main(folder: Path, only: list[str]) -> None:
    signs = json.loads((folder / "tokenizer.json").read_text())["model"]["vocab"]
    model = onnxruntime.InferenceSession(str(folder / "model.onnx"))

    def say(speed: float, sounds: str, cut: float = 0, who: str = "af_heart") -> np.ndarray:
        voice = np.fromfile(folder / f"{who}.bin", dtype=np.float32).reshape(-1, 1, 256)
        ids = [signs[c] for c in sounds]
        given = {
            "input_ids": np.array([[0, *ids, 0]], dtype=np.int64),
            "style": voice[len(ids)],
            "speed": np.array([speed], dtype=np.float32),
        }
        a = model.run(None, given)[0][0]
        loud = np.flatnonzero(np.sqrt(np.convolve(a**2, np.ones(240) / 240, "same")) > 0.004)
        # `cut`: a breath that the voice puts before some words, in seconds.
        a = a[max(0, loud[0] - 480) + int(cut * RATE) : loud[-1] + 1900].copy()
        a[:240] *= np.linspace(0, 1, 240)
        a[-900:] *= np.linspace(1, 0, 900)
        # Every clip is as loud as the others.
        return np.clip(a * 0.1 / np.sqrt((a[abs(a) > 0.01] ** 2).mean()), -0.97, 0.97)

    pause = np.zeros(int(0.16 * RATE), dtype=np.float32)
    tables = {}
    was = json.loads(TABLE.read_text())
    for file, (rate, lines) in FILES.items():
        if only and file not in only:
            tables[file] = ",\n".join(f'    "{k}": [{a}, {b}]' for k, (a, b) in was[file].items())
            continue
        table, all_, at = {}, [pause], len(pause)
        for name, line in lines.items():
            clip = say(*line) if line else chime()
            # A little room on both sides, because mp3 isn't exact about where it begins.
            table[name] = [round(at / RATE - 0.04, 3), round((at + len(clip)) / RATE + 0.08, 3)]
            all_ += [clip, pause]
            at += len(clip) + len(pause)
        asset = ASSETS / f"voice-{file}.mp3"
        with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
            soundfile.write(wav.name, np.concatenate(all_), RATE)
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", wav.name, "-ac", "1", "-b:a", rate,
                 "-map_metadata", "-1", str(asset)],
                check=True,
            )
        tables[file] = ",\n".join(f'    "{k}": [{a}, {b}]' for k, (a, b) in table.items())
        print(f"{asset.name}: {asset.stat().st_size} bytes, {at / RATE:.1f} s")
    TABLE.write_text("{\n" + ",\n".join(f'  "{f}": {{\n{t}\n  }}' for f, t in tables.items()) + "\n}\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2:])
