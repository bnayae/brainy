// Hands the sound of the microphone to the page, in small pieces. Nothing is kept here.
registerProcessor("rec", class extends AudioWorkletProcessor {
  process([input]) { if (input[0]) this.port.postMessage(input[0].slice()); return true; }
});
