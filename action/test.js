"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {crc32} = require("node:zlib");
const {build,encode} = require("./build.js");

// Decode BPS independently and verify all three checksums.
function apply(base,patch) {
  assert.equal(patch.subarray(0,4).toString(),"BPS1");
  const end=patch.length-12;
  assert.equal(patch.readUInt32LE(end),crc32(base));
  assert.equal(patch.readUInt32LE(end+8),crc32(patch.subarray(0,-4)));
  let i=4;
  function number() {
    let result=0, shift=0;
    for (;;) {
      assert(i<end && shift<=28);
      const n=patch[i++];
      result+=((n&127)+(shift===0?0:1))*2**shift;
      if(n>=128) return result;
      shift+=7;
    }
  }
  assert.equal(number(),base.length);
  const target=Buffer.alloc(number());
  assert.equal(number(),0);
  let pos=0;
  while (i<end) {
    const command=number(), length=(command>>>2)+1;
    assert(pos+length<=target.length);
    if ((command&3)===0) base.copy(target,pos,pos,pos+length);
    else {
      assert.equal(command&3,1);
      assert(i+length<=end);
      patch.copy(target,pos,i,i+length);
      i+=length;
    }
    pos+=length;
  }
  assert.equal(pos,target.length);
  assert.equal(crc32(target),patch.readUInt32LE(end+4));
  return target;
}

async function test(file) {
  const a=Buffer.alloc(32768), b=Buffer.from(a);
  b[0]=1;b[128]=2;b[32767]=3;
  assert.deepEqual(apply(a,encode(a,b)),b);
  await assert.rejects(build(a),/B8CE/);
  if (!file) return;
  const clean=fs.readFileSync(file);
  const patched=await build(clean);
  const patch=fs.readFileSync(__dirname+"/../dist/Cards-May-Cry-Action.bps");
  assert(apply(clean,patch).equals(patched));
  const bundled=fs.readFileSync(__dirname+"/../iphone/Action.bps");
  const digest=fs.readFileSync(__dirname+"/../iphone/target.sha256","utf8").trim();
  assert.equal(require("node:crypto").createHash("sha256").update(apply(clean,bundled)).digest("hex"),digest);
  const old=apply(clean,fs.readFileSync(__dirname+"/fixtures/Preview04.bps"));
  assert(apply(old,fs.readFileSync(__dirname+"/../iphone/Upgrade04.bps")).equals(apply(clean,bundled)));
  await assert.rejects(build(patched),/clean original/);
  for(const start of [0x19350,0x77e10,0x1e854]){
    assert.equal(patched.readUInt32LE(start),0x47184b00);
    const addr=patched.readUInt32LE(start+4);
    assert((addr&1) && addr>=0x09ff0001 && addr<0x0a000000);
  }
  const task=0x1edae40;
  assert.equal(patched.readUInt32LE(task+20),0x1bc);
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
