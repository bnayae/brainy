# דמות למותג: שלושה כיוונים

שלוש דמויות שהן שילוב של ילד ורובוט, מהכי ילד להכי רובוט. הספק: `specs/2026-12-29-1936-brand-character.md`.

| קובץ             | מה זה                                                  |
| ---------------- | ------------------------------------------------------ |
| `together.png`   | שלושת הכיוונים זה ליד זה, עם האייקונים בגדלים קטנים    |
| `icon-*.png`     | אייקון, 512 על 512                                     |
| `banner-*.png`   | באנר לדף בחנות, 1024 על 500                            |
| `moods-*.png`    | שלוש הבעות: שמח, סקרן, "טעיתי, ננסה שוב"               |

הדמויות: `wave` ילד עם שיער של אור ועדשה, `lamp` ילד בקפוצ'ון שהפנים שלו הן מסך, `bee` רובוט שהצללית שלו היא האות b.

## לצייר מחדש

הדמויות והעיר נבנות בקוד, ב-Blender (`bpy`) עם numpy, scipy, scikit-image ו-Pillow. `cast.py` בונה את הדמויות, `castshot.py` ו-`banner.py` מצלמים, ו-`compose.py` מרכיב את הקבצים. הם רצים מתוך תיקייה שיש בה גם את הקבצים של `design/2026-12-29-first-screens/city/`:

```bash
python castshot.py lamp face 1.0 20
python castshot.py lamp happy .8 12
python banner.py lamp 1.5 12
python compose.py icon && python compose.py banner && python compose.py sheet && python compose.py together
```

כל הדמויות מקוריות: הן צוירו מאפס, בלי להעתיק דמות קיימת.
