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
function hud(source,target) {
  const start=0xb20d20,end=start+1742;
  const {frames,at}=records(source,start,3,3);
  // Indexed directly in the player's palette. Keep the face in the gauge
  // across normal, damage and low-HP expressions.
  const head=[
    ".................9.......",
    ".............9..9b9...99.",
    "............9b99ab9.99b9.",
    "........9..9b8baaa99ab9..",
    "....99..9bbbaaa7a8bbab9..",
    ".....9bbaaa77abbba7aa799.",
    "...99.9abbbbbaa77aa7ab89.",
    "...9b77aa7777aabbb779ba9.",
    "....9bbaabbbbba7aa7b77ab9",
    "..997aa777aa77aba7ab978b9",
    "...9abbaabbbaaba7ba7b9ab9",
    ".997aa77ba77ab79ba7ba9aa9",
    "..9baabaa7ab8a7ba7ba79ba9",
    "...97777a7aba7ba7badc7aa9",
    "..9baa77babab7a7dc779ca79",
    "...977a979ba7c7cdddddda9.",
    "..99aa9dc7a7d9997dd997d9.",
    "...9a79cd7adff1efddfe1d9.",
    "..9a779cd77ddfeefddfeec9.",
    "...99a7979ddddddddddcdd9.",
    "...9a7779ccddddddddddcd9.",
    "..1119791ccddddddddddd9..",
    "1222419111ccdddd977dd9...",
    ".1111441111ccd8ddddd9....",
    "....11224111cccdddd91121.",
    ".......112241119999111...",
  ];
  const expressions=[
    [],
    ["7ddccddccd7","d977ddd79dd","d9919dc119d","ddccdddcddd","dddddddcddc","dddddddcddd","ddd99199ddd","ddd9fff9ddd","ddd97779dd9"],
    ["7ccddddd77d","d997cdd799d","dddccdddcdd","df119dd911d","dd33dddcddc","dddddddcddd","dddddddcddd","dddddddaddd","dddd7997dd9"]
  ];
  assert(head.length===26 && head.every(row=>/^[.1-9a-f]{25}$/.test(row)));
  assert(expressions.flat().every(row=>/^[1-9a-f]{11}$/.test(row)));
  const portraits=new Set();
  for(const [frame,pieces] of frames.entries()) {
    const map=frameMap(pieces,at,end);
    const tiles=new Set();
    for(const [key,ids] of map) {
      const x=(key&1023)-512+3,y=(key>>10)-256+9;
      for(const id of ids) { put(target,id,0); tiles.add(id); }
      const shade=expressions[frame][y-20]?.[x-14] ?? head[y-6]?.[x-3];
      if(shade && shade!==".") put(target,ids[0],parseInt(shade,16));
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
  // This profile uses a single pixel for each eye highlight and hair tip.
  // Sampling the atlas at that scale used to drop the eye entirely.
  const profile=[
    "..........9.....",
    ".........9b9....",
    ".....99.9b89.9..",
    ".....9b9b8a99b9.",
    "..99.9b8ba7ab9..",
    "..9bba77ab8ba99.",
    ".99aab88ba77aba9",
    ".9ab877aa7b8bb9.",
    "..97ab8b7ab7aa9.",
    ".9b8b7aaba7b7bb9",
    "9ba7cb8a7ba7aa9.",
    ".97997a997b7bb9.",
    ".9e1dc79d7aa79..",
    ".9efdd7dc7abbb9.",
    ".9ddddd999aa99..",
    "..9cdddc977b9...",
    "..9ddd991.99....",
    "...9991.........",
  ];
  assert(profile.length===18 && profile.every(row=>/^[.1-9a-f]{16}$/.test(row)));
  const side=Array.from(profile.join(""),c=>c==="."?0:parseInt(c,16));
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
    const head=/^sor1ll(00|01|02|50)$/.test(name) ? side :
      sprites[{ff:0,fl:1,ll:2,bl:3,bb:4}[name.slice(4,6)]??0];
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
      const sideRun=name==="sor1ll02";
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
        if((standing || sideRun) && y>=0 && y<(head===side?18:17) && x>=(sideRun?-5:-3) && x<=18) {
          const shade=x>=0 && x<16?head[y*16+x]:0;
          // On a run the back arm passes behind the head. Keep its outline
          // and the shoulder instead of clearing the entire sprite rectangle.
          if(shade || y<10 || (y<15 && (standing || x<12 || (c>=9 && c<=11)))) {
            writes.set(id,shade);
            continue;
          }
        }
        if(blade.has(key) || gold.has(key)) continue;
        if(sideRun && y>=10 && y<15 && x>=12 && x<=18 && c) {
          writes.set(id,c===2 || c===3 || c===6 ? 2 : 1);
          continue;
        }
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
  hud(source,target);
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
