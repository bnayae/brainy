# המודל של רחוב הגגות

הקוד כאן בונה את הרחוב מאותם חלקים של העיצוב שאושר (`design/2026-12-29-first-screens/city`), צובע עליו את האור מראש ושומר קבצים קלים ב-`packages/world/assets/`. המשחק טוען רק אותם. הכול מקורי.

- `street.py`: הרחוב. נשאר רק מה שרואים מהמקומות שהמצלמה מגיעה אליהם.
- `hero.py`: הדמות, גוף אחד עם 13 מפרקים.
- `pack.py`: האריזה. גם הסקיצה מצוירת כאן, מאותם פאות: קווים על הקצוות וקווקוו בצל.
- הגגות והפסלים לא כאן. הם משתנים בכל משימה, ולכן המשחק בונה אותם מהזוויות עצמן.

לבנות מחדש, על Linux, עם הכלים שב-README של תיקיית העיצוב. לוקח בערך שעה:

```bash
cd design/2026-12-29-first-screens && npm install --no-package-lock && cd city
# רק שני הצעדים הראשונים של draw.sh: הגופנים ל-fonts/ והגרפיטי ל-tex/
cd ../../../packages/world/model
python3 street.py mesh && python3 street.py out && python3 street.py leaves
python3 street.py bake near 4096 16
python3 street.py bake ground 4096 16
python3 street.py bake far 2048 24
python3 street.py bake decal 2048 24
python3 street.py sky && python3 hero.py
python3 pack.py
```
