# ספקים

כאן כתוב מה החלטנו לבנות. כל קובץ מתחיל בתאריך ובשעה (שעון ישראל), ולכן הסדר ברשימה הוא סדר ההתפתחות. הכללים נמצאים ב-`AGENTS.md`.

`npm run new spec <short-name>` יוצר קובץ מהתבנית:

```markdown
---
date: YYYY-MM-DD HH:MM
status: draft
asked-by: owner
tool: claude-code | claude-duet | codex | chatgpt
---
# שם הספק

## מה ולמה

## הגדרת סיום

- [ ] שורה שאפשר לבדוק

## החלטות

מה נבחר, למה, ומה נדחה.

## פתוח

מה רק הבעלים יכולים להחליט.

## היסטוריה

- YYYY-MM-DD HH:MM: נפתח.
```
