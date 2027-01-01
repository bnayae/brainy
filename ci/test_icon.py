import struct
import unittest

import icon


def screen(paint):
    """A white screen of 300 x 300 pixels, and on it a square of 100 x 100 that `paint` colours."""
    pixel = lambda x, y: paint(x - 100, y - 100) if 100 <= x < 200 and 100 <= y < 200 else (255, 255, 255)
    data = b"".join(bytes((*pixel(x, y), 255)) for y in range(300) for x in range(300))
    return struct.pack("<IIII", 300, 300, 1, 0) + data


class Icon(unittest.TestCase):
    def test_ours(self):
        raw = screen(lambda x, y: icon.MARK if 30 <= x < 50 and 10 <= y < 90 else icon.WALL)
        self.assertTrue(icon.ours(icon.found(*icon.read(raw))))

    def test_the_one_of_android(self):
        raw = screen(lambda x, y: (255, 255, 255) if 30 <= x < 70 else (61, 220, 132))
        self.assertFalse(icon.ours(icon.found(*icon.read(raw))))

    def test_only_a_colour(self):
        self.assertFalse(icon.ours(icon.found(*icon.read(screen(lambda x, y: icon.WALL)))))


if __name__ == "__main__":
    unittest.main()
