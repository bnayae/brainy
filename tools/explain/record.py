"""
Records the conversation of an explanation, line by line, with voices made by a computer: free, and on this computer.

    python tools/explain/record.py rust [takes of each line, 5]

Reads the lines of packages/world/assets/explain/<id>.json, and writes beside it <id>.mp3 and when each line is said.
Other voices or other words need nothing else: change VOICES, or the words in that file, and record again.

Needs ffmpeg, and in a virtual environment (all MIT, BSD or Apache 2.0):
    pip install numpy onnxruntime soundfile hebrew-num2words
    pip install --no-deps blue-onnx==3.1.0 renikud-plus==0.6.0 heb-tts-normalizer==0.2.0
--no-deps, because the package also asks for eSpeak and num2words, whose licences we don't use, and Hebrew needs neither.
The model is https://huggingface.co/notmax123/BlueV3-onnx: onnx/, voices/ and frontend/renikud/, in the folder BLUE.
Its voices are CC BY 4.0 and its decoder OpenRAIL-M: they stay in apps/web/src/about/credits.ts, and the page says that
a computer made them.
"""
import json, os, subprocess, sys, tempfile, types
from pathlib import Path

import numpy as np
import soundfile as sf

sys.modules.setdefault("num2words", types.SimpleNamespace(num2words=str))
from blue_onnx import BlueTTS

BLUE = Path(os.environ.get("BLUE", "/tmp/tts/blue"))
# Two readers blended into one voice, so that nobody's own voice speaks here.
VOICES = {"asks": ["shira", "tamar"], "tells": ["michael", "jonathan"]}
SPEAKS = {"asks": (2, 1), "tells": (1, 2)}  # 1 a man, 2 a woman: who speaks, and to whom. It decides how a word is read.
RATE = 44_100
LOUD = 0.09

file = Path(__file__).parents[2] / "packages/world/assets/explain" / f"{sys.argv[1]}.json"
takes = int(sys.argv[2]) if len(sys.argv) > 2 else 5
it = json.loads(file.read_text())
voices = {}
for who, names in VOICES.items():
    v = BlueTTS(onnx_dir=str(BLUE / "onnx"), style_json=[str(BLUE / f"voices/{n}.json") for n in names], config_path=str(BLUE / "onnx/tts.json"))
    v.tts.g2p.speaker, v.tts.g2p.target_speaker = SPEAKS[who]
    voices[who] = v


def pitch(a):
    n, out = int(0.04 * RATE), []
    for i in range(0, len(a) - n, RATE // 100):
        x = a[i : i + n] * np.hanning(n)
        if np.sqrt((x**2).mean()) < 0.01:
            continue
        c = np.fft.irfft(abs(np.fft.rfft(x, 4 * n)) ** 2)[:n]
        lo, hi = RATE // 450, RATE // 70
        k = lo + c[lo:hi].argmax()
        if c[k] > 0.45 * c[0]:
            out.append(RATE / k)
    return np.array(out)


def take(i, n, who, words):
    """One try, without the silence around it, and how lively it is: how far the voice goes up and down."""
    np.random.seed(100 * i + n)
    # What is asked and what surprises comes a little faster.
    a, _ = voices[who].synthesize(words, lang="he", speed=1.05 if who == "asks" else 0.99)
    loud = np.flatnonzero(np.sqrt(np.convolve(a**2, np.ones(441) / 441, "same")) > 0.004)
    a = a[max(0, loud[0] - RATE // 50) : loud[-1] + RATE // 12].copy()
    a[:441] *= np.linspace(0, 1, 441)
    a[-441:] *= np.linspace(1, 0, 441)
    p = pitch(a)
    s = 12 * np.log2(p / np.median(p))
    live = s[abs(s) < 11].std()
    if words.endswith("?") and len(p) > 40:  # a question goes up at its end
        live += 3 * np.log2(np.median(p[-12:]) / np.median(p[-60:-25]))
    return a * LOUD / np.sqrt((a[abs(a) > 0.01] ** 2).mean()), live


parts, lines, at, before = [], [], 0.0, None
for i, (_, _, who, words) in enumerate(it["lines"]):
    a, live = max((take(i, n, who, words) for n in range(takes)), key=lambda t: t[1])
    # A short cry comes at once, a thought takes a moment, and everything else a breath.
    gap = 0.15 if before is None else 0.12 if words.endswith("!") and len(words) < 40 else 0.55 if "..." in words else 0.33
    parts += [np.zeros(int(gap * RATE)), a]
    at += gap
    lines.append([round(at, 2), round(at + len(a) / RATE, 2), who, words])
    at += len(a) / RATE
    before = who
    print(f"{lines[-1][0]:6} {live:5.2f}  {words}")
sound = np.concatenate([*parts, np.zeros(RATE // 3)])
with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
    sf.write(wav.name, np.tanh(sound / 0.9) * 0.9, RATE)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", wav.name, "-af", "volume=6.5dB,alimiter=limit=0.84:level=0", "-ac", "1", "-b:a", "56k", "-map_metadata", "-1", str(file.with_suffix(".mp3"))],
        check=True,
    )
it |= {"seconds": round(len(sound) / RATE, 2), "lines": lines}
rows = ",\n".join(f"    {json.dumps(l, ensure_ascii=False)}" for l in lines)
head = ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in it.items() if k != "lines")
file.write_text(f'{{\n{head},\n  "lines": [\n{rows}\n  ]\n}}\n')
print(it["seconds"], "seconds. Listen to it before it goes out: a word can be swallowed.")
