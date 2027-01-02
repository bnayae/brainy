# המטע של רחוב הפיזיקה

מהציור אל המקום שהולכים בו. הספק: `specs/2027-01-01-2348-physics-street.md`. הכול שלנו, בלי תמונות מבחוץ.

| קובץ | מה זה |
| --- | --- |
| `land.py` | צורת ההר, השביל, ואיפה עומדים העצים, הקירות והפנסים |
| `trees.py`, `walls.py` | העץ הגדול, שאר העצים, והקירות מאבנים יבשות |
| `pano.py`, `pano2.py` | ההרים הרחוקים והשמיים, ביום ובלילה |
| `cards.py`, `cards2.py` | צרורות העלים והאשוחים |
| `light.py` | כמה שמש ושמיים מגיעים לקרקע |
| `pack.py` | כותב את `packages/world/assets/town/physics/` |
| `kit.py`, `stone.py`, `world.py`, `post.py` | כלים משותפים לציור |

```bash
python trees.py; python pano.py noon 1 64; python pano2.py; python cards.py 0 64; python cards2.py
python light.py 1024 64 near sun; python pack.py
```

צריך mitsuba, numpy, scipy ו-Pillow.
