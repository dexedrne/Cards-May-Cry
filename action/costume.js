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
const colors = [0x428484,0x171626,0x514e60,0xb2bdd2,0x222234,0x49465a,0x716c80,0xd32934,
                0xffeba7,0x31151a,0xb55c16,0xffbf37,0xee9658,0xffdab4,0x1d65dd,0xfffbf8];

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
  // Native-size swept bangs for the two forward angles.
  const fringe=[
    [
      ".......9...9......",
      "......9b9.9b9.....",
      "...999bba9bba99...",
      "...9b88bbbb8bb9...",
      "..99abbbbbaabb99..",
      ".9bbaaaab888bbb99.",
      "99bb88bbbbbaabbb9.",
      "9abbbbaabbbbaabbb9"
    ],
    [
      "...9...99.........",
      "..9b999b99........",
      "..9bb9b8bb999.....",
      "999b88bbbabb99....",
      "9bbaabbb888bbb99..",
      "99b88bbaabbbbbbb9.",
      ".9bbbb88bbbabbbbb9",
      "99abbbbaab88bbbb99"
    ]
  ];
  return [[90,295],[374,585],[675,874],[957,1153],[1240,1447]].map(([l,r],pose)=>{
    const out=[];
    for(let y=0;y<18;y++) for(let x=0;x<18;x++) {
      let a=Math.floor(l+(x+0.5)*(r-l)/18), b=Math.floor(106+(y+0.5)*220/18);
      const samples=[[0,0],[2,1],[-2,1],[0,-2],[1,2]].map(([dx,dy])=>color(a+dx,b+dy));
      out.push(samples.sort((a,b)=>samples.filter(c=>c===b).length-samples.filter(c=>c===a).length)[0]);
    }
    if(fringe[pose]) {
      assert(fringe[pose].every(row=>/^[.89ab]{18}$/.test(row)));
      for(const [i,c] of [...fringe[pose].join("")].entries()) out[i]=c==="."?0:parseInt(c,16);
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

// The HP gauge uses the player's 16 colors and three independent sprite frames.
// Use the first portrait for the shared outline in the 32x32 tile blocks.
function hud(source,target) {
  const raw=execFileSync("magick",["png:"+path.join(__dirname,"../art/Hud.png"),"-depth","8","rgb:-"],{maxBuffer:5e6});
  assert.equal(raw.length,2172*724*3);
  const start=0xb20d20,end=start+1742;
  const {frames,at}=records(source,start,3,3);
  // One stable hairline around three 10x9 expressions. At this scale
  // sampling each head independently makes the spikes jump on hit.
  const features=[
    [
      "..bccaa.b.",
      ".c999db99.",
      "cdff1ddf1.",
      "ddfeeddfe.",
      "ddddddcdd.",
      "dddddddad.",
      "ddcaaacdd.",
      "cddddddd..",
      "accaadd..."
    ],
    [
      "..bccaa.b.",
      ".c9ccdb9c.",
      "cdc99dd99.",
      "d99dddcdd.",
      "dddddddad.",
      "dddcaacdd.",
      "ddafff3ad.",
      "cddcaacd..",
      "accaadd..."
    ],
    [
      "..bccaa.b.",
      ".ca22ab2a.",
      "c33333333.",
      "c9113d319.",
      "dd33ddcdd.",
      "dddddddad.",
      "dddcaacdd.",
      "cddddddd..",
      "accaadd..."
    ]
  ];
  assert(features.every(rows=>rows.length===9 && rows.every(row=>/^[.1-9a-f]{10}$/.test(row))));
  const pick=(x,y)=>{
    const i=(y*2172+x)*3,r=raw[i],g=raw[i+1],b=raw[i+2];
    if(g>r+55 && g>b+55) return 0;
    if(r<88 && b<82) return 9;
    if(b>r+28) return r>110?3:14;
    if(b>205 && g>209) return 15;
    if(b>124 && r>200) return 13;
    if(b>80 && r>198 && g<175) return 12;
    if(r>244 && g>193) return 8;
    return r>=206?11:10;
  };
  const portraits=new Set();
  for(const [frame,pieces] of frames.entries()) {
    const map=frameMap(pieces,at,end);
    const tiles=new Set();
    for(const [key,ids] of map) {
      const x=(key&1023)-512+3,y=(key>>10)-256+9;
      for(const id of ids) { put(target,id,0); tiles.add(id); }
      if(x<1 || x>=29 || y<7) continue;
      const samples=new Uint8Array(16);
      for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++)
        samples[pick(80+(x-1)*20+i*4,74+(y-7)*23+j*4)]++;
      let color=samples.indexOf(Math.max(...samples));
      if(samples[9]>=7 && samples[0]<16) color=9;
      const hint=features[frame][y-20]?.[x-13];
      if(hint && hint!==".") color=parseInt(hint,16);
      if(color===11 && (y===13 && x>=12 && x<=17 || y===15 && x>=17 && x<21 ||
         y===16 && x>=9 && x<=12 || y===17 && x>=7 && x<=9 || y===11 && x===19)) color=8;
      put(target,ids[0],color);
    }
    assert.equal(tiles.size,(frame?17:18)*64);
    const pixels=Buffer.from(Array.from(tiles,id=>pixel(target,id)));
    assert(pixels.includes(11) && pixels.includes(13));
    portraits.add(hash(pixels));
  }
  assert.equal(portraits.size,3);
  assert(target.subarray(start,at).equals(source.subarray(start,at)));
}

function convert(source,sprites) {
  const target=Buffer.from(source);
  let total=0,changed=0;
  for(const line of fs.readFileSync(path.join(__dirname,"sora.tsv"),"utf8").trim().split("\n")) {
    const [name,o,s,n,a]=line.split(/\s+/),start=Number(o),end=start+Number(s);
    const {frames,at}=records(source,start,+n,+a);
    // Strike Raid's separate flying Keyblade has no player pixels.
    if(name==="sor1ll68w") {
      assert(target.subarray(start,end).equals(source.subarray(start,end)));
      continue;
    }
    const head=sprites[{ff:0,fl:1,ll:2,bl:3,bb:4}[name.slice(4,6)]??0];
    const writes=new Map();
    for(const pieces of frames) {
      total++;
      const map=frameMap(pieces,at,end), visible=new Map();
      for(const [key,ids] of map) visible.set(key,ids.map(i=>pixel(source,i)).find(Boolean)||0);
      const anchor=locate(visible);
      if(!anchor) { assert.equal(pieces.length,0); continue; }
      changed++;
      const [cx,top]=anchor;
      for(const [key,ids] of map) {
        const x=(key&1023)-cx+9,y=(key>>10)-top,c=visible.get(key);
        if(!c) continue;
        const id=ids.find(i=>pixel(source,i));
        // Transfer locks only to existing hair. Retain each pose’s eyes
        // and the silhouettes of the gloves and weapon in front of the face.
        if(x>=-1 && x<=19 && y>=0 && y<=16 && (c===10||c===11)) {
          const shade=x>=0 && x<18 ? head[y*18+x] : 0;
          if(shade===8) writes.set(id,8);
          else if(shade===15) {
            const streak=x>0 && head[y*18+x-1]===15 || x<17 && head[y*18+x+1]===15;
            writes.set(id,streak?8:11);
          } else if(shade===10 || shade===9) writes.set(id,10);
          else if(shade===11 || c===10 && y<10) writes.set(id,11);
        } else if(c===9 && y<11 && [-1024,1024,-1,1].every(d=>visible.get(key+d))) {
          writes.set(id,y<7?11:10);
        } else if(y>=15 && y<29) {
          if(c===14) writes.set(id,y<=18 && (((x>>1)^y)&1)?1:3);
          else if(c===3) writes.set(id,15);
          else if(c===2 && y<24 && x>5 && x<16) writes.set(id,(x+y)&2?1:15);
        } else if(y>=32 && (c===11||c===8)) writes.set(id,c===11?7:15);
      }
      // Shape the crest on unobstructed walking and standing frames only.
      const crest = name.endsWith("01") || (pieces===frames[0] &&
        (name.endsWith("00") || name==="sor1ll50"));
      if(crest) {
        for(const [key,ids] of map) {
          const x=(key&1023)-cx+9, y=(key>>10)-top;
          if(y<0 || y>7 || x < -3 || x>=21) continue;
          const c=visible.get(key), shade=x>=0 && x<18 ? head[y*18+x] : 0;
          if(c && (c<9 || c>11)) continue;
          if(!shade && y>=6) continue;
          const id=c?ids.find(i=>pixel(source,i)):ids[0];
          writes.set(id,shade===15?8:shade);
        }
      }
    }
    for(const [id,c] of writes) put(target,id,c);
    assert(target.subarray(start,at).equals(source.subarray(start,at)));
  }
  colors.forEach((c,i)=>target.writeUInt16LE((c>>19)|((c>>11&31)<<5)|((c>>3&31)<<10),0xf683a4+i*2));
  portraits(source,target);
  hud(source,target);
  assert.equal(total,553);
  assert.equal(changed,550);
  console.error(changed,"hair masks across",total,"animation frames");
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
