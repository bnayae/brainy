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
    # What the press prints.
    "run-every": (ASK, "ʃi ɹˈʌnz."),
    "run-now": (ASK, "ʃi ˈɪz ɹˈʌnɪŋ."),
    "run-before": (ASK, "ʃi ɹˈæn."),
    "wave-every": (ASK, "ʃi wˈAvz."),
    "wave-now": (ASK, "ʃi ˈɪz wˈAvɪŋ."),
    "wave-before": (ASK, "ʃi wˈAvd."),
    "eat-every": (ASK, "ʃi ˈits."),
    "eat-now": (ASK, "ʃi ˈɪz ˈitɪŋ."),
    "eat-before": (ASK, "ʃi ˈAt."),
    "drink-every": (ASK, "ʃi dɹˈɪŋks."),
    "drink-now": (ASK, "ʃi ˈɪz dɹˈɪŋkɪŋ."),
    "drink-before": (ASK, "ʃi dɹˈæŋk."),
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


# What somebody did yesterday (past.ts): over, as one sees it happen, the verb by itself, and what it is about.
DEEDS = {
    "eat": ("ˈAt", "ˈitɪŋ", "ˈit", "ðə kˈAk"),
    "drink": ("dɹˈæŋk", "dɹˈɪŋkɪŋ", "dɹˈɪŋk", "ðə mˈɪlk"),
    "run": ("ɹˈæn", "ɹˈʌnɪŋ", "ɹˈʌn", "hˈɪɹ"),
    "draw": ("dɹˈu", "dɹˈɔɪŋ", "dɹˈɔ", "ɐ stˈɑɹ"),
    "write": ("ɹˈOt", "ɹˈITɪŋ", "ɹˈIt", "ɐ lˈɛTəɹ"),
    "plant": ("plˈæntᵻd", "plˈæntɪŋ", "plˈænt", "ɐ flˈWəɹ"),
    "spill": ("spˈɪld", "spˈɪlɪŋ", "spˈɪl", "ðə wˈɔTəɹ"),
}
# What is about to happen (soon.ts): who, the verb, as one sees it happen, and what it is about.
PLANS = {
    "rain": ("ɪt", "ɹˈAn", "ɹˈAnɪŋ", ""),
    "soup": ("ʃi", "ˈit", "ˈitɪŋ", " sˈup"),
    "cake": ("ʃi", "kˈʌt", "kˈʌTɪŋ", " ðə kˈAk"),
    "letter": ("ʃi", "ɹˈIt", "ɹˈITɪŋ", " ɐ lˈɛTəɹ"),
    "door": ("ʃi", "ˈOpən", "ˈOpənɪŋ", " ðə dˈɔɹ"),
    "floor": ("ʃi", "klˈin", "klˈinɪŋ", " ðə flˈɔɹ"),
    "box": ("ʃi", "pˈAnt", "pˈAntɪŋ", " ðə bˈɑks"),
}
VOWS = {
    "rain": ("I wɪl bɹˈɪŋ ɐn ʌmbɹˈɛlə.", "I bɹˈɔt ɐn ʌmbɹˈɛlə."),
    "box": ("I wɪl hˈɛlp ju.", "I hˈɛlpt ju."),
    "door": ("I wɪl ˈOpən ðə dˈɔɹ.", "I ˈOpənd ðə dˈɔɹ."),
}


def before() -> dict:
    out = {}
    for deed, (did, doing, do, what) in DEEDS.items():
        out[f"did-{deed}"] = (ASK, f"ʃi {did} {what} jˈɛstəɹdˌA.")
        out[f"once-{deed}"] = (ASK, f"ʃi {did} {what}.")
        out[f"is-{deed}"] = (ASK, f"ʃi ˈɪz {doing} {what}.")
        if deed in ("eat", "drink", "run", "write"):
            out[f"asks-{deed}"] = (ASK, f"dˈɪd ʃi {do} {what}?")
    return out


def soon() -> dict:
    out = {}
    for plan, (who, do, doing, what) in PLANS.items():
        out[f"going-{plan}"] = (ASK, f"{who} ɪz ɡˌOɪŋ tə {do}{what}.")
        out[f"is-{plan}"] = (ASK, f"{who} ˈɪz {doing}{what}.")
    for plan, (will, did) in VOWS.items():
        out[f"will-{plan}"] = (ASK, will)
        out[f"past-{plan}"] = (ASK, did)
    return out


# What was going on when the bell rang (midst.ts), and what is done already (done.ts).
AMID = {"run": ("ɹˈʌnɪŋ", "ɹˈæn"), "jump": ("ʤˈʌmpɪŋ", "ʤˈʌmpt"), "read": ("ɹˈidɪŋ", "")}
RANG = "wɛn ðə bˈɛl ɹˈæŋ."
FEATS = {
    "open": ("ˈOpənd", "ðə dˈɔɹ"),
    "close": ("klˈOzd", "ðə dˈɔɹ"),
    "eat": ("ˈiTᵊn", "ðə kˈAk"),
    "drink": ("dɹˈʌŋk", "ðə mˈɪlk"),
    "plant": ("plˈæntᵻd", "ɐ flˈWəɹ"),
    "paint": ("pˈAntᵻd", "ðə bˈɑks"),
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
    out = {"bell": None, "stops-any": (ASK, f"ʃi stˈɑpt {RANG}")}
    for act, (doing, did) in AMID.items():
        out[f"midst-{act}"] = (ASK, f"ʃi wʌz {doing} {RANG}")
        if did:
            out[f"starts-{act}"] = (ASK, f"ʃi {did} {RANG}")
    out["midst-jump-all"] = (ASK, f"ðA wɜɹ {AMID['jump'][0]} {RANG}")
    return out


def done() -> dict:
    out = {}
    for feat, (form, what) in FEATS.items():
        out[f"has-{feat}"] = (ASK, f"ʃi hæz {form} {what}.")
        out[f"not-{feat}"] = (ASK, f"ʃi hæz nˈɑt {form} {what} jˈɛt.")
    for feat in ("open", "close"):
        form, what = FEATS[feat]
        out[f"once-{feat}"] = (ASK, f"ʃi {form} {what} jˈɛstəɹdˌA.")
    out["has-paint-all"] = (ASK, "ðA hæv pˈAntᵻd ðə bˈɑks.")
    for of, time in LONG.items():
        out[f"long-{of}"] = (ASK, f"ʃi hæz wˈATᵻd {time}.")
    return out


# The same deed in three times (thrice.ts): who, and what one sees of it.
WHOSE = {"she": ("ʃi", "ɪz"), "he": ("hi", "ɪz"), "they": ("ðA", "ɑɹ")}
SEEN = {"spill": ("spˈɪld", "spˈɪlɪŋ", "spˈɪl", "ðə mˈɪlk")}


def thrice() -> dict:
    out = {}
    for deed, (did, doing, do, what) in SEEN.items():
        for who, (name, be) in WHOSE.items():
            out[f"did-{deed}-{who}"] = (ASK, f"{name} {did} {what} jˈɛstəɹdˌA.")
            out[f"is-{deed}-{who}"] = (ASK, f"{name} {be} {doing} {what} nˈW.")
            out[f"going-{deed}-{who}"] = (ASK, f"{name} {be} ɡˌOɪŋ tə {do} {what}.")
    return out


# Single words need every high sound. Whole sentences are clear with less.
FILES = {
    "en": ("32k", LINES),
    "en-first": ("32k", {**STONES, **shelf(EN["first"])}),
    "en-food": ("32k", shelf(EN["food"])),
    "en-animals": ("32k", shelf(EN["animals"])),
    "en-now": ("24k", now()),
    "en-days": ("24k", days()),
    "en-before": ("24k", before()),
    "en-soon": ("24k", soon()),
    "en-thrice": ("24k", thrice()),
    "en-bell": ("24k", bell()),
    "en-done": ("24k", done()),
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
