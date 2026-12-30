# עיר אמיתית: הכיכר והמפה

תמונות של עיצוב לאישור. הספקים: `specs/2026-12-28-1534-world-navigation.md` ("המפה החדשה") ו-`specs/2026-12-30-0949-world-parts.md`.

- התמונות עצמן נמצאות ב-`design/2026-12-29-first-screens/stills/`, ליד שאר המסכים: `place-square-*` ו-`place-map-*` הן החדשות, `before-*` הקודמות, `way-1` עד `way-9` המעברים, `d-*` הפרטים הקטנים מקרוב ו-`parts` כל החלקים. גם תמונות כל השכונות ומסכי הכניסה והדלת מצולמים מכאן.
- `square.py`: הכיכר. `map.py`: כל העיר, עם הרחובות, התעלות והמעברים. שניהם רק מניחים חלקים במקום.
- החלקים עצמם נבנים ב-`packages/world/model/parts.py`, והחומרים ב-`design/2026-12-29-first-screens/city/`.

לצייר מחדש: `design/2026-12-29-first-screens/README.md`. הסקריפט שם, `city/draw.sh`, קורא גם לשני הקבצים האלה. צריך גם את `shapely`. הגרסאות הקלות למשחק: `python3 packages/world/model/parts.py export`.

הכול מקורי, ואין על שום דבר את שם המוצר.
