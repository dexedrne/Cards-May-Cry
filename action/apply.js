"use strict";
const assert = require("node:assert/strict");
const {crc32} = require("node:zlib");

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
  let pos=0,relative=0;
  while (i<end) {
    const command=number(), length=(command>>>2)+1;
    assert(pos+length<=target.length);
    if ((command&3)===0) base.copy(target,pos,pos,pos+length);
    else if ((command&3)===2) {
      const delta=number();
      relative+=(delta&1?-1:1)*(delta>>>1);
      assert(relative>=0 && relative+length<=base.length);
      base.copy(target,pos,relative,relative+length);
      relative+=length;
    } else {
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

module.exports=apply;
