#!/usr/bin/env python3
"""Whether a phone shows our own icon for the installed app, and not the one that Android gives to whoever has none.

Reads a raw picture of the phone's screen (`adb exec-out screencap`) in which the app's own page in the settings is open,
looks for the two colours of the icon, and draws what it found in the log, because the log is all that is left of a run."""
import struct
import sys

WALL, MARK = (0xA8, 0x3A, 0x1C), (0xFF, 0xE9, 0xC9)
NEAR = 14


def near(pixel, colour):
    return all(abs(a - b) <= NEAR for a, b in zip(pixel, colour))


def read(raw):
    """The pixels of the screen. The head is 12 bytes long, or 16 since Android 9."""
    wide, high = struct.unpack_from("<II", raw)
    data = raw[len(raw) - wide * high * 4 :]
    return wide, high, data


def found(wide, high, data):
    """A letter for every pixel of the smallest box that holds the colour of the wall: # the wall, o the mark."""
    at = lambda x, y: data[(y * wide + x) * 4 : (y * wide + x) * 4 + 3]
    walls = [(x, y) for y in range(0, high, 2) for x in range(0, wide, 2) if near(at(x, y), WALL)]
    if not walls:
        return []
    xs, ys = [x for x, _ in walls], [y for _, y in walls]
    return [
        "".join("#" if near(at(x, y), WALL) else "o" if near(at(x, y), MARK) else "." for x in range(min(xs), max(xs) + 1))
        for y in range(min(ys), max(ys) + 1)
    ]


def ours(rows):
    """About square, mostly wall, and the mark takes a real part of it."""
    if len(rows) < 40 or not 0.8 < len(rows[0]) / len(rows) < 1.25:
        return False
    all_, text = len(rows) * len(rows[0]), "".join(rows)
    return text.count("#") / all_ > 0.45 and 0.06 < text.count("o") / all_ < 0.4


if __name__ == "__main__":
    rows = found(*read(sys.stdin.buffer.read()))
    step = max(1, len(rows) // 24)
    for row in rows[::step]:
        print(row[:: max(1, step // 2)])
    print(f"{len(rows[0]) if rows else 0} x {len(rows)} pixels")
    sys.exit(0 if ours(rows) else 1)
