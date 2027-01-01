"""The voices of the talk in the street of words: the friend's, and two for whoever plays.

    python3 tools/words/talk.py <folder with model.onnx, tokenizer.json, af_heart.bin, am_michael.bin and am_puck.bin>

The same voice as say.py, Kokoro-82M (Apache 2.0), and needs onnxruntime, numpy and ffmpeg. How each line of `talks.ts` sounds is
written here by hand. Writes `voice-en-talk*.mp3` into the assets, and `talk.json` beside the code of the street: where
each clip begins and ends, and how far the mouth is open while it is said, 20 times a second, from 0 to 9.
"""

import json
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np
import onnxruntime

RATE = 24000
# The mouth moves so many times a second.
MOUTH = 20
ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "packages/world/assets/words"
TABLE = ROOT / "packages/world/src/town/words/talk.json"
HIS = {
    "hello": "həlˈO! hˌW ˈɑɹ ju?",
    "again-hello": "həlˈO əɡˈɛn! hˌW ˈɑɹ ju?",
    "today": "hˈI! hˌW ˈɑɹ ju tədˈA?",
    "slowly": "ˌOkˈA. lˈɛts tˈɔk slˈOli.",
    "happy-too": ("ɡˈʊd! ˈI ˈæm hˈæpi tˈu!", 0.8),
    "eat": "mˈi tˈu! lˈɛts ˈit.",
    "want-apple-milk": "du ju wˈɑnt ɐn ˈæpᵊl, ɔɹ mˈɪlk?",
    "want-banana-bread": "du ju wˈɑnt ɐ bənˈænə, ɔɹ bɹˈɛd?",
    "want-orange-cheese": "du ju wˈɑnt ɐn ˈɔɹɪnʤ, ɔɹ ʧˈiz?",
    "sorry": "sˈɔɹi? sˈA ɪt əɡˈɛn, plˈiz!",
    "here": "hˈɪɹ ju ˈɑɹ!",
    "no-problem": "ˌOkˈA! nˈO pɹˈɑbləm!",
    "you-ask": "nˈW jˈu ˈæsk mˌi!",
    "sam": "mI nˈAm ɪz sˈæm. həlˈO!",
    "in-tree": "ɪt ɪz ɪn ðə tɹˈi!",
    "this-book": "jˈɛs! ˌI lˈIk ðɪs bˈʊk.",
    "have-cat": "jˈɛs! ˌI hæv ɐ kˈæt.",
    "fun": "jˈɛs! ɪt ˈɪz fˈʌn!",
    "bye": "bˈI! wɪl ju kˈʌm bˈæk?",
    "great": "ɡɹˈAt! bˈI!",
    "nice-day": "ˌOkˈA! hæv ɐ nˈIs dˈA!",
}
SPEED = 0.88
MINE = {
    "tired": "ˌI æm tˈIəɹd.",
    "happy": "ˌI æm hˈæpi!",
    "hungry": "ˌI æm hˈʌŋɡɹi.",
    "apple-please": ("ɐnˈæpᵊl, plˈiz!", 0.8),
    "milk-please": "sˌʌm mˈɪlk, plˈiz!",
    "banana-please": "ɐ bənˈænə, plˈiz!",
    "bread-please": "sˌʌm bɹˈɛd, plˈiz!",
    "orange-please": "ɐn ˈɔɹɪnʤ, plˈiz!",
    "cheese-please": "sˌʌm ʧˈiz, plˈiz!",
    "no-thanks": "nˈO, θˈæŋk ju.",
    "name": "wˌʌt ɪz jʊɹ nˈAm?",
    "where-hat": "wˌɛɹ ɪz jʊɹ hˈæt?",
    "like-books": "du ju lˈIk bˈʊks?",
    "like-cats": "du ju lˈIk kˈæts?",
    "like-play": "du ju lˈIk tə plˈA?",
    "yes": "jˈɛs! sˈi ju!",
    "no-bye": "nˈO. bˈI!",
    # A sentence that grows, word after word.
    "an": "ˈæn.",
    "some": "sˈʌm.",
    "a": "ə.",
    "an-apple": "ɐnˈæpᵊl!",
    "some-milk": "sˈʌm mˈɪlk.",
    "a-banana": "ɐ bənˈænə.",
    "some-bread": "sˌʌm bɹˈɛd.",
    "an-orange": "ɐnˈɔɹɪnʤ!",
    "some-cheese": "sˈʌm ʧˈiz.",
    # And a word that came too early.
    "only-apple": "ˈæpᵊl.",
    "only-milk": "mˈɪlk.",
    "only-banana": "bənˈænə.",
    "only-bread": "bɹˈɛd.",
    "only-orange": "ˈɔɹɪnʤ.",
    "only-cheese": "ʧˈiz.",
    "please": "plˈiz!",
    # By itself it sounds like another word, so it is the beginning of the sentence.
    "no": ("nˈO, θˈæŋk ju.", SPEED, True),
    "thank": "θˈæŋk.",
    "you": "jˈu.",
}
# The other voice says a few of them more clearly in another way.
HIM = {
    **MINE,
    "an-orange": "ɐn ˈɔɹɪnʤ!",
    "thank": "θˈæŋk",
}
# Each part is a recording of its own: a talk needs the friend's and one of the others. `voice` in characters/list.ts says which one.
FILES = {
    "en-talk": ("am_puck", "his", HIS),
    "en-talk-her": ("af_heart", "her", MINE),
    "en-talk-him": ("am_michael", "him", HIM),
}


def main(folder: Path) -> None:
    signs = json.loads((folder / "tokenizer.json").read_text())["model"]["vocab"]
    model = onnxruntime.InferenceSession(str(folder / "model.onnx"))

    def say(voice: np.ndarray, sounds: str, speed: float) -> np.ndarray:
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
        return np.clip(a * 0.1 / np.sqrt((a[abs(a) > 0.01] ** 2).mean()), -0.97, 0.97)

    def opens(a: np.ndarray) -> np.ndarray:
        """Only its first word: until it is silent for a moment, or as quiet as it gets."""
        step = 240
        loud = np.array([float(np.sqrt((a[i : i + 2 * step] ** 2).mean())) for i in range(0, len(a), step)])
        end = (16 + int(loud[16:60].argmin())) * step
        a = a[:end].copy()
        a[-900:] *= np.linspace(1, 0, 900)
        return np.concatenate([a, np.zeros(900, dtype=np.float32)])

    def mouth(a: np.ndarray) -> str:
        step = RATE // MOUTH
        loud = [float(np.sqrt((a[i : i + step] ** 2).mean())) for i in range(0, len(a), step)]
        most = np.percentile(loud, 90)
        return "".join(str(min(9, int(9.5 * (x / most) ** 0.8))) for x in loud)

    clips: dict[str, dict[str, list[float]]] = {}
    mouths: dict[str, str] = {}
    for name, (who, prefix, lines) in FILES.items():
        voice = np.fromfile(folder / f"{who}.bin", dtype=np.float32).reshape(-1, 1, 256)
        gap = np.zeros(int(0.04 * RATE), dtype=np.float32)
        sound = [np.zeros(int(0.12 * RATE), dtype=np.float32)]
        at = len(sound[0])
        clips[name] = {}
        for key, line in lines.items():
            sounds, speed, *first = line if isinstance(line, tuple) else (line, SPEED)
            a = say(voice, sounds, speed).astype(np.float32)
            if first:
                a = opens(a)
            clips[name][f"{prefix}-{key}"] = [round(at / RATE, 3), round((at + len(a)) / RATE, 3)]
            mouths[f"{prefix}-{key}"] = mouth(a)
            sound += [a, gap]
            at += len(a) + len(gap)
        with tempfile.NamedTemporaryFile(suffix=".wav") as raw:
            with wave.open(raw.name, "wb") as w:
                w.setparams((1, 2, RATE, 0, "NONE", ""))
                w.writeframes((np.concatenate(sound) * 32767).astype("<i2").tobytes())
            out = ASSETS / f"voice-{name}.mp3"
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", raw.name, "-ac", "1", "-b:a", "24k", str(out)],
                check=True,
            )
        print(name, round(at / RATE, 1), "s", out.stat().st_size)
    write = lambda d: ",\n".join(f"    {json.dumps(k)}: {json.dumps(v)}" for k, v in d.items())  # noqa: E731
    parts = ",\n".join(f"  {json.dumps(n)}: {{\n{write(c)}\n  }}" for n, c in clips.items())
    TABLE.write_text(f'{{\n{parts},\n  "mouth": {{\n{write(mouths)}\n  }}\n}}\n')


main(Path(sys.argv[1]))
