// A word is a movement: which position the mouth is in at every moment of the recording, and what to look at in every stage.
// keys: [second in the recording, position]. Between two keys the mouth moves. Before 0 the mouth gets ready.
// stages: from: when it starts, slow: how long it lasts when one looks slowly (burst: its first moment stays as fast as it is), on: which letters [from, how many], say: what happens, air 0-1, nose: the air goes out through the nose, hit: something touches.
// Built on say.js of the page "the mistake comes alive": the same recordings and the same times.
const mix = (a, b, q) => [[a, q], [b, 1 - q]]; const one = (k) => [[k, 1]];
export const AT = { rest: one("easy"), puff: mix("p", "easy", 0.3), to: mix("t", "e", 0.45), rr: one("r0"), out: mix("ee", "r0", 0.5), go: mix("k", "e", 0.55), jo: mix("zh", "e", 0.5) };
export const WORDS = {
  sheep: { parts: ["sh", "ee", "p"], end: 0.52, keys: [[-0.4, "rest"], [-0.05, "sh"], [0.1, "sh"], [0.165, "ee"], [0.3, "ee"], [0.345, "p"], [0.43, "p"], [0.485, "puff"], [0.72, "rest"]], stages: [
    { from: -0.2, slow: 1.4, on: 0, say: "השיניים סגורות, והאוויר עובר בתעלה רחבה.", air: 1 }, { from: 0.155, slow: 2.1, on: 1, say: "השפתיים נמתחות כמו בחיוך, והלשון גבוהה וקדימה.", air: 0.45, key: 1 },
    { from: 0.33, slow: 0.8, on: 2, say: "השפתיים נסגרות ועוצרות את האוויר.", air: 0, hit: 1 }, { from: 0.432, slow: 0.7, burst: 1, on: 2, say: "ונפתחות שוב.", air: 0.8 }] },
  ship: { parts: ["sh", "i", "p"], end: 0.5, keys: [[-0.4, "rest"], [-0.05, "sh"], [0.11, "sh"], [0.18, "i"], [0.25, "i"], [0.315, "p"], [0.405, "p"], [0.46, "puff"], [0.7, "rest"]], stages: [
    { from: -0.2, slow: 1.4, on: 0, say: "השיניים כמעט סגורות, והאוויר עובר בתעלה רחבה.", air: 1 }, { from: 0.145, slow: 1.6, on: 1, say: "הלשון קצת נמוכה יותר, וגבה זז אחורה.", air: 0.45, key: 1 },
    { from: 0.31, slow: 0.8, on: 2, say: "השפתיים נסגרות ועוצרות את האוויר.", air: 0, hit: 1 }, { from: 0.406, slow: 0.7, burst: 1, on: 2, say: "ונפתחות שוב.", air: 0.8 }] },
  // after the r the tip comes down and lies still, and the body of the tongue is high and forward: it doesn't roll again, and doesn't touch the teeth
  three: { parts: ["th", "r", "ee"], end: 0.57, keys: [[-0.4, "rest"], [-0.04, "th"], [0.06, "th"], [0.11, "rr"], [0.165, "r"], [0.205, "r"], [0.245, "out"], [0.29, "ee"], [0.6, "ee"], [0.9, "rest"]], stages: [
    { from: -0.2, slow: 1.5, on: 0, say: "הקצה נוגע קלות בשיניים ויוצא טיפה.", air: 1, hit: 1 }, { from: 0.095, slow: 1.3, on: 1, say: "הקצה מתעגל למעלה ואחורה, ולא נוגע בכלום.", air: 0.5, key: 1 },
    { from: 0.225, slow: 2.0, on: 2, say: "הקצה יורד ונח, והשפתיים נמתחות כמו בחיוך.", air: 0.45 }] },
  pen: { parts: ["p", "e", "n"], end: 0.54, keys: [[-0.5, "rest"], [-0.16, "p"], [0.012, "p"], [0.085, "e"], [0.27, "e"], [0.34, "n"], [0.53, "n"], [0.78, "rest"]], stages: [
    { from: -0.3, slow: 1.1, on: 0, say: "השפתיים סגורות, והאוויר מחכה מאחוריהן.", air: 0, hit: 1 }, { from: 0.012, slow: 0.8, burst: 1, on: 0, say: "השפתיים נפתחות, והאוויר פורץ.", air: 1 },
    { from: 0.1, slow: 1.9, on: 1, say: "הלסת יורדת קצת, והלשון באמצע הגובה.", air: 0.45, key: 1 }, { from: 0.325, slow: 1.3, on: 2, say: "הקצה נוגע מאחורי השיניים, והאוויר יוצא מהאף.", air: 0.7, nose: 1, hit: 1 }] },
  pan: { parts: ["p", "a", "n"], end: 0.59, keys: [[-0.5, "rest"], [-0.16, "p"], [0.015, "p"], [0.09, "a"], [0.34, "a"], [0.415, "n"], [0.58, "n"], [0.84, "rest"]], stages: [
    { from: -0.3, slow: 1.1, on: 0, say: "השפתיים סגורות, והאוויר מחכה מאחוריהן.", air: 0, hit: 1 }, { from: 0.015, slow: 0.8, burst: 1, on: 0, say: "השפתיים נפתחות, והאוויר פורץ.", air: 1 },
    { from: 0.085, slow: 1.9, on: 1, say: "הלסת יורדת עוד, והלשון נמוכה מלפנים וקרובה לגרון מאחור.", air: 0.45, key: 1 }, { from: 0.405, slow: 1.3, on: 2, say: "הקצה נוגע מאחורי השיניים, והאוויר יוצא מהאף.", air: 0.7, nose: 1, hit: 1 }] },
  cat: { parts: ["c", "a", "t"], end: 0.5, keys: [[-0.45, "rest"], [-0.12, "k"], [0.02, "k"], [0.095, "a"], [0.24, "a"], [0.335, "t"], [0.398, "t"], [0.45, "to"], [0.74, "rest"]], stages: [
    { from: -0.25, slow: 1.2, on: 0, say: "גב הלשון נצמד לחיך, והאוויר מחכה.", air: 0, hit: 1 }, { from: 0.022, slow: 0.9, burst: 1, on: 0, say: "הלשון נפתחת, והאוויר פורץ.", air: 1 },
    { from: 0.09, slow: 1.8, on: 1, say: "הלסת יורדת, והלשון נמוכה מלפנים.", air: 0.45, key: 1 }, { from: 0.32, slow: 0.9, on: 2, say: "הקצה עוצר את האוויר מאחורי השיניים.", air: 0, hit: 1 }, { from: 0.4, slow: 0.7, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
  beg: { parts: ["b", "e", "g"], end: 0.64, keys: [[-0.5, "rest"], [-0.16, "p"], [0.01, "p"], [0.085, "e"], [0.310, "e"], [0.440, "k"], [0.500, "k"], [0.555, "go"], [0.91, "rest"]], stages: [
    { from: -0.3, slow: 1.1, on: 0, say: "השפתיים סגורות.", air: 0, hit: 1 }, { from: 0.01, slow: 0.5, burst: 1, on: 0, say: "השפתיים נפתחות.", air: 0.9 },
    { from: 0.085, slow: 2.3, on: 1, say: "הלשון קדימה, והגרון רחב.", air: 0.75, key: 1 }, { from: 0.410, slow: 0.9, on: 2, say: "גב הלשון נצמד לחיך ועוצר את האוויר.", air: 0, hit: 1 }, { from: 0.500, slow: 0.7, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.7 }] },
  bag: { parts: ["b", "a", "g"], end: 0.63, keys: [[-0.5, "rest"], [-0.16, "p"], [0.01, "p"], [0.085, "a"], [0.340, "a"], [0.470, "k"], [0.530, "k"], [0.585, "go"], [0.90, "rest"]], stages: [
    { from: -0.3, slow: 1.1, on: 0, say: "השפתיים סגורות.", air: 0, hit: 1 }, { from: 0.01, slow: 0.5, burst: 1, on: 0, say: "השפתיים נפתחות.", air: 0.9 },
    { from: 0.085, slow: 2.3, on: 1, say: "הלסת הכי נמוכה, והגרון צר יותר.", air: 0.75, key: 1 }, { from: 0.440, slow: 0.9, on: 2, say: "גב הלשון נצמד לחיך ועוצר את האוויר.", air: 0, hit: 1 }, { from: 0.530, slow: 0.7, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.7 }] },
  bug: { parts: ["b", "u", "g"], end: 0.59, keys: [[-0.5, "rest"], [-0.16, "p"], [0.01, "p"], [0.085, "u"], [0.260, "u"], [0.390, "k"], [0.450, "k"], [0.505, "go"], [0.86, "rest"]], stages: [
    { from: -0.3, slow: 1.1, on: 0, say: "השפתיים סגורות.", air: 0, hit: 1 }, { from: 0.01, slow: 0.5, burst: 1, on: 0, say: "השפתיים נפתחות.", air: 0.9 },
    { from: 0.085, slow: 2.3, on: 1, say: "הלשון נמוכה מלפנים, והגרון הכי צר.", air: 0.75, key: 1 }, { from: 0.360, slow: 0.9, on: 2, say: "גב הלשון נצמד לחיך ועוצר את האוויר.", air: 0, hit: 1 }, { from: 0.450, slow: 0.7, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.7 }] },
  pool: { stand: "throat", parts: ["p", "oo", "l"], end: 0.55, keys: [[-0.5, "rest"], [-0.16, "p"], [0.012, "p"], [0.09, "oo"], [0.24, "oo"], [0.34, "l"], [0.53, "l"], [0.8, "rest"]], stages: [
    { from: -0.3, slow: 1.0, on: 0, say: "השפתיים סגורות, והאוויר מחכה מאחוריהן.", air: 0, hit: 1 }, { from: 0.012, slow: 0.7, burst: 1, on: 0, say: "השפתיים נפתחות, והאוויר פורץ.", air: 1 },
    { from: 0.1, slow: 2.1, on: 1, say: "השפתיים בעיגול קטן, וגב הלשון גבוה מאחור.", air: 0.6, key: 1 }, { from: 0.31, slow: 1.2, on: 2, say: "הקצה עולה ונשאר על הרכס, והאוויר עובר מהצדדים.", air: 0.5, hit: 1 }] },
  pull: { stand: "throat", parts: ["p", "u", "ll"], end: 0.53, keys: [[-0.5, "rest"], [-0.16, "p"], [0.012, "p"], [0.09, "ook"], [0.21, "ook"], [0.3, "l"], [0.51, "l"], [0.78, "rest"]], stages: [
    { from: -0.3, slow: 1.0, on: 0, say: "השפתיים סגורות, והאוויר מחכה מאחוריהן.", air: 0, hit: 1 }, { from: 0.012, slow: 0.7, burst: 1, on: 0, say: "השפתיים נפתחות, והאוויר פורץ.", air: 1 },
    { from: 0.1, slow: 1.5, on: 1, say: "השפתיים רפויות יותר, והלשון קצת נמוכה יותר.", air: 0.6, key: 1 }, { from: 0.27, slow: 1.2, on: 2, say: "הקצה עולה ונשאר על הרכס, והאוויר עובר מהצדדים.", air: 0.5, hit: 1 }] },
  think: { stand: "throat", parts: ["th", "i", "nk"], end: 0.64, keys: [[-0.4, "rest"], [-0.05, "th"], [0.15, "th"], [0.235, "i"], [0.3, "i"], [0.355, "ng"], [0.49, "ng"], [0.5, "k"], [0.545, "k"], [0.6, "go"], [0.9, "rest"]], stages: [
    { from: -0.15, slow: 1.9, on: 0, say: "הקצה בין השיניים, והאוויר עובר. הגרון שקט.", air: 1, hit: 1, key: 1 }, { from: 0.2, slow: 1.3, on: 1, say: "הלשון עולה, והגרון מתחיל לזמזם.", air: 0.6 },
    { from: 0.34, slow: 1.1, on: 2, say: "גב הלשון נצמד לחיך, והאוויר יוצא מהאף.", air: 0.6, nose: 1, hit: 1 }, { from: 0.5, slow: 0.4, on: 2, say: "הוא עוצר הכול לרגע.", air: 0 }, { from: 0.546, slow: 0.7, burst: 1, on: 2, say: "ומשחרר את האוויר.", air: 0.9 }] },
  this: { stand: "throat", parts: ["th", "i", "s"], end: 0.6, keys: [[-0.4, "rest"], [-0.05, "dh"], [0.06, "dh"], [0.125, "i"], [0.25, "i"], [0.35, "s"], [0.6, "s"], [0.86, "rest"]], stages: [
    { from: -0.15, slow: 1.9, on: 0, say: "אותו פה בדיוק, אבל הגרון מזמזם.", air: 0.8, hit: 1, key: 1 }, { from: 0.095, slow: 1.5, on: 1, say: "הלשון עולה, והגרון ממשיך לזמזם.", air: 0.6 },
    { from: 0.32, slow: 1.5, on: 2, say: "השיניים נסגרות, והגרון שותק.", air: 1 }] },
  win: { stand: "throat", parts: ["w", "i", "n"], end: 0.5, keys: [[-0.4, "rest"], [-0.05, "w"], [0.045, "w"], [0.14, "i"], [0.24, "i"], [0.33, "n"], [0.49, "n"], [0.76, "rest"]], stages: [
    { from: -0.15, slow: 1.4, on: 0, say: "השפתיים מתעגלות כמעט עד הסוף, ולא נוגעות בשיניים.", air: 0.7 }, { from: 0.09, slow: 1.4, on: 1, say: "הן נפתחות, והלשון קצת מתחת לחיך.", air: 0.5 },
    { from: 0.3, slow: 1.9, on: 2, say: "קצה הלשון סוגר מלפנים, והאוויר יוצא מהאף.", air: 0.7, nose: 1, hit: 1, key: 1 }] },
  wing: { stand: "throat", parts: ["w", "i", "ng"], end: 0.53, keys: [[-0.4, "rest"], [-0.05, "w"], [0.045, "w"], [0.14, "i"], [0.25, "i"], [0.35, "ng"], [0.52, "ng"], [0.79, "rest"]], stages: [
    { from: -0.15, slow: 1.4, on: 0, say: "השפתיים מתעגלות כמעט עד הסוף, ולא נוגעות בשיניים.", air: 0.7 }, { from: 0.09, slow: 1.4, on: 1, say: "הן נפתחות, והלשון קצת מתחת לחיך.", air: 0.5 },
    { from: 0.32, slow: 1.9, on: 2, say: "גב הלשון סוגר מאחור, הקצה נשאר למטה, והאוויר יוצא מהאף.", air: 0.7, nose: 1, hit: 1, key: 1 }] },
  vet: { parts: ["v", "e", "t"], end: 0.56, keys: [[-0.4, "rest"], [-0.05, "v"], [0.14, "v"], [0.21, "e"], [0.35, "e"], [0.42, "t"], [0.56, "t"], [0.61, "to"], [0.88, "rest"]], stages: [
    { from: -0.15, slow: 1.7, on: 0, say: "השפה התחתונה נוגעת קלות בשיניים העליונות, והאוויר רוטט ביניהן.", air: 0.7, hit: 1 }, { from: 0.175, slow: 1.6, on: 1, say: "הלסת יורדת קצת, והלשון באמצע הגובה.", air: 0.5 },
    { from: 0.41, slow: 0.9, on: 2, say: "הקצה עוצר את האוויר מאחורי השיניים.", air: 0, hit: 1 }, { from: 0.555, slow: 0.6, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
  wet: { parts: ["w", "e", "t"], end: 0.49, keys: [[-0.4, "rest"], [-0.05, "w"], [0.05, "w"], [0.17, "e"], [0.34, "e"], [0.41, "t"], [0.485, "t"], [0.53, "to"], [0.8, "rest"]], stages: [
    { from: -0.15, slow: 1.7, on: 0, say: "השפתיים מתעגלות כמעט עד הסוף, ולא נוגעות בשיניים.", air: 0.7, key: 1 }, { from: 0.11, slow: 1.6, on: 1, say: "הן נפתחות, והלשון באמצע הגובה.", air: 0.5 },
    { from: 0.4, slow: 0.9, on: 2, say: "הקצה עוצר את האוויר מאחורי השיניים.", air: 0, hit: 1 }, { from: 0.482, slow: 0.6, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
  light: { parts: ["l", "igh", "t"], end: 0.46, keys: [[-0.4, "rest"], [-0.08, "l"], [0.05, "l"], [0.13, "o"], [0.17, "o"], [0.3, "i"], [0.37, "t"], [0.455, "t"], [0.5, "to"], [0.77, "rest"]], stages: [
    { from: -0.15, slow: 1.7, on: 0, say: "הקצה נוגע ברכס ונשאר שם, והאוויר עובר מהצדדים.", air: 0.6, hit: 1 }, { from: 0.075, slow: 2.0, on: 1, say: "הפה נפתח, ואז הלשון עולה קדימה.", air: 0.5 },
    { from: 0.36, slow: 0.8, on: 2, say: "הקצה עוצר את האוויר מאחורי השיניים.", air: 0, hit: 1 }, { from: 0.452, slow: 0.6, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
  right: { parts: ["r", "igh", "t"], end: 0.49, keys: [[-0.45, "rest"], [-0.2, "rr"], [-0.06, "r"], [0.06, "r"], [0.16, "o"], [0.2, "o"], [0.34, "i"], [0.415, "t"], [0.485, "t"], [0.53, "to"], [0.8, "rest"]], stages: [
    { from: -0.15, slow: 1.7, on: 0, say: "הקצה מתעגל למעלה ואחורה, ולא נוגע בכלום.", air: 0.6, key: 1 }, { from: 0.1, slow: 2.0, on: 1, say: "הפה נפתח, ואז הלשון עולה קדימה.", air: 0.5 },
    { from: 0.405, slow: 0.8, on: 2, say: "הקצה עוצר את האוויר מאחורי השיניים.", air: 0, hit: 1 }, { from: 0.482, slow: 0.6, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
  fan: { stand: "throat", parts: ["f", "a", "n"], end: 0.61, keys: [[-0.4, "rest"], [-0.05, "f"], [0.13, "f"], [0.21, "a"], [0.36, "a"], [0.44, "n"], [0.6, "n"], [0.86, "rest"]], stages: [
    { from: -0.15, slow: 1.9, on: 0, say: "השפה נוגעת בשיניים, והאוויר עובר ביניהן. הגרון שקט.", air: 1, hit: 1, key: 1 }, { from: 0.165, slow: 1.6, on: 1, say: "הלסת יורדת, והגרון מתחיל לזמזם.", air: 0.6 },
    { from: 0.42, slow: 1.2, on: 2, say: "הקצה נוגע מאחורי השיניים, והאוויר יוצא מהאף.", air: 0.7, nose: 1, hit: 1 }] },
  van: { stand: "throat", parts: ["v", "a", "n"], end: 0.56, keys: [[-0.4, "rest"], [-0.05, "v"], [0.08, "v"], [0.16, "a"], [0.3, "a"], [0.38, "n"], [0.55, "n"], [0.81, "rest"]], stages: [
    { from: -0.15, slow: 1.9, on: 0, say: "אותו פה בדיוק, אבל הגרון מזמזם.", air: 0.8, hit: 1, key: 1 }, { from: 0.11, slow: 1.6, on: 1, say: "הלסת יורדת, והגרון ממשיך לזמזם.", air: 0.6 },
    { from: 0.36, slow: 1.2, on: 2, say: "הקצה נוגע מאחורי השיניים, והאוויר יוצא מהאף.", air: 0.7, nose: 1, hit: 1 }] },
  sip: { stand: "throat", parts: ["s", "i", "p"], end: 0.53, keys: [[-0.4, "rest"], [-0.05, "s"], [0.09, "s"], [0.16, "i"], [0.27, "i"], [0.34, "p"], [0.425, "p"], [0.48, "puff"], [0.74, "rest"]], stages: [
    { from: -0.15, slow: 1.9, on: 0, say: "האוויר עובר בחריץ צר. הגרון שקט.", air: 1, key: 1 }, { from: 0.12, slow: 1.4, on: 1, say: "הלשון מתחת לחיך, והגרון מתחיל לזמזם.", air: 0.6 },
    { from: 0.325, slow: 0.8, on: 2, say: "השפתיים נסגרות ועוצרות את האוויר.", air: 0, hit: 1 }, { from: 0.43, slow: 0.7, burst: 1, on: 2, say: "ונפתחות שוב.", air: 0.8 }] },
  zip: { stand: "throat", parts: ["z", "i", "p"], end: 0.57, keys: [[-0.4, "rest"], [-0.05, "z"], [0.13, "z"], [0.2, "i"], [0.3, "i"], [0.37, "p"], [0.47, "p"], [0.525, "puff"], [0.78, "rest"]], stages: [
    { from: -0.15, slow: 1.9, on: 0, say: "אותו פה בדיוק, והגרון מזמזם.", air: 0.9, key: 1 }, { from: 0.165, slow: 1.4, on: 1, say: "הלשון מתחת לחיך, והגרון ממשיך לזמזם.", air: 0.6 },
    { from: 0.355, slow: 0.8, on: 2, say: "השפתיים נסגרות ועוצרות את האוויר.", air: 0, hit: 1 }, { from: 0.478, slow: 0.7, burst: 1, on: 2, say: "ונפתחות שוב.", air: 0.8 }] },
  chip: { stand: "throat", parts: ["ch", "i", "p"], end: 0.55, keys: [[-0.5, "rest"], [-0.2, "ch"], [0.005, "ch"], [0.045, "sh"], [0.09, "sh"], [0.17, "i"], [0.27, "i"], [0.34, "p"], [0.445, "p"], [0.5, "puff"], [0.76, "rest"]], stages: [
    { from: -0.3, slow: 1.2, on: 0, say: "הלשון נצמדת לחיך, והאוויר מחכה.", air: 0, hit: 1, key: 1 }, { from: 0.005, slow: 1.2, burst: 1, on: 0, say: "ונפתחת קצת, לתוך sh.", air: 1 }, { from: 0.135, slow: 1.4, on: 1, say: "הלשון יורדת, והגרון מתחיל לזמזם.", air: 0.6 },
    { from: 0.33, slow: 0.8, on: 2, say: "השפתיים נסגרות ועוצרות את האוויר.", air: 0, hit: 1 }, { from: 0.447, slow: 0.7, burst: 1, on: 2, say: "ונפתחות שוב.", air: 0.8 }] },
  jet: { stand: "throat", parts: ["j", "e", "t"], end: 0.58, keys: [[-0.5, "rest"], [-0.2, "j"], [0.085, "j"], [0.12, "zh"], [0.14, "zh"], [0.21, "e"], [0.34, "e"], [0.42, "t"], [0.505, "t"], [0.56, "to"], [0.84, "rest"]], stages: [
    { from: -0.1, slow: 1.3, on: 0, say: "הלשון נצמדת לחיך, והגרון מזמזם.", air: 0, hit: 1, key: 1 }, { from: 0.09, slow: 0.9, burst: 1, on: 0, say: "ונפתחת קצת, והאוויר פורץ.", air: 1 }, { from: 0.155, slow: 1.5, on: 1, say: "הלסת יורדת קצת, והלשון באמצע הגובה.", air: 0.6 },
    { from: 0.405, slow: 0.9, on: 2, say: "הקצה עוצר את האוויר מאחורי השיניים.", air: 0, hit: 1 }, { from: 0.507, slow: 0.6, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
  yet: { stand: "throat", parts: ["y", "e", "t"], end: 0.57, keys: [[-0.4, "rest"], [-0.05, "y"], [0.05, "y"], [0.17, "e"], [0.35, "e"], [0.43, "t"], [0.495, "t"], [0.55, "to"], [0.82, "rest"]], stages: [
    { from: -0.1, slow: 1.9, on: 0, say: "הלשון כמעט נוגעת בחיך, ולא עוצרת את האוויר.", air: 0.7, key: 1 }, { from: 0.1, slow: 1.7, on: 1, say: "היא גולשת למטה, עד אמצע הגובה.", air: 0.6 },
    { from: 0.415, slow: 0.9, on: 2, say: "הקצה עוצר את האוויר מאחורי השיניים.", air: 0, hit: 1 }, { from: 0.5, slow: 0.6, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
  at: { stand: "throat", parts: ["", "a", "t"], end: 0.46, keys: [[-0.4, "rest"], [-0.08, "a"], [0.25, "a"], [0.33, "t"], [0.385, "t"], [0.44, "to"], [0.72, "rest"]], stages: [
    { from: -0.1, slow: 0.5, on: 1, say: "הפה נפתח.", air: 0 }, { from: 0.01, slow: 2.1, on: 1, say: "הגרון מזמזם מיד, בלי נשיפה לפני.", air: 0.6, key: 1 },
    { from: 0.315, slow: 0.9, on: 2, say: "הקצה עוצר את האוויר מאחורי השיניים.", air: 0, hit: 1 }, { from: 0.388, slow: 0.6, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
  hat: { stand: "throat", parts: ["h", "a", "t"], end: 0.64, keys: [[-0.4, "rest"], [-0.06, "h"], [0.14, "h"], [0.2, "a"], [0.4, "a"], [0.475, "t"], [0.555, "t"], [0.61, "to"], [0.88, "rest"]], stages: [
    { from: -0.1, slow: 1.9, on: 0, say: "הפה כבר פתוח, ורק נשיפה יוצאת מהגרון.", air: 1, key: 1 }, { from: 0.17, slow: 1.8, on: 1, say: "ועכשיו הגרון מזמזם.", air: 0.6 },
    { from: 0.46, slow: 0.9, on: 2, say: "הקצה עוצר את האוויר מאחורי השיניים.", air: 0, hit: 1 }, { from: 0.557, slow: 0.6, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
  // Four words of "the mistake comes alive" that the kit didn't have yet: the recordings and the times of that game (games/live-mistakes/src/packs/pairs.json).
  tree: { parts: ["t", "r", "ee"], end: 0.57, keys: [[-0.4, "rest"], [-0.08, "t"], [0.014, "t"], [0.1, "r"], [0.18, "r"], [0.235, "out"], [0.29, "ee"], [0.55, "ee"], [0.85, "rest"]], stages: [
    { from: -0.2, slow: 1.1, on: 0, say: "הקצה עולה אל החיך, מעל השיניים, ועוצר את האוויר. הוא לא נוגע בהן.", air: 0, hit: 1, key: 1 }, { from: 0.014, slow: 1.3, burst: 1, on: 1, say: "האוויר פורץ, והקצה כבר מתקפל אחורה.", air: 1 },
    { from: 0.185, slow: 2.1, on: 2, say: "הקצה יורד ונח, והשפתיים נמתחות כמו בחיוך.", air: 0.45 }] },
  sink: { stand: "throat", parts: ["s", "i", "nk"], end: 0.55, keys: [[-0.4, "rest"], [-0.04, "s"], [0.12, "s"], [0.19, "i"], [0.27, "i"], [0.335, "ng"], [0.44, "ng"], [0.45, "k"], [0.46, "k"], [0.52, "go"], [0.8, "rest"]], stages: [
    { from: -0.2, slow: 1.7, on: 0, say: "הקצה נח למטה, והשיניים כמעט סגורות. האוויר שורק בתעלה צרה.", air: 1, key: 1 }, { from: 0.15, slow: 1.1, on: 1, say: "הלשון רפויה, קצת מתחת לחיך.", air: 0.6 },
    { from: 0.32, slow: 1.1, on: 2, say: "גב הלשון נצמד לחיך, והאוויר יוצא מהאף.", air: 0.6, nose: 1, hit: 1 }, { from: 0.458, slow: 0.8, burst: 1, on: 2, say: "הלשון נפתחת, והאוויר פורץ.", air: 0.9 }] },
  coat: { stand: "throat", parts: ["c", "oa", "t"], end: 0.52, keys: [[-0.45, "rest"], [-0.12, "k"], [0.02, "k"], [0.1, "oc"], [0.16, "oc"], [0.29, "uc"], [0.345, "tu"], [0.38, "tu"], [0.44, "to"], [0.72, "rest"]], stages: [
    { from: -0.25, slow: 1.1, on: 0, say: "גב הלשון נצמד לחיך, והאוויר מחכה.", air: 0, hit: 1 }, { from: 0.022, slow: 0.9, burst: 1, on: 0, say: "הלשון נפתחת, ויוצאת נשיפה. הגרון עוד שקט.", air: 1, key: 1 }, { from: 0.1, slow: 1.7, on: 1, say: "השפתיים מתעגלות, והגרון מזמזם.", air: 0.6 },
    { from: 0.335, slow: 0.7, on: 2, say: "הקצה עולה אל החיך ועוצר את האוויר.", air: 0, hit: 1 }, { from: 0.382, slow: 0.7, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
  goat: { stand: "throat", parts: ["g", "oa", "t"], end: 0.53, keys: [[-0.45, "rest"], [-0.12, "g"], [0.04, "g"], [0.1, "oc"], [0.16, "oc"], [0.3, "uc"], [0.36, "tu"], [0.4, "tu"], [0.46, "to"], [0.74, "rest"]], stages: [
    { from: -0.25, slow: 1.1, on: 0, say: "גב הלשון נצמד לחיך, והגרון כבר מתחיל לזמזם.", air: 0, hit: 1 }, { from: 0.042, slow: 0.7, burst: 1, on: 0, say: "הלשון נפתחת, והגרון כבר מזמזם. אין נשיפה.", air: 0.35, key: 1 }, { from: 0.08, slow: 1.7, on: 1, say: "השפתיים מתעגלות, והגרון מזמזם.", air: 0.6 },
    { from: 0.35, slow: 0.7, on: 2, say: "הקצה עולה אל החיך ועוצר את האוויר.", air: 0, hit: 1 }, { from: 0.402, slow: 0.7, burst: 1, on: 2, say: "ומשחרר אותו.", air: 0.9 }] },
};
const TAIL = 0.7, FAST = 0.03, FASTS = 0.07, walk = (M, v, a, b) => { if (v <= M[0][a]) return M[0][b] + (v - M[0][a]); for (let i = 1; i < M.length; i++) if (v <= M[i][a]) { const q = (v - M[i - 1][a]) / (M[i][a] - M[i - 1][a]); return M[i - 1][b] + (M[i][b] - M[i - 1][b]) * q; } return M.at(-1)[b] + (v - M.at(-1)[a]); };
/** The two clocks of a word: [second in the recording, second when one looks slowly]. */
export const clock = (id) => { const w = WORDS[id], M = []; let s = 0; for (const g of w.stages) { M.push([g.from, s]); if (g.burst) M.push([g.from + FAST, s + FASTS]); s += g.slow; } M.push([w.end, s], [w.end + 0.26, s + TAIL]); return M; };
export const fast = (id, s) => walk(clock(id), s, 1, 0), long = (id) => clock(id).at(-1)[1];
const ease = (q) => q * q * (3 - 2 * q), clamp = (v) => Math.max(0, Math.min(1, v));
/** The mouth at one moment: how much of every position, the stage, and the air. */
export function wordAt(id, t) {
  const w = WORDS[id], K = w.keys; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, A] = K[i], [b, B] = K[i + 1], q = A === B ? 1 : ease(clamp((t - a) / (b - a))), W = {};
  for (const [k, u] of AT[A] ?? one(A)) W[k] = (W[k] ?? 0) + u * (1 - q); for (const [k, u] of AT[B] ?? one(B)) W[k] = (W[k] ?? 0) + u * q;
  let n = 0; w.stages.forEach((g, j) => { if (t >= g.from - 1e-4) n = j; }); const g = w.stages[n], on = t > g.from - 1e-3 && t < w.end; return { W: Object.entries(W).filter((x) => x[1] > 0.001), n, g, on, air: on ? g.air * (1 - ease(clamp((t - w.end + 0.1) / 0.1))) : 0, nose: on && !!g.nose, stop: on && !!g.key && !!g.hit && !g.air };
}
