"""The voice of the street of words: every word of a language and how somebody asks for it, in one small recording.

    python3 tools/words/say.py <folder with model.onnx, tokenizer.json and af_heart.bin>

The voice is Kokoro-82M (Apache 2.0, onnx-community/Kokoro-82M-v1.0-ONNX). How each line sounds is written here by hand,
so nothing guesses it. It needs onnxruntime, numpy, soundfile and ffmpeg. Writes `voice-en.mp3` into the
assets, and `voice.json` beside the code of the street: where each clip begins and ends, in seconds.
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
ASSET = ROOT / "packages/world/assets/words/voice-en.mp3"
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


def main(folder: Path) -> None:
    signs = json.loads((folder / "tokenizer.json").read_text())["model"]["vocab"]
    model = onnxruntime.InferenceSession(str(folder / "model.onnx"))
    voice = np.fromfile(folder / "af_heart.bin", dtype=np.float32).reshape(-1, 1, 256)

    def say(speed: float, sounds: str) -> np.ndarray:
        ids = [signs[c] for c in sounds]
        given = {
            "input_ids": np.array([[0, *ids, 0]], dtype=np.int64),
            "style": voice[len(ids)],
            "speed": np.array([speed], dtype=np.float32),
        }
        a = model.run(None, given)[0][0]
        loud = np.flatnonzero(np.sqrt(np.convolve(a**2, np.ones(240) / 240, "same")) > 0.004)
        a = a[max(0, loud[0] - 480) : loud[-1] + 1900].copy()
        a[:240] *= np.linspace(0, 1, 240)
        a[-900:] *= np.linspace(1, 0, 900)
        # Every clip is as loud as the others.
        return np.clip(a * 0.1 / np.sqrt((a[abs(a) > 0.01] ** 2).mean()), -0.97, 0.97)

    pause = np.zeros(int(0.16 * RATE), dtype=np.float32)
    table, all_, at = {}, [pause], len(pause)
    for name, (speed, sounds) in LINES.items():
        clip = say(speed, sounds)
        # A little room on both sides, because mp3 isn't exact about where it begins.
        table[name] = [round(at / RATE - 0.04, 3), round((at + len(clip)) / RATE + 0.08, 3)]
        all_ += [clip, pause]
        at += len(clip) + len(pause)
    with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
        soundfile.write(wav.name, np.concatenate(all_), RATE)
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", wav.name, "-ac", "1", "-b:a", "32k",
             "-map_metadata", "-1", str(ASSET)],
            check=True,
        )
    rows = ",\n".join(f'    "{k}": [{a}, {b}]' for k, (a, b) in table.items())
    TABLE.write_text('{\n  "en": {\n' + rows + "\n  }\n}\n")
    print(f"{ASSET.stat().st_size} bytes, {at / RATE:.1f} s")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
