import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync as file} from 'node:fs';
import {faceScanner,weightsHash,readCaptions,narrative,samplePlan,editing,soundtrack,insights,clock} from './video-analysis.js';

const read=name=>file(new URL(name,import.meta.url));
const model=read('facefinder.bin');
assert.equal(createHash('sha256').update(model).digest('hex'),weightsHash);
assert.throws(()=>faceScanner(new ArrayBuffer(16)));
const scanner=faceScanner(model.buffer.slice(model.byteOffset,model.byteOffset+model.length));
assert.equal(scanner(new Uint8Array(96*160*4),96,160),false);
assert(!/localStorage|sessionStorage|document.cookie|indexedDB|sendBeacon|XMLHttpRequest/.test(read('video.js')));
for(const d of [.41,1.1,5,30.5,59.9,90,90.01,400,85000]){
 const {windows,frames}=samplePlan(d);
 assert.equal(windows.length,d>90?3:1);
 assert(frames.length<160);
 assert(frames[0].time===0&&d-frames.at(-1).time<.2);
 assert(frames.every(({time},i)=>time<d&&(!i||time>frames[i-1].time)));
 assert(frames.filter(o=>o.camera).length<=16);
}
for(const d of [NaN,Infinity,-5,.1])assert.throws(()=>samplePlan(d));
assert.equal(clock(59.99),'01:00.0');
const frames=[0,0,180,180,180,180,180,180,0].map((x,i)=>({pixels:[x,x,x,255],time:i*.5,edit:true,window:i===8?1:0}));
const edit=editing(frames);
assert.deepEqual(edit,{firstMove:1,changes:[1],stable:{time:1,length:2.5}});
const signal=new Float32Array(4000);
assert.deepEqual(soundtrack([signal],1000),{onset:null,gap:null});
signal.fill(.6,800,1200);signal.fill(.5,2400);
const audio=soundtrack([signal],1000);
assert.equal(audio.onset,.8);assert.deepEqual(audio.gap,{time:1.2,length:1.2});
const cues=readCaptions('WEBVTT\n\n00:00.000 --> 00:01.250\nOne <b>move</b>\n\n2\n00:00:03,600 --> 00:00:04,900\nPero ¿gana la torre?\n\n00:08.100 --> 00:09.100\nOutside',5);
assert.equal(cues.length,2);
assert.throws(()=>readCaptions('00:00:12,000 --> 00:00:10,000\nNo',20));
const story=narrative(cues,5,'TORRE');
assert(story.openQuestion&&story.first.words==='One move'&&story.mention.time===3.6&&story.turn.time===3.6);
assert(!narrative(cues,20).openQuestion);
const sample={d:5,...edit,audio,cues,terms:'Torre',faces:[{time:0,face:true},{time:2,face:false}]};
for(const en of [false,true]){
 const output=insights(sample,en);
 assert(!output.at(-1).pitch);
 assert(output.every(r=>r.time>=0&&r.time<5));
 assert(output.some(r=>r.pitch.includes('00:03.6')));
 assert(output[0].pitch.includes('00:00.8'));
 assert(insights({...sample,audio:null,cues:[],marks:{hook:0,answer:4.1}},en).some(r=>r.pitch.includes('00:04.1')));
}
console.log('Video review · private classifier, short/long sampling, audio, story, camera and ES/EN suggestions OK');
