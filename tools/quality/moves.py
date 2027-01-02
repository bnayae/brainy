"""How a living thing moves, on one sheet: twelve frames of a film, a tenth of a second apart (docs/quality.md).

  moves.py OUT.png FILM START [X Y WIDE HIGH] [--step SECONDS] [--clip OUT.mp4]

START in seconds. The box is what to look at, in parts of the picture from 0 to 1, and without one all of it is shown. `--step`: for what
is slow. `--clip` keeps the same moment as a short film, slowed to half, for the fresh eye. Needs ffmpeg.
"""
import argparse
import subprocess


def main():
    p = argparse.ArgumentParser()
    p.add_argument("out")
    p.add_argument("film")
    p.add_argument("start", type=float)
    p.add_argument("box", type=float, nargs="*", default=[])
    p.add_argument("--step", type=float, default=0.1)
    p.add_argument("--clip")
    a = p.parse_args()
    if len(a.box) not in (0, 4):
        p.error("a box is X Y WIDE HIGH")
    x, y, wide, high = a.box or (0, 0, 1, 1)
    part = f"crop=iw*{wide}:ih*{high}:iw*{x}:ih*{y}"
    long = a.step * 12
    film = ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{a.start}", "-t", f"{long + 0.05}", "-i", a.film]
    sheet = f"{part},fps={1 / a.step}:round=down,scale=300:-2:flags=lanczos,tile=6x2:padding=6"
    subprocess.run([*film, "-vf", sheet, "-frames:v", "1", a.out], check=True)
    if a.clip:
        slow = f"{part},setpts=2*PTS,scale=480:-2:flags=lanczos,format=yuv420p"
        subprocess.run([*film, "-vf", slow, "-an", a.clip], check=True)


if __name__ == "__main__":
    main()
