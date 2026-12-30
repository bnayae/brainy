// The nine screens. Each gets the picture, the theme and the size, and lays the same parts over it.
import { readFileSync } from "node:fs";
import { Path2D } from "@napi-rs/canvas";

const wide = (u) => u.w > 900;
const name = JSON.parse(
  readFileSync(new URL("../../2026-12-30-byebored/shapes.json", import.meta.url), "utf8"),
);

/** Things to press and read, in a box at the right. Returns the inner edges. */
function side(u, w, top, bottom) {
  const m = wide(u) ? 20 : 12;
  const x = u.w - m - w;
  u.surface(x, top, w, bottom - top, "panel", 20);
  const p = wide(u) ? 24 : 14;
  return { l: x + p, r: x + w - p, w: w - p * 2, y: top + p, b: bottom - p };
}

export const screens = {
  login(u, at, things) {
    const big = wide(u);
    const c = u.x;
    const cx = big ? u.w - 260 : u.w / 2;
    // The name
    const ny = big ? 150 : 126;
    const lw = big ? 470 : 322;
    if (u.sketch) {
      // The letters of the logo, open, with a drawn shadow
      const k = (lw * 0.94) / name.W;
      const path = new Path2D(
        name.letters.flatMap((l) => l.map((q) => `M${q.map((p) => p.join(" ")).join("L")}Z`)).join(""),
      );
      c.save();
      c.translate(cx - (name.W * k) / 2, ny - 230 * k);
      c.scale(k, k);
      c.lineJoin = "round";
      for (const [d, w, line, fill] of [
        [10, 110, "#fff", "#fff"],
        [34, 26, "#111", "#111"],
        [0, 26, "#111", "#fff"],
      ]) {
        c.save();
        c.translate(d, d);
        c.lineWidth = w;
        c.strokeStyle = line;
        c.fillStyle = fill;
        c.stroke(path);
        c.fill(path);
        c.restore();
      }
      c.restore();
    } else {
      // The name as a graffiti piece
      const lh = (lw * things.logo.height) / things.logo.width;
      c.drawImage(things.logo, cx - lw / 2, ny - lh * 0.56, lw, lh);
    }
    const tag = "המקום שלך ללמוד בכיף";
    const tw = u.width(tag, 20, 600, true) + 28;
    u.surface(cx - tw / 2, ny + 29, tw, 38, "panel", 14);
    u.text(tag, cx, ny + 55, { size: 20, weight: 600, head: true, align: "center" });
    // Look
    u.button(
      "מראה: " + (u.sketch ? "סקיצה" : "עיר"),
      u.w - (big ? 180 : 150),
      big ? 20 : 12,
      big ? 160 : 138,
      48,
      { icon: "brush", size: 17 },
    );
    const q = big ? 52 : 48;
    u.button("", big ? 20 : 12, big ? 20 : 12, q, q, { icon: "sound" });
    // Two equal ways in
    const w = big ? 440 : u.w - 24;
    const x = big ? cx - w / 2 : 12;
    let y = big ? 262 : 442;
    const bh = 66;
    u.button("לשחק בלי חשבון", x, y, w, bh, {
      kind: "main",
      size: 23,
      sub: "האוסף מתחיל מיד, ונשמר במכשיר הזה",
    });
    y += bh + 14;
    u.button("להתחבר עם Google", x, y, w, bh, { kind: "plain", size: 23, sub: "חשבון הוא להורים ולמורים" });
    y += bh + 16;
    const ph = u.h - y - (big ? 60 : 12);
    const h = big ? 204 : ph;
    u.surface(x, y, w, h, "panel", 18);
    const r = x + w - 16;
    u.text("מה מוסיף חשבון?", r, y + 28, { size: 19, weight: 600, head: true });
    u.lines("אזור אישי עם ההישגים והאוסף, בכל מכשיר.", r, y + 54, w - 32, { size: 16.5, color: u.t.soft });
    const names = ["cup", "quarter", "coin", "triangle", "card"];
    const s = big ? 66 : 54;
    const ty = big ? y + 74 : y + 62;
    if (big || h > 120)
      for (const [i, n] of names.entries())
        u.x.drawImage(things[n], x + w - 16 - s - i * (s + (big ? 16 : 8)), ty, s, s);
    const line = y + h - 14;
    u.text("בקרוב, לכולם: משימות שמשלימים ביחד", r - 26, line, { size: 16, max: w - 56 });
    u.icon("friends", r - 9, line - 6, 9);
  },

  world(u, at) {
    const big = wide(u);
    const tall = u.h > u.w;
    u.frame("העולם", { list: true, me: true });
    const place = (k, name, o) => {
      const [x, y] = at(k);
      if (y < 60 && !big) return; // above the picture
      if (x > 20 && x < u.w - 20) u.tag(name, x, y, o);
      else if (big)
        u.tag(x < 0 ? `${name} ◂` : `▸ ${name}`, x < 0 ? 70 : u.w - 70, u.h * 0.36, { ...o, stem: false });
    };
    place("geometry", "גאומטריה");
    place("tower", "לוח הכפל");
    place("division", "חילוק ארוך");
    place("fractions", "שברים פשוטים", { kind: "picked", dx: tall ? -46 : -32 });
    if (big) {
      const y = u.h - 76;
      u.button("מפה וחיפוש", 20, y, 180, 56, { icon: "map" });
      u.button("לעוף", 212, y, 130, 56, { icon: "wing", kind: "main" });
      const keys = "חיצים או WASD: הולכים   |   רווח: קופצים   |   לחיצה על מקום: הולכים אליו לבד";
      const w = u.width(keys, 17) + 40;
      u.surface(u.w - 20 - w, y + 4, w, 48, "panel", 16);
      u.text(keys, u.w - 40, y + 34, { size: 17 });
      return;
    }
    const b = u.h - (tall ? 24 : 14);
    u.stick(tall ? 76 : 72, b - 56, 56);
    u.button("לעוף", u.w - 12 - 96, b - 64, 96, 64, { kind: "main", icon: "wing", size: 19, r: 22 });
    u.button("", u.w - 12 - 96 - 72, b - 60, 60, 60, { icon: "jump", r: 30 });
    u.button("מפה", u.w - 12 - 96, b - 64 - 64, 96, 52, { icon: "map", size: 18 });
    const hint = "נוגעים במקום והולכים אליו";
    const w = u.width(hint, 16) + 28;
    const hx = tall ? u.w / 2 - w / 2 : 588 - w;
    const hy = tall ? b - 176 : b - 40;
    u.surface(hx, hy, w, 40, "panel", 14);
    u.text(hint, hx + w - 14, hy + 26, { size: 16 });
  },

  map(u, at) {
    const big = wide(u);
    const top = u.frame("מפה", { list: true });
    const tag = (k, n, o) => u.tag(n, ...at(k), o);
    const soon = (k, n, o) => tag(k, big ? `${n}, בקרוב` : n, { kind: "soon", size: 16, ...o });
    soon("dna", "ביולוגיה");
    soon("words", "שפות");
    soon("globe", "ארצות");
    soon("next", "השכונה הבאה");
    tag("geometry", "גאומטריה", { size: 16, dx: big ? 0 : -5 });
    tag("division", "חילוק ארוך", { size: 16, dx: big ? 0 : 22 });
    tag("fractions", "שברים", { size: 16 });
    tag("tower", "לוח הכפל", { size: 16, kind: "picked" });
    tag("me", "כאן", { size: 16, icon: "person" });
    const p = side(u, big ? 380 : 290, top + (big ? 20 : 10), big ? 620 : u.h - 12);
    const fh = big ? 56 : 48;
    let y = p.y;
    if (big) {
      u.text("לאן עפים?", p.r, y + 22, { size: 26, weight: 600, head: true });
      y += 42;
    }
    u.surface(p.l, y, p.w, fh, "light", 14);
    if (!u.sketch) u.touches.push({ label: "search", x: p.l, y, w: p.w, h: fh });
    const ink = "#14323a";
    u.icon("search", p.r - 20, y + fh / 2, 9, ink);
    u.text("חיפוש מקום או נושא", p.r - 40, y + fh / 2 + 6, {
      size: 16.5,
      color: u.sketch ? "#333" : "#48636a",
      max: p.w - 92,
    });
    u.icon("mic", p.l + 24, y + fh / 2, 10, ink);
    y += fh + 10;
    const names = ["גאומטריה", "שברים פשוטים", "לוח הכפל", "חילוק ארוך"];
    if (big) {
      for (const n of names) {
        u.button(n, p.l, y, p.w, 54, {
          kind: n === "לוח הכפל" ? "picked" : "plain",
          align: "right",
          size: 20,
          icon: n === "לוח הכפל" ? "check" : "dot",
        });
        y += 62;
      }
    } else {
      const w = (p.w - 8) / 2;
      names.forEach((n, i) => {
        u.button(n, p.r - w - (i % 2) * (w + 8), y + Math.floor(i / 2) * 56, w, 48, {
          kind: n === "לוח הכפל" ? "picked" : "plain",
          size: 16.5,
          r: 14,
        });
      });
      y += 116;
      u.text("או נוגעים במקום על המפה", p.r, y + 14, { size: 16, color: u.t.soft });
    }
    u.button("לעוף ללוח הכפל", p.l, p.b - (big ? 60 : 52), p.w, big ? 60 : 52, {
      kind: "main",
      icon: "wing",
      size: big ? 22 : 19,
    });
  },

  door(u) {
    const big = wide(u);
    const top = u.frame("שברים פשוטים");
    const p = side(u, big ? 440 : 356, top + (big ? 24 : 8), big ? 622 : u.h - 10);
    let y = p.y + (big ? 24 : 14);
    u.text("מה עושים הפעם?", p.r, y, { size: big ? 28 : 20, weight: 600, head: true });
    if (!big) u.text("הכין: צוות Byebored", p.l, y, { size: 16, align: "left", color: u.t.soft });
    y += big ? 20 : 12;
    const bh = big ? 82 : 56;
    for (const [n, s, i, kind] of [
      ["לומדים", "רואים איך זה עובד, שלב אחרי שלב", "learn", "main"],
      ["מתאמנים", "עם רמזים, בקצב נוח", "practice", "plain"],
      ["נבחנים", "משימה חדשה בלי רמזים", "test", "plain"],
    ]) {
      u.button(n, p.l, y, p.w, bh, { kind, icon: i, sub: s, align: "right", size: big ? 24 : 20 });
      y += bh + (big ? 14 : 8);
    }
    const sh = big ? 74 : p.b - y;
    u.surface(p.l, y, p.w, sh, "soon", 14);
    u.icon("friends", p.r - 26, y + sh / 2, 11);
    u.text(big ? "משלימים משימה ביחד" : "משלימים משימה ביחד, בקרוב", p.r - 48, y + sh / 2 + (big ? -4 : 6), {
      size: big ? 20 : 17,
      weight: 600,
      head: true,
      max: p.w - 60,
    });
    if (big) {
      u.text("בקרוב, עם חברים", p.r - 48, y + sh / 2 + 20, { size: 16, color: u.t.soft });
      u.text("הכין: צוות Byebored", p.r, y + sh + 34, { size: 16, color: u.t.soft });
    }
  },

  fractions(u, at) {
    const big = wide(u);
    const top = u.frame("שברים", { step: [2, 5] });
    const p = side(u, big ? 420 : 312, top + (big ? 24 : 8), big ? 690 : u.h - 10);
    const f = big ? 34 : 23;
    const row = (cy, parts, color) => {
      // Sums run from left to right
      let x = p.l + (big ? 16 : 6);
      for (const q of parts) {
        if (Array.isArray(q)) {
          const w = f * 1.1;
          if (q[0] === "?") {
            u.surface(x - 2, cy - f * 1.12, w + 6, f * 1.0, "picked", 8);
            u.sign("?", x + w / 2 + 1, cy - f * 0.6, f * 0.72);
            u.x.fillStyle = color ?? u.t.text;
            u.x.fillRect(x - 2, cy - f * 0.02, w + 6, f * 0.1);
            u.sign(String(q[1]), x + w / 2 + 1, cy + f * 0.55, f);
          } else u.frac(q[0], q[1], x + w / 2, cy, f, color);
          x += w + 8;
        } else {
          u.sign(q, x + f * 0.42, cy, f, color);
          x += f * 0.84 + 8;
        }
      }
    };
    const done = (y) => u.icon("check", p.r - 12, y, 10, u.sketch ? "#111" : "#7dffc0");
    let y = p.y;
    if (big) {
      u.text("כמה הם רבע ועוד חצי?", p.r, y + 22, { size: 26, weight: 600, head: true });
      y += 80;
      row(y, [[1, 4], "+", [1, 2], "=", "?"]);
      y += 58;
      u.text("1. חלקים באותו גודל", p.r, y, { size: 19, weight: 600, head: true });
      y += 24;
      u.text("שוברים את החצי לשני רבעים.", p.r, y, { size: 17, color: u.t.soft });
      y += 50;
      row(y, [[1, 2], "=", [2, 4]]);
      done(y);
      y += 62;
      u.text("2. סופרים רבעים", p.r, y, { size: 19, weight: 600, head: true });
      y += 56;
      row(y, [[1, 4], "+", [2, 4], "=", ["?", 4]]);
    } else {
      u.text("כמה הם רבע ועוד חצי?", p.r, y + 14, { size: 19, weight: 600, head: true });
      u.text("חלקים באותו גודל", p.r, y + 43, { size: 16, color: u.t.soft });
      row(y + 74, [[1, 2], "=", [2, 4]]);
      done(y + 72);
      u.text("סופרים רבעים", p.r, y + 118, { size: 16, color: u.t.soft });
      row(y + 153, [[1, 4], "+", [2, 4], "=", ["?", 4]]);
    }
    const bh = big ? 60 : 52;
    const hw = big ? 116 : 92;
    u.button("רמז", p.l, p.b - bh, hw, bh, { icon: "hint", size: 18 });
    u.button("להניח במקום", p.l + hw + 10, p.b - bh, p.w - hw - 10, bh, {
      kind: "main",
      size: big ? 22 : 19,
    });
    u.tag("חצי נשבר לשני רבעים", ...at("split"), { size: big ? 19 : 16, below: true, stem: false });
  },

  table(u, at) {
    const big = wide(u);
    const top = u.frame("לוח הכפל", { step: [3, 5] });
    [6, 12, 18, 24].forEach((n, i) => {
      const [x, y] = at(`f${i}`);
      const w = big ? 54 : 42;
      const h = big ? 38 : 30;
      u.surface(x + 6, y - h / 2, w, h, i === 3 ? "picked" : "panel", 10);
      u.sign(String(n), x + 6 + w / 2, y, big ? 22 : 18);
    });
    const p = side(u, big ? 420 : 300, top + (big ? 24 : 8), big ? 600 : u.h - 10);
    let y = p.y;
    u.text("כמה חלונות דולקים?", p.r, y + (big ? 22 : 14), { size: big ? 26 : 19, weight: 600, head: true });
    y += big ? 50 : 34;
    u.text("4 קומות, 6 חלונות בכל קומה", p.r, y, { size: 16.5, color: u.t.soft });
    y += big ? 58 : 34;
    u.sign("4 × 6 = 24", p.l + p.w / 2, y, big ? 46 : 30);
    y += big ? 44 : 22;
    const g = 8;
    const w = (p.w - g * 2) / 3;
    const h = big ? 92 : 62;
    for (const [i, [n, kind, label, icon]] of [
      [20, "wrong", "לא הפעם", "almost"],
      [24, "right", "התשובה", "check"],
      [28, "plain"],
    ].entries()) {
      const x = p.l + i * (w + g);
      u.surface(x, y, w, h, kind, 14);
      u.touches.push({ label: String(n), x, y, w, h });
      u.sign(String(n), x + w / 2 + (icon ? 11 : 0), y + (label ? h * 0.34 : h / 2), big ? 34 : 25);
      if (icon) u.icon(icon, x + w / 2 - (big ? 26 : 19), y + h * 0.34, big ? 10 : 8);
      if (label) u.text(label, x + w / 2, y + h - (big ? 16 : 9), { size: 16, align: "center", weight: 500 });
    }
    y += h + (big ? 34 : 21);
    y = u.lines("3 קומות הן 18. עוד קומה של 6, וביחד 24.", p.r, y, p.w, { size: big ? 18 : 16, gap: 1.25 });
    const bh = big ? 60 : 48;
    u.button("ממשיכים", p.l, p.b - bh, p.w, bh, { kind: "main", size: big ? 22 : 19 });
  },

  division(u, at) {
    const big = wide(u);
    const top = u.frame("חילוק ארוך", { step: [1, 5] });
    const p = side(u, big ? 420 : 310, top + (big ? 24 : 8), big ? 720 : u.h - 10);
    let y = p.y;
    u.text("72 קופסאות ל-3 סירות", p.r, y + (big ? 22 : 13), {
      size: big ? 26 : 18,
      weight: 600,
      head: true,
    });
    y += big ? 62 : 24;
    // The written sum: the answer above the line, the divisor at the right
    const s = big ? 38 : 22;
    const cw = s * 0.72;
    const x0 = p.l + (big ? 60 : 26);
    const lh = s * (big ? 1.24 : 1.14);
    const put = (str, col, row, color) =>
      u.sign(str, x0 + col * cw + cw / 2, y + row * lh + lh / 2, s, color);
    put("2", 0, 0);
    u.surface(x0 + cw * 0.98, y + 1, cw * 1.12, lh - 3, "picked", 6);
    put("?", 1, 0);
    const c = u.x;
    c.strokeStyle = u.t.text;
    c.lineWidth = big ? 3 : 2;
    c.lineCap = "round";
    const line = (a, b, d, e) => {
      c.beginPath();
      c.moveTo(a, b);
      c.lineTo(d, e);
      c.stroke();
    };
    line(x0 - 4, y + lh + 1, x0 + cw * 2 + 8, y + lh + 1);
    line(x0 + cw * 2 + 8, y + lh + 1, x0 + cw * 2 + 8, y + lh * 2 - 2);
    put("7", 0, 1), put("2", 1, 1), put("3", 2.55, 1);
    put("6", 0, 2), put("−", -1, 2);
    line(x0 - 4, y + lh * 3, x0 + cw * 2 + 4, y + lh * 3);
    put("1", 0, 3), put("2", 1, 3);
    // What it means, beside it
    const tx = p.r;
    const tw = p.w - (x0 - p.l) - cw * 3.7 - 8;
    let q = u.lines("לכל סירה 2 עשרות.", tx, y + (big ? 26 : 17), tw, { size: big ? 18 : 16, gap: 1.22 });
    q = u.lines("נשארה עשרת אחת. פותחים אותה, ויש 12 יחידות.", tx, q + (big ? 8 : 3), tw, {
      size: big ? 18 : 16,
      gap: 1.22,
      color: u.t.soft,
    });
    const bh = big ? 60 : 48;
    const ah = big ? 72 : 48;
    const ay = p.b - bh - 12 - ah;
    if (big) u.text("כמה יחידות מקבלת כל סירה?", p.r, ay - 18, { size: 21, weight: 600, head: true });
    const g = 8;
    const w = (p.w - g * 2) / 3;
    [3, 4, 6].forEach((n, i) => {
      const x = p.l + i * (w + g);
      u.surface(x, ay, w, ah, n === 4 ? "picked" : "plain", 14);
      u.touches.push({ label: String(n), x, y: ay, w, h: ah });
      u.sign(String(n), x + w / 2 + (n === 4 ? 11 : 0), ay + ah / 2, big ? 34 : 25);
      if (n === 4) u.icon("dot", x + w / 2 - 14, ay + ah / 2, 11);
    });
    u.button("בודקים", p.l, p.b - bh, p.w, bh, { kind: "main", size: big ? 22 : 19 });
    ["b0", "b1", "b2"].forEach((b) => {
      const [x, yy] = at(b);
      const w2 = big ? 58 : 44;
      const h2 = big ? 38 : 30;
      u.surface(x - w2 / 2, yy - h2 - 4, w2, h2, "panel", 10);
      u.sign("20", x, yy - h2 / 2 - 4, big ? 22 : 18);
    });
  },

  geometry(u, at) {
    const big = wide(u);
    const top = u.frame("גאומטריה", { step: [2, 5] });
    const q = "איזה גג הוא משולש קהה זווית?";
    const sub = "זווית קהה גדולה מזווית ישרה";
    const s = big ? 30 : 20;
    const w = u.width(q, s, 600, true) + (big ? 64 : 36);
    const x = u.w / 2 - w / 2;
    const y = top + (big ? 18 : 8);
    const h = big ? 92 : 58;
    u.surface(x, y, w, h, "panel", 18);
    u.text(q, u.w / 2, y + (big ? 42 : 25), { size: s, weight: 600, head: true, align: "center" });
    u.text(sub, u.w / 2, y + (big ? 72 : 48), { size: big ? 18 : 16, align: "center", color: u.t.soft });
    ["h0", "h1", "h2"].forEach((k, i) => {
      const [a, b] = at(k);
      const r = big ? 60 : 48;
      const on = i === 2;
      const ww = on ? r * 2.1 : r;
      u.surface(a - ww / 2, b + (big ? 14 : 4), ww, r, on ? "picked" : "plain", r / 2);
      u.touches.push({ label: `house ${i + 1}`, x: a - ww / 2, y: b + (big ? 14 : 4), w: ww, h: r });
      u.sign(String(i + 1), a + (on ? ww * 0.3 : 0), b + (big ? 14 : 4) + r / 2, big ? 28 : 23);
      if (on)
        u.text("נבחר", a - ww * 0.06, b + (big ? 14 : 4) + r / 2 + 6, {
          size: 17,
          weight: 500,
          align: "center",
        });
    });
    // Where the ball will go
    const [bx, bb] = at("ball");
    const [rx, ry] = at("roof");
    const c = u.x;
    const strokes = u.sketch
      ? [
          ["#fff", 7],
          ["#111", 3.4],
        ]
      : [
          ["#0d0e16", 6],
          ["#fff", 3.6],
        ];
    for (const [color, width] of strokes) {
      c.save();
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineCap = "round";
      c.setLineDash([1, big ? 13 : 10]);
      c.beginPath();
      c.moveTo(bx + (big ? 22 : 15), bb - (big ? 14 : 10));
      c.quadraticCurveTo((bx + rx) / 2, Math.min(bb, ry) - (big ? 50 : 30), rx, ry);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.arc(rx, ry, big ? 13 : 9, 0, 7);
      c.stroke();
      c.restore();
    }
    const bh = big ? 60 : 52;
    const by = u.h - bh - (big ? 24 : 12);
    const m = big ? 20 : 12;
    const bw = big ? 210 : 150;
    u.button("לזרוק כדור", u.w - m - bw, by, bw, bh, { kind: "main", icon: "ball", size: big ? 22 : 18 });
    if (big) {
      u.button("לרוץ ולגעת", u.w - m - bw - 200, by, 188, bh, { icon: "hand", size: 20 });
      u.button("רמז", m, by, 130, bh, { icon: "hint", size: 20 });
    } else {
      u.stick(56, u.h - 58, 44);
    }
  },

  mine(u, at, things) {
    const big = wide(u);
    const top = u.frame("האזור שלי");
    const w = big ? 520 : u.w - 16;
    const x = big ? u.w - 20 - w : 8;
    const y0 = big ? top + 20 : 356;
    const b = big ? u.h - 20 : u.h - 8;
    u.surface(x, y0, w, b - y0, "panel", 20);
    const pad = big ? 24 : 12;
    const r = x + w - pad;
    const l = x + pad;
    let y = y0 + (big ? 44 : 32);
    u.text("ינשוף 273", r, y, { size: big ? 30 : 24, weight: 600, head: true });
    const note = "נשמר בכל המכשירים";
    const nw = u.width(note, 16) + 40;
    u.icon("check", l + nw - 24, y - 6, 8, u.sketch ? "#111" : "#7dffc0");
    u.text(note, l + nw - 40, y, { size: 16, color: u.t.soft });
    y += big ? 24 : 14;
    // Numbers
    const g = 8;
    const sw = (w - pad * 2 - g * 2) / 3;
    const sh = big ? 74 : 52;
    [
      ["12", "מטבעות"],
      ["7", "משימות"],
      ["2", "מקומות"],
    ].forEach(([n, t], i) => {
      const sx = r - sw - i * (sw + g);
      u.surface(sx, y, sw, sh, big ? "plain" : "plain", 12);
      u.sign(n, sx + sw / 2, y + (big ? 26 : 17), big ? 28 : 21);
      u.text(t, sx + sw / 2, y + sh - (big ? 14 : 8), { size: 16, align: "center", color: u.t.soft });
    });
    y += sh + (big ? 40 : 28);
    // What was done in each place
    u.text("הישגים", r, y, { size: big ? 22 : 19, weight: 600, head: true });
    const cols = ["לומדים", "מתאמנים", "נבחנים"];
    const cw = big ? 92 : 68;
    for (const [i, t] of cols.entries())
      u.text(t, l + cw * (2.5 - i), y, { size: 16, align: "center", color: u.t.soft });
    y += big ? 34 : 25;
    for (const [n, k] of [
      ["שברים פשוטים", 3],
      ["גאומטריה", 2],
      ["לוח הכפל", 1],
      ["חילוק ארוך", 0],
    ]) {
      u.text(n, r, y, { size: big ? 18 : 16.5, weight: 500, max: 122 });
      for (let i = 0; i < 3; i++) {
        const cx = l + cw * (2.5 - i);
        const c = u.x;
        c.beginPath();
        c.arc(cx, y - 6, 9.5, 0, 7);
        c.fillStyle = i < k ? (u.sketch ? "#111" : u.t.accent) : u.sketch ? "#fff" : "rgba(255,255,255,.08)";
        c.fill();
        c.strokeStyle = u.sketch ? "#111" : "rgba(255,255,255,.6)";
        c.lineWidth = 1.6;
        c.stroke();
        if (i < k) u.icon("check", cx, y - 6, 5.4, u.t.onAccent);
      }
      y += big ? 33 : 24.5;
    }
    // The collection
    y += big ? 22 : 11;
    u.text("האוסף שלי", r, y, { size: big ? 22 : 19, weight: 600, head: true });
    u.text("דוגמה לאוסף", l, y, { size: 16, align: "left", color: u.t.soft });
    y += big ? 16 : 10;
    const names = ["cup", "coin", "quarter", "triangle", "boat", "tower", "card", "compass"];
    const cg = 8;
    const kw = (w - pad * 2 - cg * 3) / 4;
    const kh = (b - y - pad - cg) / 2;
    names.forEach((n, i) => {
      const ix = r - kw - (i % 4) * (kw + cg);
      const iy = y + Math.floor(i / 4) * (kh + cg);
      const have = i < 5;
      u.surface(ix, iy, kw, kh, have ? (u.sketch ? "light" : "picked") : "soon", 12);
      if (have) {
        const s = Math.min(kw, kh) - 8;
        u.x.drawImage(things[n], ix + kw / 2 - s / 2, iy + kh / 2 - s / 2, s, s);
      } else u.sign("?", ix + kw / 2, iy + kh / 2, 26, u.t.soft);
    });
  },
};
