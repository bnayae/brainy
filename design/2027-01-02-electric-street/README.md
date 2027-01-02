# רחוב החשמל

מהציור אל המקום שהולכים בו. הספק: `specs/2027-01-02-0542-electric-street.md`.

| קובץ | מה זה |
| --- | --- |
| `parts-1.webp`, `parts-2.webp` | החלקים החדשים, כל אחד בדיוק מלפנים: קיר, מונה, חלון של פנסים, גשר, מגדל, שעון ופנס. צוירו לפי השרטוטים שלנו |
| `atlas.py` | שם את כולם על תמונה אחת, מצייר את השלט, וכותב את `rects.json` |
| `ladder/` | דף אחד עם סולם הלימוד, והתרגילים האמיתיים בתוכו: `node ladder/build.mjs ladder out.html` |
| `rects.json` | איפה כל חלק יושב על התמונה |

```bash
python atlas.py
node ../../packages/world/model/electric.mjs
```

הבתים, השער והשמיים הם של העיר, ונלקחים מהקבצים שלה. איפה כל דבר עומד כתוב ב-`packages/world/src/electric/way.ts`.
צריך numpy, scipy, Pillow ו-fonttools.
