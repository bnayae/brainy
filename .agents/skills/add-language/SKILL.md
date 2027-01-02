---
name: add-language
description: Translate what is missing in a language of the app, or add another language. Use once for each version after the Hebrew is closed, and when an owner asks for a new language.
---

# Add or complete a language

No person reviews a translation here, so the way itself has to find the mistakes: a translator who sees the screen and not only the words, a fixed glossary, and two reviews that know nothing of each other. How it is built: `docs/languages.md`.

## In short

1. **A new language only:** a line in `packages/language/src/index.ts`, a folder `languages/<id>/` with `terms.json`, and a yes of an owner.
2. **What is missing:** `node tools/texts/cli.mjs todo <id> [path…] > todo.json`.
3. **Glossary first.** Decide the words that come back (`terms.json`: what it is, and what it must not be), before any sentence.
4. **Translate street by street**, with the code of the screen open. Then `node tools/texts/cli.mjs put <id> file.json`.
5. **Two reviews**, by agents that don't see each other and don't see why the translator chose anything.
6. **Mend, and check:** `node tools/texts/cli.mjs check <id>`. It also opens every game and street with the new words in them: a line that a player reads is bounded with `said(least, most)` of the game SDK and never with `z.string().max`, or a longer translation shuts the place.
7. **Signs:** `languages/<id>/signs.json`, then `python packages/world/model/signs-in.py <id>`, and look at every picture. The neon of the street of chemistry is bent from lines (`neon-in.ts`): a test names the letters that are missing.
8. **Pictures of the streets** that show a sign (the map, and what is seen through a gate): `VITE_LANGUAGES=he,<id> LANGUAGE=<id> node packages/world/model/arrivals.mjs map:times view:times times …`.
9. **Play it** in a browser at Galaxy A16 size, upright and sideways: `ACTIVITIES=all npm run e2e -- languages.spec.ts` goes through every activity, and says where a Hebrew word is left and where a line is cut. Look at its pictures too.

## Translating

- For each text read where it is shown, what fills `{0}`, `{1}`, and what the child is meant to do next. A button says what it does. A hint says how to look and never the answer.
- The same Hebrew may need other words in another file. That is fine, each file has its own line.
- Say it as a teacher of that country says it to a child, short, in sentence case. A text may be about a third longer than the Hebrew, not more.
- What comes inside another sentence begins small. A line that begins with it gets its large letter by itself (`sentence`).
- A number that may be 1 needs both ways: `{0, plural, one {# apple} other {# apples}}`, or words that are right for both.
- Names of places, tools and characters are the same everywhere. Stories from Greek myths use the names that are usual in that language.
- Words that are learned (the English in the street of words) are content and stay.

## The two reviews

Give each to a fresh agent, with only what is written here.

- **The screen.** It gets the translation, the file that shows it and what fills the values, and is told that it is a teacher and an editor of that language. It reads the code of the screen. It doesn't get the Hebrew as a source. It finds what is wrong, unnatural, badly joined or not the same as elsewhere.
- **The way back.** One agent translates the texts back to Hebrew, literally, without the source and without the code. A second one compares that with the source and lists every difference in meaning.

**Hide mistakes of your own** in the copy that the reviewers get, 20 or more of every kind: another number, up for down, row for column, "by" for "times", a wrong button, clumsy grammar. A review that misses more than one of them didn't read, and is done again. Write in the log how many each one found.

The first round (829 texts, 24 hidden mistakes): each review found all 24. The screen also found 62 real ones, such as "find the right triangle" for the correct one, which in geometry is another triangle. The way back found one more kind: a button that said "start" and lights a window.

The second round (4,497 texts, 35 hidden mistakes): each review missed one, and not the same one, so between them they found all. The screen found 241 real ones more, the way back 22. A third, smaller one (612 texts, most of them names, 9 hidden): one reviewer found all 9, and 2 real ones. The fourth (161 texts, 15 hidden): each review found all 15, and the screen suggested 29 better wordings.

## Hard things

- **Word play, rhymes, letters as pictures:** don't translate. Say what it is for in new words, or mark the place with `languages`.
- **A place that only fits some languages:** `languages: [...]` in its data. It vanishes by itself. Ask an owner only where that leaves a hole.
- **A sign that was cut along its Hebrew letters:** it becomes a plank in other languages (`packages/world/src/town/whole.ts`).
- **Recordings:** a pair beside the source, `air.en.json` and `air.en.mp3`. Until it is there nothing offers to listen.
- **Another alphabet or direction:** look at the fonts first (`tokens.css`), and at numbers and formulas, which always run from left to right.
