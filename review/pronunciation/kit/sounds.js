// Every sound is one row, and a row can be corrected by itself.
// tongue: the line of its upper side from the tip to the root, nine points on the side view board (x goes back, y goes down; the upper front teeth end at 250,528; the ridge is near 300,464; the roof is 391).
// via: a shape the tongue passes on its way, when the movement itself is the lesson.
// jaw: how far it drops (radians). up / low: the edge of the upper lip, and of the lower one beside the jaw (cm). round 0-1, spread, press. velum 1: the way to the nose is closed. voice 1: the throat hums.
// touch: where the sound is made. hold, reach, sink: for the mouth opened wide, which part of the tongue keeps its place, how much of it, and how far it comes down so that it can be seen.
// cheek, back: where the camera stands and looks for the two views from within [x, y, z] in centimetres.
import { at } from "./mouth.js";
const row = (o) => ({ jaw: 0.05, up: 0.1, low: 0, round: 0, spread: 0, press: 0, bite: 0, velum: 1, voice: 0, groove: 0.25, narrow: 1, curl: 0, sides: 0, flat: 0, hold: 99, reach: 1.6, sink: 0, glow: 1, clear: 0, ...o, tongue: o.tongue.map(at), ...(o.via ? { via: o.via.map(at) } : {}), touch: [0, ...at(o.touch ?? [300, 500]).reverse()] });
export const SOUNDS = {
  rest: row({ sign: "רגוע", word: ["", "פה רגוע"], how: "הלשון שוכבת, והשיניים קצת פתוחות.", place: "", glow: 0, jaw: 0.07, up: 0.12, velum: 0.2,
    tongue: [[292, 540], [318, 518], [380, 492], [470, 478], [560, 488], [628, 530], [664, 610], [676, 690], [676, 760]], cheek: [[4.5, -0.9, -2.9], [0, -0.5, -3]], back: [[0, 1.35, -5.9], [0, 0.3, -1]] }),
  // Between two sounds, and before a sound is made again: the lips a little apart, the tongue lying down.
  easy: row({ sign: "", word: ["", ""], how: "", place: "", glow: 0, jaw: 0.03, up: 0.10, low: -0.02, velum: 0.6, clear: 1, free: 0.9,
    tongue: [[296, 552], [320, 532], [382, 510], [470, 498], [560, 508], [628, 546], [664, 618], [676, 690], [676, 760]] }),
  // Checked against real pictures (see comparison sheet 11): flat and low, its tip lightly between the teeth, no arch. Second round of the review: raised 1.5 mm, so that it touches the edge of the upper teeth.
  th: row({ sign: "th", word: ["th", "ink"], how: "הלשון שטוחה ורפויה, ורק הקצה נוגע קלות בשיניים.", place: "בין השיניים", jaw: 0.034, up: 0.18, low: -0.08, spread: 0.05, clear: 1, groove: 0.3, flat: 1,
    tongue: [[244, 526], [272, 525], [322, 526], [398, 526], [486, 531], [566, 549], [630, 592], [664, 668], [676, 760]], free: 0.9, thick: 0.72, narrow: 0.86, touch: [250, 530] }),
  // The th of this and mother: the same mouth, and the throat hums.
  dh: row({ sign: "th", word: ["th", "is"], how: "אותו פה בדיוק, והגרון מזמזם.", place: "בין השיניים, והגרון", jaw: 0.034, up: 0.18, low: -0.08, spread: 0.05, clear: 1, groove: 0.3, flat: 1, voice: 1, lit: "th",
    tongue: [[244, 526], [272, 525], [322, 526], [398, 526], [486, 531], [566, 549], [630, 592], [664, 668], [676, 760]], free: 0.9, thick: 0.72, narrow: 0.86, touch: [250, 530] }),
  // The s that is said with the tip down: the tip rests behind the lower front teeth, and the blade behind it comes up close to the ridge, with a groove along the middle.
  s: row({ sign: "s", word: ["s", "ink"], how: "קצה הלשון נח למטה, והשיניים סגורות.", place: "מעל הלשון, ליד הרכס", jaw: -0.016, up: 0.25, low: -0.27, spread: 0.35, clear: 1, groove: 0.95, curl: 0.3,
    tongue: [[300, 566], [299, 528], [314, 492], [346, 464], [404, 452], [486, 462], [570, 494], [636, 566], [674, 740]], free: 0.1, root: 0.9, thick: 0.8, touch: [318, 462] }),
  // The other s, with the tip up. Right as well: in the study of twenty American speakers twelve said it so.
  sUp: row({ sign: "s", word: ["s", "ink"], how: "קצה הלשון למעלה, ליד הרכס.", place: "ליד הרכס", jaw: 0.012, up: 0.24, low: -0.20, spread: 0.35, clear: 1, groove: 0.95, curl: 0.7,
    tongue: [[292, 494], [312, 476], [346, 470], [400, 468], [486, 474], [570, 502], [636, 570], [668, 650], [676, 750]], touch: [300, 470] }),
  sh: row({ sign: "sh", word: ["sh", "ip"], how: "הלשון קרובה לחיך, קצת אחרי הרכס. השפתיים בעיגול.", place: "אחרי הרכס", jaw: 0.02, up: 0.28, low: -0.22, round: 0.62, clear: 1, curl: 0.5, groove: 0.3,
    tongue: [[324, 536], [325, 500], [336, 466], [362, 436], [418, 420], [492, 428], [574, 466], [640, 546], [676, 740]], free: 0.2, root: 1.1, thick: 0.9, touch: [350, 430] }),
  // The tip as the page "the mistake comes alive" has it: round, and with a hollow under it that is seen through the cheek.
  r: row({ sign: "r", word: ["r", "ed"], how: "הקצה עולה, מתעגל אחורה ולא נוגע בכלום.", place: "כאן, בלי לגעת", jaw: 0.055, up: 0.24, low: -0.16, round: 0.5, voice: 1, clear: 1, curl: 0.25, groove: 0.3, free: 2.5, root: 1.5, thick: 0.9, blunt: 1,
    via: [[306, 520], [322, 508], [352, 504], [402, 504], [490, 506], [575, 516], [638, 562], [676, 650], [684, 750]],
    tongue: [[362, 436], [352, 452], [366, 480], [420, 496], [494, 494], [574, 510], [640, 558], [682, 650], [684, 750]], touch: [352, 410] }),
  // --- the first group after the corrections. The vowels follow the openness measured by MRI along the mouth and the throat (Story 2008, Table I, one American speaker), put into our own mouth by fit/area.py; p, t, k and ee also follow outlines drawn on MRI (Sorensen 2019, Figure 1).
  ee: row({ sign: "ee", word: ["ee", ""], how: "הלשון גבוהה וקדימה, קרוב מאוד לחיך, והגרון מאחוריה פתוח.", place: "ליד החיך", jaw: 0.03, up: 0.42, low: -0.16, spread: 1.0, smile: 1, voice: 1, clear: 1, groove: 0.12,
    tongue: [[316, 566], [312, 526], [328, 478], [366, 430], [444, 408], [540, 426], [604, 490], [632, 592], [648, 720]], free: 0.3, root: 1.0, thick: 0.85, touch: [410, 404] }),
  // Second round of the review: in i, e, a, h and y the tip rests behind the lower front teeth (it stood about 4 mm behind them), and it is narrower there.
  i: row({ sign: "i", word: ["i", ""], how: "הלשון קצת יותר נמוכה ורפויה, והחלק האחורי שלה זז מעט אחורה.", place: "מתחת לחיך", jaw: 0.055, up: 0.34, low: -0.18, spread: 0.25, voice: 1, clear: 1,
    tongue: [[296, 580], [298, 542], [326, 501], [378, 463], [450, 440], [548, 454], [624, 524], [666, 630], [680, 740]], free: 0.4, root: 1.1, narrow: 0.72, thick: 0.85, touch: [440, 420] }),
  e: row({ sign: "e", word: ["e", ""], how: "הלסת יורדת קצת, והלשון באמצע הגובה.", place: "באמצע הפה", jaw: 0.10, up: 0.40, low: -0.14, spread: 0.3, voice: 1, clear: 1,
    tongue: [[308, 604], [311, 568], [341, 528], [392, 493], [462, 470], [550, 466], [626, 508], [670, 606], [694, 740]], free: 0.4, root: 1.1, narrow: 0.72, thick: 0.85, touch: [470, 440] }),
  u: row({ sign: "u", word: ["u", ""], how: "הלשון נמוכה ורחוקה מהשיניים, וגבה הכי קרוב לגרון.", place: "בגרון", jaw: 0.12, up: 0.40, low: -0.12, spread: 0, voice: 1, clear: 1,
    tongue: [[352, 622], [344, 584], [368, 560], [430, 556], [510, 542], [590, 502], [668, 522], [721, 592], [728, 740]], free: 0.4, root: 1.1, thick: 0.85, touch: [724, 640] }),
  a: row({ sign: "a", word: ["a", ""], how: "הלסת יורדת עוד, החלק הקדמי של הלשון נמוך, והחלק האחורי קרוב לגרון.", place: "בגרון", jaw: 0.17, up: 0.50, low: -0.10, spread: 0.4, voice: 1, clear: 1,
    tongue: [[327, 648], [328, 612], [360, 568], [408, 518], [472, 476], [556, 460], [634, 500], [698, 600], [718, 740]], free: 0.4, root: 1.1, narrow: 0.72, thick: 0.85, touch: [712, 620] }),
  p: row({ sign: "p", word: ["p", ""], how: "השפתיים נסגרות ועוצרות את האוויר.", place: "השפתיים", jaw: 0.035, up: -0.14, low: 0.37, press: 0.8, clear: 1, glow: 0.12,
    tongue: [[308, 580], [308, 546], [336, 512], [388, 486], [462, 474], [550, 478], [624, 520], [666, 620], [684, 740]], free: 0.4, root: 1.1, thick: 0.85, touch: [205, 536] }),
  t: row({ sign: "t", word: ["t", ""], how: "קצה הלשון נוגע מאחורי השיניים ועוצר את האוויר.", place: "הרכס", jaw: 0.03, up: 0.32, low: -0.18, curl: 0.4, clear: 1,
    tongue: [[289, 496], [298, 468], [326, 458], [386, 446], [462, 440], [552, 456], [634, 514], [682, 620], [694, 740]], free: 0.7, root: 1.3, thick: 0.9, touch: [296, 470] }),
  n: row({ sign: "n", word: ["n", ""], how: "הקצה באותו מקום של t, אבל האוויר יוצא מהאף.", place: "הרכס, והאף", jaw: 0.04, up: 0.32, low: -0.16, curl: 0.4, velum: 0, voice: 1, clear: 1,
    tongue: [[289, 496], [298, 468], [326, 460], [386, 454], [462, 452], [550, 470], [628, 528], [674, 636], [688, 745]], free: 0.7, root: 1.3, thick: 0.9, touch: [296, 470] }),
  k: row({ sign: "k", word: ["k", ""], how: "החלק האחורי של הלשון נצמד לחיך, והקצה נשאר למטה.", place: "החיך, מאחור", jaw: 0.07, up: 0.36, low: -0.15, clear: 1,
    tongue: [[334, 606], [338, 564], [372, 516], [430, 454], [500, 405], [568, 392], [640, 416], [700, 492], [722, 645]], free: 0.4, root: 1.1, thick: 0.85, touch: [560, 394] }),
  // --- the second group. The vowels from the same measurements (Story 2008). lit: whose light it borrows.
  o: row({ sign: "o", word: ["o", ""], how: "הפה פתוח, הלשון נמוכה ורחוקה אחורה, קרוב לגרון.", place: "בגרון", jaw: 0.16, up: 0.46, low: -0.10, round: 0.1, spread: 0, voice: 1, clear: 1,
    tongue: [[366, 664], [358, 628], [382, 604], [440, 597], [512, 574], [586, 521], [672, 534], [722, 606], [732, 740]], free: 0.4, root: 1.1, thick: 0.85, touch: [728, 650] }),
  oa: row({ sign: "oa", word: ["oa", ""], how: "השפתיים מתעגלות, וגב הלשון עולה מאחור.", place: "מאחור", jaw: 0.07, up: 0.22, low: -0.16, round: 0.75, spread: 0, voice: 1, clear: 1, lit: "ook",
    tongue: [[380, 640], [376, 606], [404, 578], [452, 530], [514, 474], [582, 438], [656, 470], [712, 565], [718, 740]], free: 0.4, root: 1.1, thick: 0.85, touch: [676, 450] }),
  ook: row({ sign: "oo", word: ["oo", "k"], how: "השפתיים קצת מעוגלות ורפויות, והלשון מאחור.", place: "מאחור", jaw: 0.055, up: 0.24, low: -0.16, round: 0.55, spread: 0, voice: 1, clear: 1,
    tongue: [[378, 628], [374, 594], [400, 566], [450, 526], [512, 484], [586, 445], [660, 470], [714, 560], [710, 740]], free: 0.4, root: 1.1, thick: 0.85, touch: [676, 455] }),
  oo: row({ sign: "oo", word: ["oo", ""], how: "השפתיים מתעגלות לחור קטן, וגב הלשון גבוה מאחור.", place: "ליד החיך, מאחור", jaw: 0.035, up: 0.16, low: -0.12, round: 1, spread: 0, voice: 1, clear: 1,
    tongue: [[372, 604], [366, 568], [390, 540], [444, 500], [510, 453], [590, 428], [658, 452], [680, 540], [670, 740]], free: 0.4, root: 1.1, thick: 0.85, touch: [620, 412] }),
  // The lips make w, with the tongue of the long oo.
  w: row({ sign: "w", word: ["w", ""], how: "השפתיים נסגרות כמעט לגמרי לעיגול קטן, והשיניים לא נוגעות בהן.", place: "השפתיים", jaw: 0.03, up: 0.08, low: -0.05, round: 1, spread: 0, voice: 1, clear: 1, glow: 0.12, lit: "oo",
    tongue: [[366, 600], [360, 562], [386, 532], [442, 492], [510, 446], [590, 421], [660, 447], [684, 540], [672, 740]], free: 0.4, root: 1.1, thick: 0.85, touch: [620, 412] }),
  // The lower lip at the edge of the upper teeth (Kim 2011, Figure 5, f between two a). Second round of the review: the lip is drawn in and up until its inner edge touches the teeth, and the tongue lies low.
  v: row({ sign: "v", word: ["v", ""], how: "השפה התחתונה נוגעת קלות בשיניים העליונות.", place: "השיניים והשפה", jaw: 0.055, up: 0.33, low: 0.70, bite: 2.0, press: 0, voice: 1, clear: 1, glow: 0.12,
    tongue: [[302, 574], [310, 548], [348, 530], [410, 521], [486, 518], [566, 524], [634, 558], [672, 634], [684, 745]], free: 0.5, root: 1.1, thick: 0.85, touch: [240, 528] }),
  m: row({ sign: "m", word: ["m", ""], how: "השפתיים סגורות, והאוויר יוצא מהאף.", place: "השפתיים, והאף", jaw: 0.035, up: -0.14, low: 0.37, press: 0.8, velum: 0, voice: 1, clear: 1, glow: 0.12, lit: "p",
    tongue: [[308, 580], [308, 546], [336, 512], [388, 486], [462, 474], [550, 478], [624, 520], [666, 620], [684, 740]], free: 0.4, root: 1.1, thick: 0.85, touch: [205, 536] }),
  // The tip stays at the ridge, and the air goes round it, over the sides. Built from what articles say, without a picture beside it yet.
  l: row({ sign: "l", word: ["l", ""], how: "הקצה נשאר על הרכס, והאוויר עובר מהצדדים.", place: "הרכס", jaw: 0.06, up: 0.34, low: -0.16, curl: -0.5, groove: 0, voice: 1, clear: 1,
    tongue: [[290, 497], [298, 468], [324, 466], [380, 492], [462, 506], [550, 496], [634, 522], [690, 610], [704, 745]], free: 1.3, root: 1.3, thick: 0.9, touch: [296, 470] }),
  ng: row({ sign: "ng", word: ["", "ng"], how: "החלק האחורי נצמד לחיך כמו ב-k, והאוויר יוצא מהאף.", place: "החיך מאחור, והאף", jaw: 0.055, up: 0.34, low: -0.15, velum: 0, voice: 1, clear: 1, lit: "k",
    tongue: [[330, 600], [333, 560], [366, 514], [428, 456], [500, 408], [572, 393], [644, 414], [702, 492], [722, 645]], free: 0.4, root: 1.1, thick: 0.85, touch: [590, 394] }),
  // --- the third group. f is v without the hum, z is s with it (Kim 2011 took the pairs together).
  f: row({ sign: "f", word: ["f", ""], how: "השפה התחתונה נוגעת קלות בשיניים, והגרון שקט.", place: "השיניים והשפה", jaw: 0.055, up: 0.33, low: 0.70, bite: 2.0, press: 0, clear: 1, glow: 0.12, lit: "v",
    tongue: [[302, 574], [310, 548], [348, 530], [410, 521], [486, 518], [566, 524], [634, 558], [672, 634], [684, 745]], free: 0.5, root: 1.1, thick: 0.85, touch: [240, 528] }),
  z: row({ sign: "z", word: ["z", ""], how: "אותו פה כמו s, והגרון מזמזם.", place: "מעל הלשון, ליד הרכס, והגרון", jaw: -0.016, up: 0.25, low: -0.27, spread: 0.35, voice: 1, clear: 1, groove: 0.95, curl: 0.3, lit: "s",
    tongue: [[300, 566], [299, 528], [314, 492], [346, 464], [404, 452], [486, 462], [570, 494], [636, 566], [674, 740]], free: 0.1, root: 0.9, thick: 0.8, touch: [318, 462] }),
  // The mouth is already that of the vowel that comes next (here the a of hat), and the breath is heard from the throat.
  h: row({ sign: "h", word: ["h", ""], how: "הפה כבר מוכן לצליל הבא, ורק נשיפה יוצאת מהגרון.", place: "בגרון", jaw: 0.15, up: 0.46, low: -0.10, spread: 0.35, clear: 1, lit: "a",
    tongue: [[327, 648], [328, 612], [360, 568], [408, 518], [472, 476], [556, 460], [634, 500], [698, 600], [718, 740]], free: 0.4, root: 1.1, narrow: 0.72, thick: 0.85, touch: [722, 740] }),
  // First the tongue closes, further back than t and with more of it (seven English speakers, measured on a plate at the roof of the mouth), and then it opens into sh.
  ch: row({ sign: "ch", word: ["ch", ""], how: "הלשון נצמדת אחרי הרכס, ונפתחת לתוך sh.", place: "אחרי הרכס", jaw: 0.02, up: 0.28, low: -0.22, round: 0.55, clear: 1, curl: 0.5, groove: 0, lit: "sh",
    tongue: [[316, 530], [312, 492], [318, 458], [346, 424], [404, 404], [488, 418], [574, 462], [640, 546], [676, 740]], free: 0.2, root: 1.1, thick: 0.9, touch: [330, 440] }),
  j: row({ sign: "j", word: ["j", ""], how: "אותה תנועה כמו ch, והגרון מזמזם.", place: "אחרי הרכס, והגרון", jaw: 0.02, up: 0.28, low: -0.22, round: 0.55, voice: 1, clear: 1, curl: 0.5, groove: 0, lit: "sh",
    tongue: [[316, 530], [312, 492], [318, 458], [346, 424], [404, 404], [488, 418], [574, 462], [640, 546], [676, 740]], free: 0.2, root: 1.1, thick: 0.9, touch: [330, 440] }),
  // What j opens into: sh with the hum.
  zh: row({ sign: "j", word: ["j", ""], how: "", place: "אחרי הרכס", jaw: 0.02, up: 0.28, low: -0.22, round: 0.62, voice: 1, clear: 1, curl: 0.5, groove: 0.3, lit: "sh",
    tongue: [[324, 536], [325, 500], [336, 466], [362, 436], [418, 420], [492, 428], [574, 466], [640, 546], [676, 740]], free: 0.2, root: 1.1, thick: 0.9, touch: [350, 430] }),
  // The tongue of ee, a little closer still to the roof, and never touching it. The lips don't smile: they are on their way to the vowel.
  y: row({ sign: "y", word: ["y", ""], how: "הלשון עולה כמעט עד החיך, לא נוגעת, וגולשת מיד הלאה.", place: "ליד החיך", jaw: 0.035, up: 0.34, low: -0.16, spread: 0.35, voice: 1, clear: 1, lit: "ee",
    tongue: [[296, 570], [298, 526], [320, 474], [364, 424], [444, 401], [540, 419], [604, 487], [632, 592], [648, 720]], free: 0.3, root: 1.0, narrow: 0.72, thick: 0.85, touch: [430, 396] }),
  resh: row({ sign: "ר", word: ["ר", " בעברית"], how: "כאן הלשון עולה מאחור, ליד הענבל, והקצה למטה.", place: "ליד הענבל", jaw: 0.08, up: 0.25, low: -0.1, voice: 1,
    tongue: [[304, 590], [336, 566], [400, 538], [480, 506], [560, 470], [632, 442], [690, 448], [726, 510], [722, 680]], touch: [690, 430], hold: 5.5, reach: 1.5, cheek: [[4.1, -1.7, -4.2], [0, 0.6, -5.4]], back: [[0, 0.5, -0.75], [0, 0.4, -6]] }),
  // The o of coat and goat, as the game has it today: first half round, then rounder. Drafts that nobody measured. tu: a t with the lips still round. g: k with the hum.
  oc: row({ sign: "oa", word: ["oa", ""], how: "", place: "", jaw: 0.1, up: 0.4, low: -0.18, round: 0.55, voice: 1, clear: 1, lit: "ook", free: 1.5, root: 1.5, thick: 1, tongue: [[324, 614], [356, 586], [412, 552], [484, 510], [560, 474], [628, 468], [680, 508], [704, 600], [704, 750]], touch: [620, 468] }),
  uc: row({ sign: "oa", word: ["oa", ""], how: "", place: "", jaw: 0.045, up: 0.32, low: -0.18, round: 0.92, voice: 1, clear: 1, lit: "oo", free: 1.5, root: 1.5, thick: 1, tongue: [[320, 590], [352, 562], [412, 524], [484, 476], [558, 438], [624, 434], [676, 474], [698, 576], [700, 742]], touch: [616, 434] }),
  tu: row({ sign: "t", word: ["t", ""], how: "", place: "", jaw: 0.03, up: 0.32, low: -0.18, round: 0.6, curl: 0.4, clear: 1, lit: "t", free: 0.7, root: 1.3, thick: 0.9, tongue: [[289, 496], [298, 468], [326, 458], [386, 446], [462, 440], [552, 456], [634, 514], [682, 620], [694, 740]], touch: [296, 470] }),
  g: row({ sign: "g", word: ["g", ""], how: "", place: "", jaw: 0.07, up: 0.36, low: -0.15, voice: 1, clear: 1, lit: "k", free: 0.4, root: 1.1, thick: 0.85, tongue: [[334, 606], [338, 564], [372, 516], [430, 454], [500, 405], [568, 392], [640, 416], [700, 492], [722, 645]], touch: [560, 394] }),
};
export const ORDER = ["rest", "th", "s", "sUp", "sh", "r", "ee", "i", "e", "a", "p", "t", "n", "k", "resh"];
