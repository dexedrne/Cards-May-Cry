"use strict";
// Convert an original five-angle sprite atlas into a local Preview 12 costume.
// Layout from Pheenoh/khcom config/assets/sprites_{sora,fld,btl,evt,continue}.yaml.
const fs = require("node:fs"), path = require("node:path");
const {execFileSync} = require("node:child_process");
const {createHash} = require("node:crypto");
const {encode} = require("./build.js");
const apply = require("./apply.js");
const assert = require("node:assert/strict");
const hash = data => createHash("sha256").update(data).digest("hex");
const colors = [0x428484,0x0e0d19,0x4e506e,0xb8c4db,0x181726,0x303149,0x7b81a1,0xa0561f,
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
  // Paint at native resolution so the upper lash, iris and catchlight
  // survive palette conversion. The far eye is narrower in three-quarter view.
  const near=["888211118","121111111","1dc1afbc1","8ccaabbc8","78dabbc87","778888877"];
  const far=["811128","111112","1afbc8","8aabc8","8abbc8","788887"];
  const closed=["8888888","7777788","7888877","2111112","7888877","7777777"];
  const lips=["777222277","772111127","771993317","778999927","777888877"];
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
        const blink=pose===4 ? index===0 : state===2;
        const squint=pose!==4 && state===1;
        const stern=pose===2 || pose===3 || pose===5;
        if(y>=40 && y<=45) {
          const row=y-40;
          const u=x-28,v=x-43;
          const eye=near[row][u] ?? far[row][v];
          if(eye) {
            const shade=blink ? closed[row][v>=0?v:u*6>>3] :
              squint && row<=2 ? (row===2?"1":"8") : eye;
            c=parseInt(shade,16);
          }
        }
        if(stern && x>=29 && x<=36 && y===37+Math.floor((x-29)/3)) c=2;
        if(x>=35 && x<=43 && y>=53 && y<=57) {
          const open=pose===4 ? index : state>=3 ? state-2 : 0;
          const u=x-35;
          if(open) c=parseInt(lips[open===1 && y>=55?4:y-53][u],16);
          else if(y===54) c=u===0 || u===8 ? 7 : stern?2:9;
          else if(!stern && y===53 && u<=1) c=9;
          else if(y===55 && u>=3 && u<=5) c=8;
        }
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
  // Six rows of the OAM canvas sit above the visible HUD. Keep all
  // three expressions inside the remaining 26 rows.
  const head=[
    ".................9..........",
    "........9....9..9b9.........",
    ".......9b9999b99ab9..99.....",
    ".....9.9b8ba7b8ba7999b9.....",
    "..9..9b977b88ba78bbba79.....",
    "..99.978888ba7ab8b7abb99....",
    "...9bbba77aab88b7abbaab79...",
    "9...9788888ba7a8ba7b8ba79...",
    "9ba9977aaa7ab8ba7b97b8ba79..",
    ".9abb888abb8ba97ab79abbb79..",
    "..97a7777abb7a9c779da7ab799.",
    ".99bbaabb7a979dc79ddd9ab79..",
    "9b8877aba979c999c9d919a799..",
    ".99a7aba79cd91119dc1f9971...",
    "..9bba797cdcd1fe1dd1efd1f1..",
    ".9b7a99cdcd9dfeefddfef91f1..",
    ".919a9d7cdddcdddd7dddd9f31..",
    "..19a79cdddcdddddddddd9f1...",
    "..179aa999cdddc999999c9f1...",
    "..1397a7a9cdddd9fff9d9f3....",
    "...1f9a7919cdddd999dd9f1....",
    "...13f97111ccddddddd9f3.....",
    "....13f11619ccdddd991f1.....",
    ".....13f3519dc999913f1......",
    "......113ff6dddd1ff31.......",
    ".........113ffff311.........",
  ];
  const expressions=[
    [],
    ["c99c9d919","9ccc9dc99","dc99cd9cc","d11ddcd11","cdddd7ddd","ddddddddd","ddd99999d","ddd9fff9d","ddd9999dd"],
    ["cc9c9d9cc","dc99cdd99","91119dc11","dfeefdfef","cdddd7dcc","ddddddddd","dddd9999d","ddd9dddd9","ddddddddd"]
  ];
  assert(head.length===26 && head.every(row=>/^[.1-9a-f]{28}$/.test(row)));
  assert(expressions.flat().every(row=>/^[1-9a-f]{9}$/.test(row)));
  const portraits=new Set();
  for(const [frame,pieces] of frames.entries()) {
    const map=frameMap(pieces,at,end);
    const tiles=new Set();
    for(const [key,ids] of map) {
      const x=(key&1023)-512+3,y=(key>>10)-256+9;
      for(const id of ids) { put(target,id,0); tiles.add(id); }
      const shade=expressions[frame][y-18]?.[x-14] ?? head[y-6]?.[x-2];
      if(shade && shade!==".") put(target,ids[0],parseInt(shade,16));
    }
    assert.equal(tiles.size,(frame?17:18)*64);
    const pixels=Buffer.from(Array.from(tiles,id=>pixel(target,id)));
    assert(pixels.includes(11) && pixels.includes(13));
    // Only the hit portrait closes both eyes.
    assert.equal(pixels.includes(14),frame!==1);
    portraits.add(hash(pixels));
  }
  assert.equal(portraits.size,3);
  assert(target.subarray(start,at).equals(source.subarray(start,at)));
}

// Wind-swept profile and raised hood for the field sprint. The same
// tiles face right when mirrored by the game.
const sprint = [
  "..........9.........",
  ".........9b9..9.....",
  "......9.9b8a99b9....",
  ".....9b9b8ba7ba9....",
  "...99b88bba7b8a79.9.",
  "..9b888ba7bb8ba7999.",
  ".9b8bba7bb88baa7ab9.",
  "9bba7abb8bba77abb79.",
  ".97b88bb7a7aba7a99..",
  ".9bba7a9ca9a77bba79.",
  "..9a9c9ddc97997799..",
  "..91119ddc99a799....",
  "..91efdc9dc997a9....",
  ".9ddefddc99119911...",
  "..9ddddcd913662241..",
  "..9c77dc913625541...",
  "...9dd9916255441....",
  "....99136244411.....",
];
assert(sprint.length===18 && sprint.every(row=>/^[.1-9a-f]{20}$/.test(row)));

// Relative head centers for crouch, takeoff, rise, apex, fall, landing, idle.
// The game mirrors the three left views for the remaining directions.
const jumps = {
  ff: [[-3,-27],[-3,-31],[0,-42],[0,-45],[0,-40],[-1,-25],[0,-39]],
  fl: [[-3,-26],[-5,-29],[-1,-42],[-5,-40],[-6,-37],[-7,-25],[-3,-38]],
  ll: [[-4,-29],[-8,-36],[-3,-45],[-6,-44],[-6,-36],[-12,-27],[-4,-39]],
  bl: [[-11,-32],[-10,-35],[-4,-43],[-7,-44],[-4,-41],[-9,-29],[-5,-39]],
  bb: [[3,-33],[2,-40],[0,-47],[0,-46],[-2,-38],[0,-35],[0,-40]],
};
const strides=[[-2,-38],[-7,-39],[-12,-41],[-10,-40],[-10,-38],[-7,-34],[-10,-40],[-10,-39]];
const cloth=[0,1,5,2,4,5,2,1,5,1,4,2,5,2,4,6];
const movement={
  ff:[
    ".........9......",
    "........9b9.9...",
    "....9..9b8979...",
    "...9b99b8a7b9...",
    ".9.9babb7bba999.",
    ".9b7aab7b8bbb79.",
    "..9abbab8a77a9..",
    ".97b8aba7abbba9.",
    "9bbaab8a7b87abb9",
    ".9a7b8ac7ba7ba9.",
    ".9b7ba7d7ac7ab9.",
    ".97a999dd999a79.",
    ".9acf1edde1fca9.",
    ".9ccfeeddeefcc9.",
    "..99dddcdddd99..",
    "....9dd77dd9....",
    ".....9cddc9.....",
    "......9999......",
  ],
  fl:[
    "..........9.....",
    "......9..9b9..9.",
    ".....9b99ba9999.",
    "....9b8baba7bb9.",
    ".9.9b8b7ab8ba799",
    ".99b8a7bb8baa7b9",
    "..9ba788ba77bb9.",
    ".99a8bba7abba799",
    "9b8abb8a7ba7abb9",
    ".9ab8a7d7a7b7a9.",
    ".9a7ba7c7b7a7bb9",
    ".97a9dc9119dd79.",
    "..91edcfefdd79..",
    "..9ddcdddddc979.",
    "..9dddddddc9a9..",
    "...9d77ddc979...",
    "....9dddc99.....",
    ".....9999.......",
  ],
  ll:[
    "..........9.....",
    "......9..9b9..9.",
    ".....9b99ba9999.",
    "....9b8baba7bb9.",
    ".9.9b8b7ab8ba799",
    ".99b8a7bb8baa7b9",
    "..9ba788ba77bb9.",
    ".99a8bba7abba799",
    "9b88ba7ba7a7bbb9",
    ".9ba7ba7a7bba79.",
    "..9797a7b7dc7ba9",
    "..911197ad79779.",
    "..91ef9a7dc979..",
    ".9ceef7cc99779..",
    "..9ddddd9.979...",
    "..9c77dc9..9....",
    "...9dd99........",
    "....99..........",
  ],
  bl:[
    "..........9.....",
    "......9..9b9..9.",
    ".....9b99ba9999.",
    "....9b8baba7bb9.",
    ".9.9b8b7ab8ba799",
    ".99b8a7bb8baa7b9",
    "..9ba788ba77bb9.",
    ".99a8bba7abba799",
    "9b8abb8a7bab8bb9",
    ".9ab8a77bba7ba9.",
    "..97ba7ab7ab7bb9",
    ".9b7a7bab7ba779.",
    ".97a7ba77ab7a9..",
    "..97ca7a7a7aa79.",
    "..9dc77a77a779..",
    "...9c9a7797a9...",
    "....9.979.99....",
    ".......9........",
  ],
  lean:[
    ".............9..",
    ".........9..9b9.",
    "........9b99b89.",
    ".....9.9b8bb8a9.",
    "....9b9b8a7ba799",
    "....9b8ba7a78bb9",
    ".99.9aa7ab8b879.",
    ".9bb77bb8aa7bb99",
    "..9ab8ba77aba7b9",
    ".9b8ba7ab87ab79.",
    "9bba7ba7a7ba7aa9",
    ".9797a7ca7dca79.",
    "..9a997a7d99a9..",
    "..971ef7dc979...",
    "..9deefdcc91....",
    "..9cdddd991.....",
    "...9d779........",
    "....999.........",
  ],
  bb:[
    ".........9......",
    "........9b9.9...",
    "....9..9b8979...",
    "...9b99b8a7b9...",
    ".9.9babb7bba999.",
    ".9b7aab7b8bbb79.",
    "..9abbab8a77a9..",
    ".97b8aba7abbba9.",
    "9bbaab8a7b87abb9",
    ".9a7bba77ba7ba9.",
    "9bb7aa7ab7aa7ab9",
    ".97ba7aba7ba779.",
    "..9a7ba77ab7a9..",
    ".97aaa7a7a7aa79.",
    "..97777a77a779..",
    "...9a9a7797a9...",
    "....9.979.99....",
    ".......9........",
  ],
};
for(const [angle,rows] of Object.entries(movement)) {
  assert(rows.length===18 && rows.every(row=>/^[.1-9a-f]{16}$/.test(row)));
  movement[angle]=Array.from(rows.join(""),c=>c==="."?0:parseInt(c,16));
}
// Sleeve endpoints in the same coordinates as the OAM pieces. Some
// foreshortened forearms were hidden behind the original, wider hair.
function sleeve(angle,frame,jump,x,y) {
  let strokes;
  if(!jump && angle==="ff") {
    const side=frame<4?1:-1;
    x*=side;
    strokes=[
      [[12,-22,6,-21]], [[12,-25,6,-24]],
      [[11,-36,6,-31],[6,-31,5,-24]], [[11,-31,7,-28],[7,-28,5,-23]]
    ][frame%4];
  } else if(jump && frame===3) {
    strokes={
      ff:[[-12,-39,-7,-35],[-7,-35,-5,-30],[12,-38,7,-34],[7,-34,5,-30]],
      fl:[[-11,-36,-8,-32],[8,-33,1,-29]],
      bl:[[-11,-32,-7,-30],[8,-35,2,-31]],
      bb:[[-12,-30,-6,-30],[12,-33,6,-31]]
    }[angle];
  }
  if(!strokes) return 0;
  let distance=Infinity;
  for(const [a,b,c,d] of strokes) {
    const dx=c-a,dy=d-b;
    const t=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    distance=Math.min(distance,Math.hypot(x-a-t*dx,y-b-t*dy));
  }
  return distance<1.35?5:distance<2?2:distance<2.6?1:0;
}

// Verify the assembled pose, including all overlapping 8x8 tiles. Only
// remove isolated tips. A loose hand or foot must fail the conversion.
function checkBody(map,writes,source) {
  const ink=new Set();
  for(const [key,ids] of map) if(ids.some(i=>writes.get(i) ?? pixel(source,i))) ink.add(key);
  const islands=[];
  for(const k of ink) {
    const group=new Set([k]);
    for(const p of group) {
      ink.delete(p);
      for(const delta of [-1025,-1024,-1023,-1,1,1023,1024,1025])
        if(ink.has(p+delta)) group.add(p+delta);
    }
    islands.push(group);
  }
  islands.sort((a,b)=>b.size-a.size);
  assert(islands[0].size>200);
  for(const stray of islands.slice(1)) {
    assert(stray.size<=6);
    for(const k of stray) for(const id of map.get(k)) writes.set(id,0);
  }
}

// Vexen's ice prison uses the boss palette. Its last two frames are pure
// flashes. Only replace the head inside the crystal, preserving the glints.
function frozen(source,target) {
  const start=0xc150d8;
  const {frames,at}=records(source,start,6,3);
  const ice=[4,1,1,3,1,2,2,2,4,1,2,3,3,4,2,13];
  for(const pieces of frames.slice(0,4)) {
    const map=frameMap(pieces,at,start+12818);
    for(let y=0;y<18;y++) for(let x=0;x<16;x++) {
      const [id]=map.get((y+214)*1024+x+501);
      const c=pixel(source,id);
      if(c===13 || !c) continue;
      const ink=movement.ll[y*16+x];
      if(ink || y<15) put(target,id,ice[ink]);
    }
  }
}

// These banks turn mid-swing. Use the pose, not just the bank direction.
// l = left, d = downward lunge, f = three-quarter, b = back, r = rear left.
// Keep the original rotation for inverted poses and faces behind the guard.
const swings={
  50:"lll..ddfdl..l", 54:"..flr", 55:"ld.dd", 56:"dldlrr",
  57:"ldldl", 58:"drrlldlr", 59:"flr..", 60:"..llrrbb",
  65:"lrr..ll...", 66:"lll....", 67:"ld..dl",
  70:"lll.llllddllrl", 71:"....rl....dlrr", 72:"bl..rrdd",
  73:"br...rrr.", 74:"d.dddrrlrrrl", 75:"...rdllbrll"
};
const facing={l:"ll",d:"lean",f:"fl",b:"bb",r:"bl"};

function convert(source,sprites,portrait) {
  const target=Buffer.from(source);
  let total=0,changed=0,fieldPoses=0;
  for(const line of fs.readFileSync(path.join(__dirname,"sora.tsv"),"utf8").trim().split("\n")) {
    const [name,o,s,n,a]=line.split(/\s+/),start=Number(o),end=start+Number(s);
    const {frames,at}=records(source,start,+n,+a);
    // Strike Raid's separate flying Keyblade has no player pixels.
    if(name==="sor1ll68w") {
      assert(target.subarray(start,end).equals(source.subarray(start,end)));
      continue;
    }
    const angle=name==="sora_keyblade" || name==="sora_gesture" ? "fl" : name.slice(4,6);
    const atlas=sprites[{ff:0,fl:1,ll:2,bl:3,bb:4}[angle]??0];
    const writes=new Map();
    const turns=angle==="ll"?swings[Number(name.slice(6))]:null;
    if(turns) assert.equal(turns.length,frames.length);
    const sprinting=name==="sor1ll02";
    const jump=name.endsWith("03");
    const offsets=sprinting ? strides : jump ? jumps[angle] : null;
    if(offsets) assert.equal(offsets.length,frames.length);
    for(const [frame,pieces] of frames.entries()) {
      total++;
      const map=frameMap(pieces,at,end), visible=new Map();
      for(const [key,ids] of map) visible.set(key,ids.map(i=>pixel(source,i)).find(Boolean)||0);
      const anchor=locate(visible);
      if(!anchor) { assert.equal(pieces.length,0); continue; }
      changed++;
      const [cx,top]=offsets ? [512+offsets[frame][0],256+offsets[frame][1]] : anchor;
      const walk=name.endsWith("01");
      const run=name.endsWith("02");

      const idle=pieces===frames[0] && (name.endsWith("00") || name==="sor1ll50");
      const standing=walk || idle;
      const turn=facing[turns?.[frame]];
      const redraw=turn || standing || run || jump || name==="sora_keyblade" || name==="sora_gesture" ||
        /^(00|05|07|10|11|15|20|21|22|23|24|25|27|28|29|51|53|61)$/.test(name.slice(6));
      const head=redraw?movement[turn || angle]:atlas;
      if(jump || run) fieldPoses++;
      const profile=sprinting || (jump && angle==="ll" && frame!==2 && frame!==6);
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
      const shoulder=walk ? [...visible].filter(([p,c])=>c && (p>>10)>=top+18 && (p>>10)<=top+23 &&
        Math.abs((p&1023)-cx)<=6).map(([p])=>p&1023) : [];
      const hip=walk ? Math.round(shoulder.reduce((a,b)=>a+b,0)/shoulder.length) : legs.length ? Math.round(legs.reduce((a,p)=>a+(p&1023),0)/legs.length) : cx;
      const waist=walk ? top+21 : legs.length ? Math.round(legs.reduce((a,p)=>a+(p>>10),0)/legs.length)-4 : top;
      const length=standing?14:run?10:8;
      const coat=walk || legs.length>=20 && waist-top>=21 && waist-top<=31;
      for(const [key,ids] of map) {
        const x=(key&1023)-cx+8,y=(key>>10)-top,c=visible.get(key);
        const id=c?ids.find(i=>pixel(source,i)):ids[0];
        const u=(key&1023)-hip,v=(key>>10)-waist;
        // These poses have no weapon. Keep the raised hands in the coat
        // palette and avoid treating their highlights as a blade.
        if(jump || run) {
          const shade=profile ? sprint[y]?.[x] : null;
          const ink=profile ? (shade && shade!=="." ? parseInt(shade,16) : 0)
            : x>=0 && x<16 && y>=0 && y<18 ? head[y*16+x] : 0;
          if(ink) { writes.set(id,ink); continue; }
          const arm=sleeve(angle,frame,jump,(key&1023)-512,(key>>10)-256);
          if(arm && (!c || c>=9 && c<=11)) { writes.set(id,arm); continue; }
          if(y<18) {
            // The gloves and elbows extend into the same rows as the hair.
            // Only clear the old hair, keeping the cuff and arm outlines.
            const hair=c>=9 && c<=11;
            const outside=x<0 || x>=16;
            const fringe=hair && y<14 && !outside || (hair || c===1) && y<=11 &&
              x>=-4 && x<20 && ![-1024,1024,-1,1].some(d=>[2,3,12,13,14,15].includes(visible.get(key+d)));
            if(c) writes.set(id,fringe ? 0 : c===15 ? 3 : cloth[c]);
            continue;
          }
          if(jump && c) {
            const chest=x-(angle==="ff"?8:5);
            let next=cloth[c];
            if(angle.startsWith("f") && Math.abs(chest)<=3 && y===21-Math.abs(chest)) next=3;
            else if(angle.startsWith("f") && chest===0 && y>21 && y<=25) next=6;
            else if(y>22 && y<29 && (c===4 || c===5) && (x===4 || x===10)) next=2;
            writes.set(id,next);
            continue;
          }
        }
        // On the first light swing the hilt passes behind his head.
        const behind=name==="sor1ll55" && frame===0 && x>=0 && x<16 && y>=0 && y<18;
        if(!offsets && !behind && (blade.has(key) || gold.has(key))) continue;
        // Inverted swings place both boots above the face. Don't mistake
        // them for more hair or leave the old bright trousers on screen.
        if(!redraw && c && (y<0 || x<0 || x>=16 || y>=18)) {
          writes.set(id,cloth[c]);
          continue;
        }
        if(redraw && y>=0 && y<18 && x>=-5 && x<=20) {
          const shade=x>=0 && x<16?head[y*16+x]:0;
          // Clear stray spikes while retaining the arm behind the head.
          const oldHair=c>=9 && c<=11;
          if(shade || (y<15 && (standing || oldHair || (x>=0 && x<(y<10?16:12))))) {
            writes.set(id,shade);
            continue;
          }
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
          const edge=(walk ? 4+Math.floor(v/3) : (standing?6:5)+(v>>2))-Math.abs(u-shift);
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
        // Keep the cuff glints and the silver fastener visible above the hem.
        if(run && c && y>=18 && y<26) {
          if(c===15) color=3;
          const dx=x-(angle==="ff" ? 8 : 5);
          if(angle.startsWith("f") && Math.abs(dx)<=3 && y===21-Math.abs(dx)) color=3;
          if(sprinting && y===18 && x>=8 && x<=10) color=x===9?3:6;
        }
        if(color!==c) writes.set(id,color);
      }
      if(run || jump || walk) checkBody(map,writes,source);
    }
    for(const [id,c] of writes) put(target,id,c);
    assert(target.subarray(start,at).equals(source.subarray(start,at)));
    for(const pieces of frames) if(pieces.length) {
      const map=frameMap(pieces,at,end);
      let edited=0;
      for(const ids of map.values()) if(ids.some(i=>pixel(source,i)!==pixel(target,i))) edited++;
      assert(edited>=32, name+" contains an unconverted pose");
    }
  }
  colors.forEach((c,i)=>target.writeUInt16LE((c>>19)|((c>>11&31)<<5)|((c>>3&31)<<10),0xf683a4+i*2));
  const pick=art(path.join(__dirname,"../art/Dialogue.png"),1024,1536,portraitColors);
  portraits(source,target,pick);
  hud(source,target);
  frozen(source,target);
  require("./title.js")(target,portrait);
  assert.equal(fieldPoses,75);
  assert.equal(total,564);
  assert.equal(changed,561);
  console.error(changed,"visible poses across",total,"animation frames");
  return target;
}

// US event and card-message scripts contain aligned pointers to UTF-16.
function renameDialogue(source,target) {
  const old=Buffer.from("Sora","utf16le"), name=Buffer.from("Roxas","utf16le");
  // Roxas adds seven pixels. Swap only separators in the ten crowded
  // US messages. Offsets count UTF-16 units before the substitution.
  const breaks=new Map([
    [0xfca39a,[26,32,42]], [0xff95d6,[37,44]],
    [0x1018602,[21,29]], [0x101e2a6,[25,29,50,59]],
    [0x101dc44,[39,57]], [0x102ad2c,[18,31,43,64]],
    [0xfdc024,[52,60,83,86]], [0x10215ce,[93,103]],
    [0xfc766a,[23,31]], [0x102adce,[15,32]]
  ]);
  const lines=new Map(), copies=[];
  for(let i=source.indexOf(old,0xf80000);i>=0;i=source.indexOf(old,i+old.length)) {
    let start=i;
    while(source.readUInt16LE(start-2)) start-=2;
    lines.set(start,0);
  }
  let to=0x1f00000;
  function append(from,end) {
    if(end===from) return;
    copies.push({from,to,length:end-from});
    to+=source.copy(target,to,from,end);
  }
  assert(target.subarray(to,to+0x10000).every(b=>b===255));
  for(const [first,end] of [[0xf80000,0x1030000],[0x1ee8008,0x1ee9200]]) {
    for(let ptr=first;ptr<end;ptr+=4) {
      const start=source.readUInt32LE(ptr)-0x08000000;
      if(!lines.has(start)) continue;
      if(!lines.get(start)) {
        lines.set(start,to);
        let from=start;
        for(let i=start;;i+=2) {
          if(!source.readUInt16LE(i)) { append(from,i+2); break; }
          const unit=(i-start)/2;
          if(breaks.get(start)?.includes(unit)) {
            append(from,i);
            const c=source.readUInt16LE(i);
            assert(c===32 || c===10);
            // Reuse the empty third row without pushing the next page down.
            if(start!==0x102adce || unit!==32) {
              target.writeUInt16LE(c===32?10:32,to);
              to+=2;
            }
            from=i+2;
          } else if(source.subarray(i,i+old.length).equals(old)) {
            append(from,i);
            to+=name.copy(target,to);
            from=i+old.length;
          }
        }
        assert(to<=0x1f10000);
        const text=target.toString("utf16le",lines.get(start),to);
        assert(text.includes("Roxas") && !text.includes("Sora"));
      }
      target.writeUInt32LE(0x08000000+lines.get(start),ptr);
    }
  }
  // One duplicate exclamation in the US bank is unreferenced.
  assert.deepEqual([...lines].filter(([,at])=>!at).map(([start])=>start),[0xfee02c]);
  return copies;
}

function main(game,atlas,out,portrait) {
  const source=fs.readFileSync(game);
  assert.equal(hash(source),fs.readFileSync(path.join(__dirname,"../iphone/target.sha256"),"utf8").trim(),"Use Action 12");
  const target=convert(source,heads(atlas),portrait);
  const patch=encode(source,target,renameDialogue(source,target));
  assert.deepEqual(apply(source,patch),target);
  fs.writeFileSync(out,patch,{flag:"wx"});
  console.log(hash(target));
}
if(require.main===module) main(...process.argv.slice(2));
