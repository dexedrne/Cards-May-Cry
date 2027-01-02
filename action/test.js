"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const apply = require("./apply.js");
const {build,encode} = require("./build.js");

async function test(file) {
  const a=Buffer.alloc(32768), b=Buffer.from(a);
  b[0]=1;b[128]=2;b[32767]=3;
  assert.deepEqual(apply(a,encode(a,b)),b);
  const original=Buffer.from([1,2,3]), rotated=Buffer.from([3,1,2]);
  const moved=encode(original,rotated,[{from:2,to:0,length:1},{from:0,to:1,length:2}]);
  assert.equal(moved[7]&3,2);
  assert.deepEqual(apply(original,moved),rotated);
  await assert.rejects(build(a),/B8CE/);
  if (!file) return;
  const clean=fs.readFileSync(file);
  const patched=await build(clean);
  if (process.env.KHCOM_DIR) {
    const root=process.env.KHCOM_DIR;
    try {
      delete process.env.KHCOM_DIR;
      assert((await build(clean)).equals(patched),"khcom and standalone patch builds differ");
    } finally { process.env.KHCOM_DIR=root; }
  }
  const patch=fs.readFileSync(__dirname+"/../dist/Cards-May-Cry-Action.bps");
  assert(apply(clean,patch).equals(patched));
  const bundled=fs.readFileSync(__dirname+"/../iphone/Action.bps");
  assert(patch.equals(bundled),"iPhone must bundle the standard GBA patch");
  const digest=fs.readFileSync(__dirname+"/../iphone/target.sha256","utf8").trim();
  assert.equal(require("node:crypto").createHash("sha256").update(apply(clean,bundled)).digest("hex"),digest);
  for(const id of ["Preview04","Preview05","Preview06","Preview07","Preview08","Preview09","Preview10","Preview11","Preview12","Preview13","Build38"]) {
    const old=apply(clean,fs.readFileSync(__dirname+"/fixtures/"+id+".bps"));
    assert(apply(old,fs.readFileSync(__dirname+"/../iphone/Upgrade"+id.replace("Preview","")+".bps")).equals(apply(clean,bundled)));
  }
  await assert.rejects(build(patched),/clean original/);
  for(const start of [0x19350,0x77e10,0x1e854]){
    assert.equal(patched.readUInt32LE(start),0x47184b00);
    const addr=patched.readUInt32LE(start+4);
    assert((addr&1) && addr>=0x09ff0001 && addr<0x0a000000);
  }
  assert.equal(patched[0x5de4c],42);
  assert.equal(patched[0x5db74],48);
  assert.equal(patched[0x5e59c],64);
  for(const id of [72,116,117,118,119,120,121]) {
    const at=patched.readUInt32LE(0x1ee8008+20*id+12)-0x08000000;
    assert(at>=0x1ff8000 && at<patched.length);
    const text=patched.toString("utf16le",at).split("\0")[0];
    assert(text && text.split("\n").length<=6);
  }
  const roxas=apply(patched,fs.readFileSync(__dirname+"/../iphone/Roxas.bps"));
  assert.equal(require("node:crypto").createHash("sha256").update(roxas).digest("hex"),
    fs.readFileSync(__dirname+"/../iphone/roxas.sha256","utf8").trim());
  // Decode each 32×32 HP sprite. Only the expression changes on a hit or at low HP.
  const faces=[0,18,35].map(tile=>{
    const data=roxas.subarray(0xb20d6e+tile*32);
    return Array.from({length:1024},(_,i)=>{
      const x=i&31,y=i>>5;
      const offset=(y>>3)*128+(x>>3)*32+(y&7)*4+((x&7)>>1);
      return data[offset]>>(4*(x&1))&15;
    });
  });
  for(const face of faces){
    assert.deepEqual(face.map(Boolean),faces[0].map(Boolean),"HP portrait silhouette moved");
    assert(face.slice(0,7*32).every(c=>!c),"HP portrait clipped above screen");
    assert(face.every((c,i)=>c===faces[0][i] || ((i&31)>=13 && (i&31)<23 && i>=17*32 && i<26*32)));
  }
  assert.deepEqual(faces.map(face=>face.includes(14)),[true,false,true]);
  assert.notDeepEqual(faces[0],faces[2]);
  // Both US panels have the same route text, followed by separate Riku tiles.
  for(const at of [0x195a424,0x1968024]) {
    assert(!roxas.subarray(at,at+96).equals(patched.subarray(at,at+96)));
    assert(roxas.subarray(at,at+96).equals(roxas.subarray(0x195a424,0x195a484)));
    assert(roxas.subarray(at+128,at+224).equals(patched.subarray(at+128,at+224)));
  }
  // The two title layers must draw the same mask starting at screen x=80.
  for(let x=0;x<40;x++) for(let y=0;y<8;y++) {
    const offset=(x>>3)*32+y*4+((x&7)>>1);
    const ink=at=>(roxas[at+offset]>>(4*(x&1)))&15;
    assert.equal(ink(0x1772992+(x>=32?128:0)),9*ink(0x177505a+(x>=16?128:0)));
  }
  const afterLeon=0xfc6584;
  function speakerText(rom) {
    const pos=rom.readUInt32LE(afterLeon)-0x08000000;
    return rom.toString("utf16le",pos,pos+120).split("\0")[0];
  }
  assert(speakerText(patched).includes("Sora"));
  assert.equal(speakerText(roxas),speakerText(patched).replace("Sora","Roxas"));
  // US messages wrap after 155 pixels. A stray wrap can eat a page break.
  const textBank=roxas.toString("utf16le",0x1f00000,0x1f10000).split("\uffff")[0];
  assert.equal(textBank.match(/Roxas/g).length,212);
  function textWidth(line) {
    let width=0;
    for(const c of line) {
      const glyph=c.charCodeAt(0);
      if(glyph<256) width+=roxas.readUInt16LE(0xf7d438+2*glyph);
      else if(glyph===0xe000) width+=roxas.readUInt16LE(0xf7d438+2*25);
      else assert(glyph===0x4079 || glyph===0x4000);
    }
    return width;
  }
  for(const line of textBank.split(/[\n\0]/))
    assert(textWidth(line)<=155,"Roxas dialogue overflows the message window");

  // Both character lists share the face and label in their detail panels.
  assert(roxas.subarray(0x1612198,0x16121b8).equals(roxas.subarray(0xf683a4,0xf683c4)));
  for(let y=0;y<26;y++) for(let x=0;x<26;x++){
    const color=faces[0][(y+6)*32+x+3];
    if(!color) continue;
    const u=x+3,v=y+3,offset=(v>>3)*128+(u>>3)*32+(v&7)*4+((u&7)>>1);
    assert.equal((roxas[0x10555ec+offset]>>(4*(u&1)))&15,color);
  }
  const row=(rom,at)=>rom.toString("utf16le",at,at+96).split("\0")[0];
  const label=ptr=>row(roxas,roxas.readUInt32LE(ptr)-0x08000000);
  for(const p of [0x157b9c,0x1591ec,0x1ede128,0x1ede2d8]) assert.equal(label(p),"Roxas");
  for(const [i,number] of ["I","II","III","IV"].entries()) {
    const title="Roxas' Tale "+number;
    assert.equal(label(0x15574c+i*56),title);
    assert.equal(label(0x1edded8+i*4),title);
  }
  assert.equal(label(0x1ee78e0),"Raise Roxas' HP.");
  assert.equal(label(0x1ee78e4),"Drive +0.2s to 650 CP");

  // Follow the original pointers. Merely counting strings in the new bank
  // would miss a stale heading or a page still showing the old name.
  let renamed=0;
  for(let ptr=0;ptr<patched.length;ptr+=4) {
    const start=patched.readUInt32LE(ptr)-0x08000000;
    if(start<0x13fe50 || start>0x15b55c || patched.readUInt16LE(start-2)!==0) continue;
    const prior=row(patched,start);
    if(prior.includes("Sora")) {
      renamed++;
      assert(!label(ptr).includes("Sora"));
      if(ptr!==0x1ee78e4) assert(label(ptr).includes("Roxas"));
    }
    if(roxas.readUInt32LE(ptr)===patched.readUInt32LE(ptr)) continue;
    const text=label(ptr);
    assert(text.length>0 && text.length<36);
    assert(textWidth(text)<=120,"Roxas text crosses the journal binding");
  }
  assert.equal(renamed,99);

  for(const at of [0x12f68,0x13414,0x158e0,0x13d58]) {
    const callback=patched.readUInt32LE(at);
    assert((callback&1) && callback>=0x09ff0001 && callback<0x09ff8000);
  }
  assert.equal(patched.readUInt32LE(0x13020),clean.readUInt32LE(0x13020));
  const task=0x1edae40;
  assert.equal(patched.readUInt32LE(task+20),0x1c4);
  for(const offset of [4,16]){
    const callback=patched.readUInt32LE(task+offset);
    assert((callback&1) && callback>=0x09ff0001 && callback<0x0a000000);
  }
  // The rising strike checks the hit flag on the frame after slot 0 connects.
  assert.equal(patched[0x13c294],7);
  const strike=patched.readUInt32LE(0x13c18c+8*4);
  assert.equal(strike,38);
  assert.equal(patched.readUInt32LE(0x13400c+24*strike+4),72);
  assert.equal(patched.readUInt32LE(0x13400c+24*strike+8),390);
  assert(clean.subarray(0xf70ab0,0xf70ab0+450*52).equals(patched.subarray(0xf70ab0,0xf70ab0+450*52)));
  assert(clean.equals(fs.readFileSync(file)));
}
test(process.argv[2]).then(()=>console.log("Action checks passed")).catch(e=>{console.error(e);process.exitCode=1;});
