import fs from 'node:fs';import * as ort from 'onnxruntime-web';import {Ear,fbank,judge} from './app/engine.js';
ort.env.wasm.numThreads=1;const f32=p=>new Float32Array(fs.readFileSync(p).buffer.slice(0));
const g=f32('t/feat.f32'),h=fbank(f32('t/feat-in.f32')).data;let d=0;for(let i=0;i<g.length;i++)d=Math.max(d,Math.abs(g[i]-h[i]));console.log('fbank',g.length,h.length,'max diff',d);
const ear=await Ear.load(ort,async n=>new Uint8Array(fs.readFileSync('app/'+n)));let m=0,t=0,same=0;const ref=JSON.parse(fs.readFileSync('t/ref.json'));
for(const [n,x,fit] of ref){const t0=performance.now(),r=await ear.compare(f32(`t/${n}.f32`),'three-tree');t+=performance.now()-t0;m=Math.max(m,Math.abs(r.x-x),Math.abs(r.fit-fit));const w=n.split('-')[0];same+=judge(r,'three-tree',w)===judge({x,fit},'three-tree',w);console.log(n,x.toFixed(2),r.x.toFixed(2),fit.toFixed(2),r.fit.toFixed(2),judge(r,'three-tree',w))}
console.log('max diff',m,'same verdict',same,ref.length,'ms',t/ref.length)
