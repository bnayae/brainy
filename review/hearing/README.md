# A phone test: which of two words was said

A private page for the owner, not a part of the app. Six words, three times each; the browser says which word of the pair it heard. No sound is kept or sent.

- `app/`: the page. `engine.js` turns sound into an answer, `app.js` is the screen and the microphone.
- Missing here, because they are big: `encoder.bin`, `decoder.bin`, `joiner.bin` (the 3M zh-en keyword zipformer of icefall, Apache 2.0, each made smaller with `quantize_dynamic` and `QInt8`), and `ort.js`, `ort.wasm` (`ort.wasm.bundle.min.mjs` and `ort-wasm-simd-threaded.wasm` of onnxruntime-web 1.31.1, MIT).
- The limits in `engine.js` come from native speakers. What was measured: `ideas/2027-01-01-1438-hearing-pronunciation.md`.
