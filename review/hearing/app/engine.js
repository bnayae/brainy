// Says which of two words was spoken. Everything runs here, in the browser. No sound leaves this file.
// The model: icefall KWS zipformer 3M (Apache 2.0), a streaming phone transducer. The runtime: onnxruntime-web (MIT).
const RATE = 16000, SHIFT = 160, LEN = 400, FFT = 512, MELS = 80, CHUNK = 45, STEP = 32;
const PHONES = {
  three: ["TH", "R", "IY1"], tree: ["T", "R", "IY1"],
  west: ["W", "EH1", "S", "T"], vest: ["V", "EH1", "S", "T"],
  pig: ["P", "IH1", "G"], big: ["B", "IH1", "G"],
};
// From native speakers only: a = first word of the pair, b = second. Below lo: the other was heard. Above hi: heard it.
const PAIRS = {
  "three-tree": { first: [-1.49, 2.07], second: [-4.01, -0.18], gate: -5.71 },
  "west-vest": { first: [-1.72, 0.98], second: [-1.39, 0.29], gate: -8.36 },
  "pig-big": { first: [-1.82, 1.59], second: [-2.69, 0.24], gate: -9.66 },
};

const hann = new Float64Array(LEN).map((_, i) => (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (LEN - 1))) ** 0.85);
const mel = (f) => 1127 * Math.log(1 + f / 700);
const BANK = (() => {
  const lo = mel(20), hi = mel(RATE / 2 - 400), d = (hi - lo) / (MELS + 1), out = [];
  for (let b = 0; b < MELS; b++) {
    const l = lo + b * d, c = l + d, r = c + d, w = [];
    for (let i = 0; i < FFT / 2; i++) {
      const m = mel((i * RATE) / FFT);
      if (m > l && m < r) w.push([i, m <= c ? (m - l) / (c - l) : (r - m) / (r - c)]);
    }
    out.push(w);
  }
  return out;
})();

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + len / 2;
        const x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c;
        re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y;
      }
  }
}

export function fbank(x) {
  const n = Math.floor((x.length + SHIFT / 2) / SHIFT), out = new Float32Array(n * MELS);
  for (let t = 0; t < n; t++) {
    const s = t * SHIFT + SHIFT / 2 - LEN / 2, f = new Float64Array(LEN);
    let mean = 0;
    for (let i = 0; i < LEN; i++) {
      let k = s + i;
      while (k < 0 || k >= x.length) k = k < 0 ? -k - 1 : 2 * x.length - 1 - k;
      mean += f[i] = x[k];
    }
    mean /= LEN;
    for (let i = 0; i < LEN; i++) f[i] -= mean;
    for (let i = LEN - 1; i > 0; i--) f[i] -= 0.97 * f[i - 1];
    f[0] -= 0.97 * f[0];
    const re = new Float64Array(FFT), im = new Float64Array(FFT);
    for (let i = 0; i < LEN; i++) re[i] = f[i] * hann[i];
    fft(re, im);
    for (let b = 0; b < MELS; b++) {
      let e = 0;
      for (const [i, w] of BANK[b]) e += w * (re[i] * re[i] + im[i] * im[i]);
      out[t * MELS + b] = Math.log(Math.max(e, 1.1920929e-7));
    }
  }
  return { n, data: out };
}

const la = (a, b) => (a < b ? la(b, a) : b === -Infinity ? a : a + Math.log1p(Math.exp(b - a)));

export class Ear {
  static async load(ort, get, step = () => {}) {
    const e = new Ear();
    e.ort = ort;
    const opt = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
    const text = new TextDecoder().decode(await get("tokens.txt"));
    e.ids = Object.fromEntries(text.trim().split("\n").map((l) => l.split(" ")).filter((l) => l.length === 2).map(([k, v]) => [k, +v]));
    for (const n of ["decoder", "joiner", "encoder"]) { e[n] = await ort.InferenceSession.create(await get(`${n}.bin`), opt); step(n); }
    e.states = JSON.parse(new TextDecoder().decode(await get("states.json")));
    e.dec = new Map();
    return e;
  }
  async encode(x) {
    const { Tensor } = this.ort, pad = new Float32Array(x.length + 8000);
    pad.set(x);
    const f = fbank(pad), rows = [];
    let st = {};
    for (const [name, dims, type] of this.states) {
      const size = dims.reduce((a, b) => a * b, 1);
      st[name] = type === "int64" ? new Tensor("int64", new BigInt64Array(size), dims) : new Tensor("float32", new Float32Array(size), dims);
    }
    for (let i = 0; i + CHUNK <= f.n; i += STEP) {
      const r = await this.encoder.run({ x: new Tensor("float32", f.data.slice(i * MELS, (i + CHUNK) * MELS), [1, CHUNK, MELS]), ...st });
      const o = r[this.encoder.outputNames[0]];
      for (let t = 0; t < o.dims[1]; t++) rows.push(o.data.slice(t * o.dims[2], (t + 1) * o.dims[2]));
      st = Object.fromEntries(this.states.map(([name], k) => [name, r[this.encoder.outputNames[k + 1]]]));
    }
    return { T: rows.length, data: Float32Array.from(rows.flatMap((r) => [...r])), dim: rows[0].length, cache: new Map() };
  }
  // log p(next phone | sound, the two phones before), for every step of time
  async after(e, a, b) {
    const key = `${a},${b}`;
    if (e.cache.has(key)) return e.cache.get(key);
    const { Tensor } = this.ort;
    if (!this.dec.has(key)) {
      const r = await this.decoder.run({ y: new Tensor("int64", BigInt64Array.from([BigInt(a), BigInt(b)]), [1, 2]) });
      this.dec.set(key, r[this.decoder.outputNames[0]].data);
    }
    const d = this.dec.get(key), many = new Float32Array(e.T * d.length);
    for (let t = 0; t < e.T; t++) many.set(d, t * d.length);
    const r = await this.joiner.run({ encoder_out: new Tensor("float32", e.data, [e.T, e.dim]), decoder_out: new Tensor("float32", many, [e.T, d.length]) });
    const o = r[this.joiner.outputNames[0]], V = o.dims[1], z = Float64Array.from(o.data);
    for (let t = 0; t < e.T; t++) {
      let m = -Infinity, s = 0;
      for (let v = 0; v < V; v++) m = Math.max(m, z[t * V + v]);
      for (let v = 0; v < V; v++) s += Math.exp(z[t * V + v] - m);
      const l = m + Math.log(s);
      for (let v = 0; v < V; v++) z[t * V + v] -= l;
    }
    const out = { z, V };
    e.cache.set(key, out);
    return out;
  }
  async word(e, w) {
    const ids = PHONES[w].map((p) => this.ids[p]), c = [0, 0, ...ids], U = ids.length, L = [];
    for (let u = 0; u <= U; u++) L.push(await this.after(e, c[u], c[u + 1]));
    const a = new Float64Array(U + 1).fill(-Infinity);
    a[0] = 0;
    for (let t = 0; t < e.T; t++) {
      for (let u = 1; u <= U; u++) a[u] = la(a[u], a[u - 1] + L[u - 1].z[t * L[0].V + ids[u - 1]]);
      for (let u = 0; u <= U; u++) a[u] += L[u].z[t * L[0].V];
    }
    return a[U];
  }
  // the best the model can say about the sound when nothing is asked of it
  async free(e) {
    let h = [0, 0], r = 0;
    for (let t = 0; t < e.T; t++)
      for (let k = 0; k < 4; k++) {
        const { z, V } = await this.after(e, h[0], h[1]);
        let y = 0;
        for (let v = 1; v < V; v++) if (z[t * V + v] > z[t * V + y]) y = v;
        if (y && k === 3) y = 0;
        r += z[t * V + y];
        if (!y) break;
        h = [h[1], y];
      }
    return r;
  }
  async compare(x, pair) {
    let peak = 1e-4;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    const e = await this.encode(x.map((v) => (v / peak) * 0.5)), [a, b] = pair.split("-");
    const A = await this.word(e, a), B = await this.word(e, b), F = await this.free(e);
    return { x: A - B, fit: Math.max(A, B) - F };
  }
}

// "heard": the word that was asked for. "other": the other one of the pair. "unsure": no verdict.
export function judge({ x, fit }, pair, asked) {
  const p = PAIRS[pair], first = pair.split("-")[0] === asked, [lo, hi] = p[first ? "first" : "second"], s = first ? x : -x;
  return fit < p.gate ? "unsure" : s > hi ? "heard" : s < lo ? "other" : "unsure";
}
