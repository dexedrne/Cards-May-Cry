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
const colors = [0x428484,0x0e0d19,0x434259,0xb8c4db,0x191825,0x303045,0x686781,0xa0561f,
                0xffedac,0x28141a,0xd68b33,0xffc963,0xe38b56,0xffcea1,0x2868d8,0xfffbf8];
const portraitColors=[0xffffff,0x110f18,0x48200c,0x914416,0xe69d37,0xffc958,0xffe59a,
  0xffc594,0xed915c,0xa34f2b,0x1838a6,0x418cfa,0xf8f4ef,0xa9b3c9,0x393951,0x222236];

function art(file,w,h,palette) {
  const raw=execFileSync("magick",["png:"+path.resolve(file),"-depth","8","rgb:-"],{maxBuffer:5e6});
  assert.equal(raw.length,w*h*3);
  return (x,y)=>{
    const i=(Math.floor(y)*w+Math.floor(x))*3,r=raw[i],g=raw[i+1],b=raw[i+2];
    if(g>r+55 && g>b+55) return 0;
    let closest=1,min=Infinity;
    for(let k=1;k<palette.length;k++){
      const c=palette[k],d=(r-(c>>16))**2+(g-(c>>8&255))**2+(b-(c&255))**2;
      if(d<min){closest=k;min=d;}
    }
    return closest;
  };
}

function heads(file) {
  const pick=art(file,1536,1024,colors);
  return [[24,312],[612,338],[639,914],[941,1215],[1244,1509]].map(([l,r])=>{
    const out=[];
    for(let y=0;y<18;y++) for(let x=0;x<16;x++) {
      const a=l+(x+.5)*(r-l)/16,b=340+(y+.5)*315/18;
      const c=pick(a,b);
      out.push(c===13 && y<10?8:c===12 && y<10?11:c);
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
function portraits(source,target,pick) {
  portraitColors.forEach((c,i)=>target.writeUInt16LE((c>>19)|((c>>11&31)<<5)|((c>>3&31)<<10),0x16149f8+i*2));
  function sample(x,y) {
    if(x<0||x>=60||y<0||y>=88) return 0;
    return pick((x+.5)*1024/60,(y+.5)*1536/88);
  }
  for(const [pose,[start,len,n,a]] of dialogue.entries()) {
    const {frames,at}=records(source,start,n,a);
    const filled=new Set();
    for(const [index,pieces] of frames.entries()) {
      const frame=frameMap(pieces,at,start+len);
      for(const [xy,ids] of frame) {
        const x=(xy&1023)-512+30, y=(xy>>10)-256+56;
        let c=sample(x,y);
        if(y>60 && (x<y-56 || x>119-y)) c=0;
        const state=index%5;
        const eye=(x>=29 && x<=35) || (x>=44 && x<=47);
        if(eye && y>=41 && y<=44 && ((pose===4 && index===0) || (pose!==4 && (state===1||state===2)))) {
          const blink=pose===4||state===2;
          if(blink || y<43) c=y===43 ? 1 : y===42 ? 9 : 7;
        }
        if((state===3||state===4||pose===4 && index>0) && x>=36 && x<=41 && y>=54 && y<=57) {
          const open=state===4||pose===4&&index===2;
          if(y===54) c=1;
          if(y===55) c=open?2:9;
          if(y===56&&open) c=9;
        }
        if((pose===2 || pose===3 || pose===5) && x>=29 && x<=35 && y===38+Math.floor((x-29)/3)) c=2;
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
function hud(source,target,pick) {
  const start=0xb20d20,end=start+1742;
  const {frames,at}=records(source,start,3,3);
  const palette=[0,1,9,7,10,11,8,13,12,7,14,14,15,3,2,4];
  const features=[
    ["1999..99.", "ff1edf1ed", "dfeeddfed", "ddddddcdd", "dddddd7dd", "..7777dd."],
    ["c7cd..77.", "dd19dd91d", "19dddcddc", "dddddd7dd", "dd9779ddd", "ddfff3ddd"],
    ["2222..22.", "333333333", "9113dd911", "d33dddcdd", "dddddd7dd", "ddd77dddd"]
  ];
  assert(features.every(rows=>rows.length===6 && rows.every(row=>/^[.1-9a-f]{9}$/.test(row))));
  const portraits=new Set();
  for(const [frame,pieces] of frames.entries()) {
    const map=frameMap(pieces,at,end);
    const tiles=new Set();
    for(const [key,ids] of map) {
      const x=(key&1023)-512+3,y=(key>>10)-256+9;
      for(const id of ids) { put(target,id,0); tiles.add(id); }
      if(x<1 || x>=29 || y<7) continue;
      let color=palette[pick((x-1)*36,12+(y-7)*49)];
      if(y>=29 && (x<8+(y-29)*2 || x>24-(y-29)*2)) color=0;
      const hint=features[frame][y-21]?.[x-14];
      if(hint && hint!==".") color=parseInt(hint,16);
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
      const walk=name.endsWith("01");
      const run=name.endsWith("02");
      const idle=pieces===frames[0] && (name.endsWith("00") || name==="sor1ll50");
      const standing=walk || idle;
      // The blade crosses both sleeves and boots. Keep its connected silver
      // pixels even when they lie below the hem or above the character.
      const silver=new Set(), blade=new Set(), legs=[];
      for(const [k,c] of visible) {
        if(c===3||c===15) silver.add(k);
        if(c>=4 && c<=6) legs.push(k);
      }
      for(const k of silver) {
        const cluster=new Set([k]);
        for(const p of cluster) {
          silver.delete(p);
          for(const d of [-1025,-1024,-1023,-1,1,1023,1024,1025])
            if(silver.has(p+d)) cluster.add(p+d);
        }
        const xs=[...cluster].map(p=>p&1023), ys=[...cluster].map(p=>p>>10);
        if(Math.max(...xs)-Math.min(...xs)>=12 || Math.max(...ys)-Math.min(...ys)>=12)
          for(const p of cluster) blade.add(p);
      }
      // The gold guard surrounds the hilt just beyond the silver blade.
      const guard=new Set();
      for(const k of blade) for(let j=-4;j<=4;j++) for(let i=-4;i<=4;i++) {
        const q=k+j*1024+i;
        if(visible.get(q)===8 && (q>>10)-top>=8 && (q>>10)-top<34) guard.add(q);
      }
      for(const p of guard) for(const d of [-1024,1024,-1,1])
        if(visible.get(p+d)===8 && ((p+d)>>10)-top<34) guard.add(p+d);
      const gold=new Set();
      for(const p of guard) for(let j=-2;j<=2;j++) for(let i=-2;i<=2;i++) {
        const q=p+j*1024+i;
        if([7,8,10,11].includes(visible.get(q))) gold.add(q);
      }
      // Track the hips from the trouser palette. The coat swings behind
      // running poses and stays clear of crouches and inverted attacks.
      const hip=legs.length ? Math.round(legs.reduce((a,p)=>a+(p&1023),0)/legs.length) : cx;
      const waist=legs.length ? Math.round(legs.reduce((a,p)=>a+(p>>10),0)/legs.length)-4 : top;
      const length=standing?14:run?10:8;
      const coat=legs.length>=20 && waist-top>=21 && waist-top<=31;
      for(const [key,ids] of map) {
        const x=(key&1023)-cx+8,y=(key>>10)-top,c=visible.get(key);
        const id=c?ids.find(i=>pixel(source,i)):ids[0];
        const u=(key&1023)-hip,v=(key>>10)-waist;
        if(standing && y>=0 && y<17 && x>=-3 && x<=18) {
          const shade=x>=0 && x<16?head[y*16+x]:0;
          if(shade || y<15) { writes.set(id,shade);continue; }
        }
        if(blade.has(key) || gold.has(key)) continue;
        if(!c && !(coat && v>=0 && v<length)) continue;
        let color=c;
        if(y>=0 && y<16 && x>=-2 && x<=18 && (c===10 || c===11)) {
          const shade=x>=0 && x<16?head[y*16+x]:0;
          color=[7,8,10,11].includes(shade)?shade:c;
        } else if(y>=15 || y>8 && (x<0 || x>=16)) {
          color=[0,1,2,2,4,5,2,1,5,1,4,2,5,2,4,6][c];
        }
        if(coat && v>=0 && v<length && (standing || c!==15 && c!==3)) {
          const shift=run && name.includes("ll")?v:0;
          const edge=(standing?6:5)+(v>>2)-Math.abs(u-shift);
          if(edge>=0 && !(v>=length-3 && Math.abs(u-shift)<v-length+4)) {
            color=!edge||v===length-1?1:edge===1?6:edge===2?5:4;
            if(!u && !name.includes("b") && v<length-2) color=2;
          }
        }
        if(standing && y>=17 && y<=23 && /^sor1f/.test(name)) {
          const dx=x-(name.startsWith("sor1ff")?8:5);
          if(y===20-Math.abs(dx) && Math.abs(dx)<=3 && c) color=3;
          if(!dx && y>20 && c) color=6;
        }
        if(color!==c) writes.set(id,color);
      }
    }
    for(const [id,c] of writes) put(target,id,c);
    assert(target.subarray(start,at).equals(source.subarray(start,at)));
  }
  colors.forEach((c,i)=>target.writeUInt16LE((c>>19)|((c>>11&31)<<5)|((c>>3&31)<<10),0xf683a4+i*2));
  const pick=art(path.join(__dirname,"../art/Dialogue.png"),1024,1536,portraitColors);
  portraits(source,target,pick);
  hud(source,target,pick);
  require("./title.js")(target);
  assert.equal(total,553);
  assert.equal(changed,550);
  console.error(changed,"visible poses across",total,"animation frames");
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
