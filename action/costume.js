"use strict";
// Convert an original five-angle sprite atlas into a local Preview 07 costume.
// Layout from Pheenoh/khcom config/assets/sprites_{sora,fld,btl,evt,continue}.yaml.
const fs = require("node:fs"), path = require("node:path");
const {execFileSync} = require("node:child_process");
const {createHash} = require("node:crypto");
const {encode} = require("./build.js");
const apply = require("./apply.js");
const assert = require("node:assert/strict");
const hash = data => createHash("sha256").update(data).digest("hex");
const colors = [0x428484,0x171626,0x514e60,0xb2bdd2,0x282631,0x454456,0x736e7a,0xac252c,
                0xe6dfe3,0x351719,0xab5c16,0xffbb36,0xee9560,0xffd09a,0x2070bb,0xfffbeb];

function heads(file) {
  const pixels = execFileSync("magick",["png:"+path.resolve(file),"-depth","8","rgb:-"],{maxBuffer:5e6});
  assert.equal(pixels.length,1536*1024*3);
  function color(x,y) {
    const i=(y*1536+x)*3, r=pixels[i],g=pixels[i+1],b=pixels[i+2];
    if(g>160 && r<80 && b<80) return 0;
    if(r<90 && b<75) return 9;
    if(b>r+30) return 14;
    if(b>190 && g>200) return 15;
    if(b>95 && r>200) return g>176?13:12;
    if(r>238 && g>185) return 15;
    return r>175 ? 11 : 10;
  }
  return [[90,295],[374,585],[675,874],[957,1153],[1240,1447]].map(([l,r],pose)=>{
    const out=[];
    for(let y=0;y<18;y++) for(let x=0;x<18;x++) {
      let a=Math.floor(l+(x+0.5)*(r-l)/18), b=Math.floor(106+(y+0.5)*220/18);
      const samples=[[0,0],[2,1],[-2,1],[0,-2],[1,2]].map(([dx,dy])=>color(a+dx,b+dy));
      out.push(samples.sort((a,b)=>samples.filter(c=>c===b).length-samples.filter(c=>c===a).length)[0]);
    }
    // Retain a one-pixel iris when downsampling the profile.
    if(pose===2) {
      out[12*18+4]=14;
      out[13*18+4]=14;
      out[13*18+3]=15;
    }
    return out;
  });
}

const sizes = [[8,8],[16,16],[32,32],[64,64],[16,8],[32,8],[32,16],[64,32],
               [8,16],[8,32],[16,32],[32,64]];
function records(source,start,count,anims) {
  let at=start;
  const word=()=>{const v=source.readUInt16LE(at);at+=2;return v;};
  const frames=[];
  for(let i=0;i<count;i++) {
    const n=word(), pieces=[];
    for(let j=0;j<n;j++) {
      const a=word(),b=word(),t=word();
      const [w,h]=sizes[(a>>14)*4+(b>>14)];
      pieces.push({w,h,x:b<<23>>23,y:a<<24>>24,flip:b>>12&3,tile:t&1023});
    }
    if(n) assert.equal(word(),0);
    frames.push(pieces);
  }
  for(let i=0;i<anims;i++){word();word();const n=word();at+=4*n;}
  return {frames,at};
}

function frameMap(pieces,block,end) {
  const map=new Map();
  for(const {w,h,x,y,flip,tile} of pieces) {
    for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
      const u=flip&1?w-1-i:i, v=flip&2?h-1-j:j;
      const index=block*2+64*(tile+(v>>3)*(w>>3)+(u>>3))+(v&7)*8+(u&7);
      assert(index<end*2);
      const xy=(y+j+256)*1024+x+i+512;
      if(!map.has(xy)) map.set(xy,[]);
      map.get(xy).push(index);
    }
  }
  return map;
}
const pixel=(data,n)=>data[n>>1]>>(4*(n&1))&15;
function put(data,n,c) {
  const shift=4*(n&1);
  data[n>>1]=(data[n>>1]&~(15<<shift))|(c<<shift);
}

// Find the densest tuft of hair. The shoes use these shades too, in much smaller groups.
function locate(pixels) {
  const hair=[];
  for(const [key,c] of pixels) if(c===10||c===11) hair.push(key);
  let center=0,best=0;
  for(const key of hair) {
    let n=0;
    for(const p of hair) if(Math.abs((p&1023)-(key&1023))<=8 && Math.abs((p>>10)-(key>>10))<=6) n++;
    if(n>best) {center=key;best=n;}
  }
  if(best<18) return null;
  const near=hair.filter(p=>Math.abs((p&1023)-(center&1023))<=10 && Math.abs((p>>10)-(center>>10))<=8);
  const xs=near.map(p=>p&1023),ys=near.map(p=>p>>10);
  return [Math.round((Math.min(...xs)+Math.max(...xs))/2),Math.min(...ys)-1];
}

// The six dialogue banks share a palette. The base tiles are shared with
// small animated eye and mouth overlays, so each tile must keep its address.
const dialogue=[
  [0x10d7e04,4838,10,4],[0x10d90ec,3598,5,2],[0x10d9efc,3206,5,2],
  [0x10dab84,3724,5,2],[0x10dba10,3120,3,2],[0x10dc640,4874,8,4]
];
function portraits(source,target) {
  const raw=execFileSync("magick",["png:"+path.join(__dirname,"../art/Dialogue.png"),"-depth","8","rgb:-"],{maxBuffer:5e6});
  assert.equal(raw.length,1126*1397*3);
  const palette=[0xffffff,0x160e15,0x48200c,0x9d510f,0xf9981e,0xffcb55,0xffec99,
    0xffe3c2,0xf8b779,0xb45b2f,0x204ac9,0x53cdfd,0xf8f4ef,0xb2bccc,0x565a70,0xe8090c];
  palette.forEach((c,i)=>target.writeUInt16LE((c>>19)|((c>>11&31)<<5)|((c>>3&31)<<10),0x16149f8+i*2));
  function sample(x,y) {
    if(x<0||x>=60||y<0||y>=88) return 0;
    const pos=3*(Math.floor((y+.5)*1397/88)*1126+Math.floor((x+.5)*15.82));
    const [r,g,b]=raw.subarray(pos,pos+3);
    if(g>r+55 && g>b+55) return 0;
    let closest=1,min=Infinity;
    for(let i=1;i<palette.length;i++){
      const c=palette[i],d=(r-(c>>16))**2+(g-(c>>8&255))**2+(b-(c&255))**2;
      if(d<min){closest=i;min=d;}
    }
    return closest;
  }
  for(const [pose,[start,len,n,a]] of dialogue.entries()) {
    const {frames,at}=records(source,start,n,a);
    const filled=new Set();
    for(const [index,pieces] of frames.entries()) {
      const frame=frameMap(pieces,at,start+len);
      for(const [xy,ids] of frame) {
        const x=(xy&1023)-512+30, y=(xy>>10)-256+56;
        let c=sample(x,y);
        const state=index%5;
        const eye=x>=31 && x<=37 ? 34 : x>=42 && x<=45 ? 43 : 0;
        if(eye && y>=32 && y<=36 && ((pose===4 && index===0) || (pose!==4 && (state===1||state===2)))) {
          const blink=pose===4||state===2;
          if(blink || y<35) c=y===34 ? 1 : y===33 ? 9 : 7;
        }
        if((state===3||state===4||pose===4 && index>0) && x>=35 && x<=40 && y>=42 && y<=45) {
          const open=state===4||pose===4&&index===2;
          if(y===42) c=1;
          if(y===43) c=open?2:9;
          if(y===44&&open) c=9;
        }
        if((pose===2 || pose===3 || pose===5) && x>=31 && x<=37 && y===29+Math.floor((x-31)/3)) c=2;
        for(const id of ids) if(!filled.has(id)) {
          put(target,id,c);
          filled.add(id);
        }
      }
    }
    assert(target.subarray(start,at).equals(source.subarray(start,at)));
  }
}

function convert(source,sprites) {
  const target=Buffer.from(source);
  let total=0,changed=0;
  for(const line of fs.readFileSync(path.join(__dirname,"sora.tsv"),"utf8").trim().split("\n")) {
    const [name,o,s,n,a]=line.split(/\s+/),start=Number(o),end=start+Number(s);
    const {frames,at}=records(source,start,+n,+a);
    const head=sprites[{ff:0,fl:1,ll:2,bl:3,bb:4}[name.slice(4,6)]??0];
    const writes=new Map();
    for(const pieces of frames) {
      total++;
      const map=frameMap(pieces,at,end), visible=new Map();
      for(const [key,ids] of map) visible.set(key,ids.map(i=>pixel(source,i)).find(Boolean)||0);
      const anchor=locate(visible);
      if(!anchor) continue;
      changed++;
      const [cx,top]=anchor;
      for(const [key,ids] of map) {
        const x=(key&1023)-cx+9,y=(key>>10)-top;
        const c=visible.get(key);
        if(x>=0 && x<18 && y>=0 && y<18) {
          const value=head[y*18+x];
          if(value || (y<15 && (c===9||c===10||c===11||c===12||c===13))) {
            for(const id of ids) if(pixel(source,id)) writes.set(id,0);
            if(value) writes.set(ids[0],value);
          }
        } else if(c && y>=16) {
          // White jacket, checker wrist trim, charcoal trousers and red shoe details.
          const id=ids.find(i=>pixel(source,i));
          if(y<28 && (c===14 || c===3)) writes.set(id,c===14?3:15);
          else if(y<25 && c===2 && x>6 && x<16) writes.set(id,(x+y)&2?1:15);
          else if(y>34 && c===11) writes.set(id,7);
        }
      }
    }
    for(const [id,c] of writes) put(target,id,c);
    assert(target.subarray(start,at).equals(source.subarray(start,at)));
  }
  colors.forEach((c,i)=>target.writeUInt16LE((c>>19)|((c>>11&31)<<5)|((c>>3&31)<<10),0xf683a4+i*2));
  portraits(source,target);
  assert.equal(total,565);
  assert.equal(changed,562);
  console.error(changed,"head placements across",total,"animation frames");
  return target;
}

function main(game,atlas,out) {
  const source=fs.readFileSync(game);
  assert.equal(hash(source),fs.readFileSync(path.join(__dirname,"../iphone/target.sha256"),"utf8").trim(),"Use Action 07");
  const target=convert(source,heads(atlas));
  const patch=encode(source,target);
  assert.deepEqual(apply(source,patch),target);
  fs.writeFileSync(out,patch,{flag:"wx"});
  console.log(hash(target));
}
if(require.main===module) main(...process.argv.slice(2));
