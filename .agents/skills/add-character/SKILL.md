---
name: add-character
description: Add another playable 3D character to the world, from a drawing to a small file in the list of characters. Use when an owner asks for a new character, or to rebuild or improve one that exists.
---

# Add a character

From one drawing to a character that lives and runs in the game. The characters that exist stay; a new one joins them.
Why each step is the way it is, and what was measured: `docs/characters-3d.md`. What was agreed: `specs/2026-12-30-0838-living-characters-3d.md`.

## In short

1. **Agree.** A spec line, an approved drawing, and a check that it is nobody's existing character.
2. **Set up** the tools, and open `tools/characters/people/android.py` as the example.
3. **Head on the drawing:** find the angle, fit the face and the hair, trace the lines.
4. **Paint:** the colours come from the drawing, the lines are drawn again, the shade is painted on top.
5. **Body and clothes** on the shared skeleton.
6. **Look beside the drawing**, at the same angle and crop. Fix the biggest difference. Repeat until it stands next to it.
7. **Look in motion**, from all sides, eyes shut, in the light of the game.
8. **Make the file:** a light one for close pages, and a lighter one for the game.
9. **Add it to the list:** one line and one file. No other code changes.
10. **Check** on Galaxy A16 size and on a computer, then show an owner.

One rule stands above all: **build onto the drawing, never build a figure and dress it to look like the drawing.** The first two versions of the first character did the second, and both looked like a doll.

## 1. Agree

- Read the spec. A new character gets a line in its definition of done, and its own move under "החלטות".
- The drawing is approved by an owner. Best is one that shows the head close enough to trace (the face at least 250 px high), from a slight angle, with the body and shoes visible.
- Make sure it is original: search the name and the look (hair, clothes, one special feature) among known game, film and comic characters. Write what was searched in the log. If it is close to one, stop and ask.
- Never copy a model, a texture, code or a design from an existing game. Learning how others work is fine.
- The drawing stays here. Don't upload it to any service, and don't open an account or accept terms. That needs an owner's yes, and so does anything that costs money.
- Characters are young: always fully dressed, and no picture of a body without clothes, not even on the way.

## 2. Set up

```bash
cd tools/characters
python3 -m venv ~/character-tools && . ~/character-tools/bin/activate && pip install -r requirements.txt
npm install --no-package-lock && npx playwright install chromium   # or point CHROMIUM_PATH at one that is there
export DRAWINGS=/folder/with/the/drawings
```

| Tool | What it does |
| --- | --- |
| `python grid.py drawing.png x y w h scale out.png [step]` | A piece of the drawing with a grid, in the drawing's own pixels, to read points from |
| `python look.py <id>` | Builds `people/<id>.py` and makes four pictures in `work/`: head and body beside the drawing, all around, and in motion |
| `python look.py <id> --no-build` | Only the pictures |
| `node shot.mjs "out.png\|900\|900\|c=<id>&a=40&d=1.3&y=1.4&run=1&g=1"` | One picture from any side. All it can be asked is at the top of `view/look.js` |
| `node to-glb.mjs <id>` then `node light.mjs work/<id>.glb work/<id>-light.glb` | The full glTF file, and the small one for the game |

The kit is in `kit/`: `core.py` (camera, shapes, fitting), `head.py` (face, eyes, mouth, locks), `body.py` (skeleton, sleeves, trousers, shoes, hands, colours), `rest.py` (painted skin, neck, collars, lines). `skeleton.json` is the skeleton of everyone. `hands.npz` is the only thing from outside: hands of MakeHuman, CC0.

A new character is one file, `people/<id>.py`. Copy `android.py` and change the numbers. `<id>` is one English word for what the character is.

## 3. The head

1. **Read points off the drawing** with `grid.py` at scale 3 or 4. Read slowly: everything later rests on these numbers. Take both edges of each lock, the white of each eye, the lashes, brows, nose, mouth, ear, cheek and chin.
2. **`setup`:** the crop of the head (a square), and the angle: turn `psi`, up or down `dele`, tilt `roll`. `U0` is the middle line of the face at the eyes, `V0` the height of the eyes.
3. **`fitface`** with points along the far cheek and the near jaw, and **`fithair`** with points along the outline of the hair. The printed `miss` should be under 10 px, and under 20 at the worst point. A big miss means a wrong angle or a misread point, not a need for more points.
4. **Eyes, brows, nose, mouth, ear.** An eye is flat shapes on the face and a shader for the iris. Set its colours in `C.look`.
5. **Hair:** big clean locks, each with its two edges traced, from the back of the head to the fringe. Then `cap` and `lockS` close the back, which the drawing doesn't show. Vary the width, the length and the tip of the back locks, or they read as straight strips.

## 4. The paint

- `skinpaint` takes the skin and the hair from the drawing without its ink and background, and paints shade on top: under the fringe, lids, cheeks, beside the nose, under the lip.
- Tell it what counts as hair and as skin (`hair_ok`, `skin_ok`) by colour. A dark background gets into dark hair, and shows as stains on the side the drawing doesn't show.
- Everything painted has to be inside a polygon of skin, the ear too.
- Keep the blur of the skin around 5. At 20 the face turns to plastic up close.
- Shade has a hard edge. No soft light, pores or thousands of hair strands: they move away from the drawing.

## 5. The body

1. **`rig`:** where each joint is in the drawing, as x, y and depth. It solves the pose on the shared skeleton. "too far by N px" means that an arm or leg is longer in the drawing than in the skeleton: change its depth first, and only then `prop`.
2. **Clothes:** `wrap` for what goes around the body, `limb` for sleeves and trouser legs, `flap` for collars, `puff` for pockets, bags and straps, `boot` for shoes. `paint` lifts the colours of each from the drawing, and `own` takes a small picture of ours for what the drawing doesn't show, like the back.
3. **What sits around the neck is built at rest** (`neck2`, `flap`), not lifted from the pose. Lifted ones float as soon as the character stands straight.
4. **Never change** the names of the joints, of the moves (`idle`, `walk`, `run`) or of the face shapes (`blinkL`, `blinkR`, `smile`, `focus`, `wide`, `shut`). The game, the pages and every other character rely on them.
5. **Its own light:** `ribbon` or `rail3` with the material `glow`. Moves are made by code (`view/motion.js`), so a new character walks and runs at once.

## 6. Beside the drawing

Run `look.py` after every change, and look at the pictures, not only at the numbers.

- Same angle, same crop, side by side. Write down each difference you see, and fix the biggest one.
- Order that saves time: outline of the hair, place and size of the eyes, chin, colours, ink lines, then small things.
- Zoom in on the face to 900 px. This is how it looks on a phone when the character stands close.
- Ready when someone who sees both says "the same person", and not before. Show an owner only then.

## 7. In motion

Look at `work/<id>-turn.png` and `work/<id>-move.png`, and check: the back of the hair, the ears, the neck while the head turns, elbows and knees when bent, hands joined to the sleeves, shoes flat on the ground, nothing floating, no cloth through cloth, eyes that close all the way, a mouth that closes.

## 8. The file

There are three weights of the same character, each made from the one before:

| File | How | For |
| --- | --- | --- |
| `work/<id>.glb` | `node to-glb.mjs <id>` | The full one, to keep |
| `work/<id>-light.glb` | `node light.mjs work/<id>.glb work/<id>-light.glb` | Pages where the character is seen up close. About 90,000 triangles with the outline, under 1 MB |
| `packages/world/assets/characters/<id>.glb` | `packages/world/model/character.mjs` on the light one. How to run it is written at its top | The game. **About 35,000 triangles with the outline, 0.6 MB.** A test stops one that is over 55,000 with its shadow |

- The game's limit was measured, not guessed: beside the street, 90,000 triangles took three times as long to draw on the light level, and at the size of the game the eye sees no difference.
- Look at the finished file in a picture too (`shot.mjs` with `glb=<id>-light.glb`). If the eyes, lashes or lines broke, ask for a larger share of triangles.
- The game computes the moves by itself. It needs the shared joints and the face shapes `blinkL`, `blinkR`, `smile`, `focus` and `wide`. The clips `idle`, `walk`, `run` and the shape `shut` are for the pages.
- Some things live in code and not in the file: hair shine that moves, light that twinkles.
- **Sharpness is mostly how many dots are drawn, not the model.** A Galaxy A16 has 3 dots for each CSS pixel. Draw 2.5 when the character is close, 1.6 while running, and let the page go lower by itself when it is slow, never under 1.2.

## 9. Add it to the list

The characters are listed in one place, `packages/world/src/characters/list.ts`. Adding one is one file and one line:

```ts
{
  id: "android",
  name: { he: "האנדרואיד", en: "The Android" },
  file: new URL("../../assets/characters/android.glb", import.meta.url).href,
  power: { kind: "draw", color: "#ffc457" },
},
```

- The first in the list is the default.
- `power` is its own move: a kind from `packages/world/src/characters/powers/`, and its colour. A character may share a kind with another.
- Sparks: few, thin, quick, no two alike, in uneven bunches, thrown off the running point, gone within a third of a second. `tools/characters/view/sparks.js` does it (`emit` off a point, `pull` in to a point). Many equal dashes look clumsy.
- Only when the move is really new: one file in `powers/` that does what `powers/power.ts` asks, and one line in `powers/index.ts`.

Nothing else changes. The street and the screen where one chooses read the list, and only the chosen character is loaded. If you find yourself touching the engine, the logic of a game or another character, stop: the list is missing something, and that is a change of its own. `tools/sides.mjs` keeps the looks apart from the logic.

## 10. Check, and what needs a yes

- `npm run check` and `npm run e2e`. Play a round with the new character at 360 x 780, upright and sideways, and on a computer.
- Speed: at least 30 frames a second on a real Galaxy A16. The cloud has no graphics card, so say plainly that it wasn't measured until someone ran it on the phone.
- Update the spec, write the log, save the picture beside the drawing for the owner.
- **Needs an owner's yes, every time:** the drawing, showing the character to players, merging to `main`, every upload to Google Play, and anything that costs money or needs an account.

## Mistakes we made, and how to spot them

| What you see | Why | What to do |
| --- | --- | --- |
| A doll beside the drawing | Built first, dressed later. Soft light, real skin, thin hairs | Start again from the drawing's angle. Flat colour, hard shade, ink |
| Alike from the drawing's angle, strange from the side | Only the traced side was looked at | Always look at the four sides before going on |
| Blurry on the phone though sharp on the computer | Too few dots drawn | Step 8: 2.5 when close |
| Plastic face up close | Skin colours blurred too much | Blur about 5, shapes of shade on top |
| Brown or skin-coloured stains in the hair or on the ear | The background or the neighbour was taken as its colour | Tighten `hair_ok`, `skin_ok`, and add the polygon |
| A strip of hair across the ear or the face | A lock that should pass behind starts in front | `base` moves the whole lock back. `lift` grows only from its root on. Find it with `hide=` in `shot.mjs` |
| A notch in the chin | The fitted jaw goes up and down | The jaw only rises from the chin to the ear. Look at the fitted numbers |
| Black patches on the side that isn't drawn | The colours didn't reach there | `fillout` fills the rest with the middle colour. Give the lock `both=1` to have it on both sides |
| Torn cloth or hair | The weights of a point don't add up to exactly 1 after rounding | `write` fixes it. Don't write weights another way |
| Collar, seam or strap floats in the game | It was lifted from the drawing's pose | Build it at rest: `flap`, `neck2`, `rail3` |
| A sleeve collapses at the elbow | One joint can't bend that far | The skeleton has two helpers in the elbow and one in the knee. Use `limb` |
| Swollen arms while running | The sleeve was gathered in the drawing's bent arm | A tighter sleeve for the game |
| Stripes along the side of a garment | The drawing was stretched around the edge | `spread` in `limb` and `wrap`, or a picture of ours |
| A dark smear beside the nose | The nose gets its own shade | The face is lit like a smooth ball. Keep it so |
| Crooked glasses, or anything that should be even | Each side was traced on the tilted drawing and laid on the skin | Take the middle of the two sides, build one side at rest and mirror it, as real thin bars. Then check that it still sits right at the angle of the drawing |
| Too low or too small at the back of the head, though the points are right | The picture was taken with the body's strong perspective | `look.py` shows the head from far away (`far=6`). Compare the head only so |
| Neck like a pole | The drawing stretches or tilts the neck, and its length went into the skeleton. Hair, hood and collar only hide it | `prop` with `neck` below 1. Judge it standing straight, running, from the side and with the head turned, never only at the angle of the drawing. From chin to collar about a quarter of the head |
| Dotted noise in the hair in motion | Lines thinner than a dot | Fade fine lines by distance, as the shader does |
| Everything looks fine in a test, wrong for the owner | A different page or size was checked | Open the exact thing you send, in both sizes |

## Leave it better

Use this on the next character, and when a step was missing, wrong or slow, fix it here in the same branch. One source: steps here, reasons and measurements in `docs/characters-3d.md`, decisions in the spec.
