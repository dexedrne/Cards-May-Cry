"use strict";
// Convert an original five-angle sprite atlas into a local Preview 14 costume.
// Layout from Pheenoh/khcom config/assets/sprites_{sora,fld,btl,evt,continue}.yaml.
const fs = require("node:fs"), path = require("node:path");
const {execFileSync} = require("node:child_process");
const {createHash} = require("node:crypto");
const {encode} = require("./build.js");
const apply = require("./apply.js");
const assert = require("node:assert/strict");
const hash = data => createHash("sha256").update(data).digest("hex");
const colors = [0x428484,0x0e0d19,0x4e506e,0xb8c4db,0x181726,0x303149,0x7b81a1,0xa0561f,
                0xffeea2,0x28141a,0xe7922d,0xffc44b,0xe38b56,0xffcea1,0x2055c6,0xfffbf8];
const portraitColors=[0xffffff,0x110f18,0x48200c,0x914416,0xe69d37,0xffc958,0xffe59a,
  0xffc594,0xed915c,0xa34f2b,0x1838a6,0x418cfa,0xf8f4ef,0xa9b3c9,0x393951,0x222236];

function art(file,w,h,palette) {
  const raw=execFileSync("magick",["png:"+path.resolve(file),"-background","lime","-alpha","remove","-depth","8","rgb:-"],{maxBuffer:5e6});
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
  // The included design has native-size pixel art for each view.
  if(fs.readFileSync(file).equals(fs.readFileSync(path.join(__dirname,"../art/Roxas.png")))) return movement;
  const pick=art(file,1536,1024,colors);
  const views=[[24,312],[612,338],[639,914],[941,1215],[1244,1509]].map(([l,r])=>{
    const out=[];
    for(let y=0;y<18;y++) for(let x=0;x<16;x++) {
      const a=l+(x+.5)*(r-l)/16,b=340+(y+.5)*315/18;
      const c=pick(a,b);
      out.push(c===13 && y<10?8:c===12 && y<10?11:c);
    }
    return out;
  });
  return {ff:views[0],fl:views[1],ll:views[2],bl:views[3],bb:views[4]};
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
  // Six columns of 64×88 cells follow the US message frame tables in order.
  let cell=0;
  for(const [start,len,n,a] of dialogue) {
    const {frames,at}=records(source,start,n,a);
    target.fill(0,at,start+len);
    const layers=frames.map(pieces=>{
      const frame=frameMap(pieces,at,start+len);
      // Portrait origin is (30,56) inside the cell. frameMap biases signed coordinates.
      return Array.from({length:64*88},(_,i)=>frame.get(((i>>6)+256-56)*1024+(i&63)+512-30));
    });
    const images=layers.map(layer=>{
      const col=cell%6*64,row=Math.floor(cell/6)*88;
      const image=Buffer.alloc(layer.length);
      for(let i=0;i<layer.length;i++) {
        image[i]=pick(col+(i&63),row+(i>>6));
        // Surprise reveals its base mouth last. Leave hidden tiles for that frame.
        if(layer[i]) put(target,layer[i][0],image[i]);
      }
      cell++;
      return image;
    });
    // Recompose after all writes so a shared tile cannot silently erase a blink.
    for(const [i,layer] of layers.entries()) {
      const visible=Buffer.from(layer.map(ids=>ids?.map(id=>pixel(target,id)).find(Boolean) || 0));
      assert(visible.equals(images[i]),"Dialogue tile conflict or clipping in cell "+(cell-n+i));
    }
    assert.equal(new Set(images.map(hash)).size,n,"Duplicate dialogue frames");
    assert(target.subarray(start,at).equals(source.subarray(start,at)));
  }
  assert.equal(cell,36);
}

// The HP gauge uses the player's 16 colors and three independent sprite frames.
function hud(source,target) {
  const start=0xb20d20,end=start+1742;
  const {frames,at}=records(source,start,3,3);
  // The native gauge supplies the silver rim. Row zero is above the screen.
  const head=[
    "..........................",
    "..........................",
    ".............999999.......",
    "...........9988888999.....",
    ".........99bba888ab899....",
    ".......99888baa88888a99...",
    ".....99b88abaaabbbaa99....",
    "....988ba88b888aaa88899...",
    "...988aa8b8aab88888bb99...",
    "..988ba8a9b8baaa99999.....",
    ".98ba9b8a99b88bbaab8899...",
    ".9a998a8ac99b88b999999....",
    "..98a997bcdd999b9cc9a99...",
    ".9ba9dd9a911119b91119b9...",
    "..99dc79b9ff1ed99f1e999...",
    "..199cd9a9dfeedddfee91....",
    "..119999b9dddddddcdd91....",
    "..1119b99cdd999999dd91....",
    "..1151a99ccdd9fff9dd91....",
    "..15119999dcdd999dd911....",
    "...1551559dcdddddd911.....",
    "....155155c999ddd911......",
    ".....115515cdd99911.......",
    "......11551cdd9111........",
    ".......11111cd911.........",
    "..........11cd............",
  ];
  // Both character indexes use this 32x32 card and its own palette.
  const card=0x10555ec;
  assert.equal(records(source,0x10555d8,1,1).at,card);
  target.copy(target,0x1612198,0xf683a4,0xf683c4);
  for(let y=0;y<32;y++) for(let x=0;x<32;x++) {
    const id=card*2+((y>>3)*4+(x>>3))*64+(y&7)*8+(x&7);
    if(!pixel(source,id)) continue;
    const shade=head[y-3]?.[x-3];
    put(target,id,parseInt(shade,16) || (y<18?2:4));
  }

  const expressions=[
    [],
    ["99b88b9999","d9dd9b9c99","dd99d99ddd","9111ddd911","9ddd9dd1dd","dddddddccd","dddd9999dd","cdd9fff9dd","cdd99999d9"],
    ["99b88b9999","ddd99b9ccd","999d9b9d99","d111d99111","dfeedddfee","dddddddccd","dddddddddd","cddd999ddd","cdd9ddd9d9"],
  ];
  assert(head.length===26 && head.every(row=>/^[.1-9a-f]{26}$/.test(row)));
  assert(expressions.slice(1).every(rows=>rows.length===9));
  assert(expressions.flat().every(row=>/^[1-9a-f]{10}$/.test(row)));
  const portraits=new Set();
  for(const [frame,pieces] of frames.entries()) {
    const map=frameMap(pieces,at,end);
    const tiles=new Set();
    for(const [key,ids] of map) {
      const x=(key&1023)-512+3,y=(key>>10)-256+9;
      for(const id of ids) { put(target,id,0); tiles.add(id); }
      const shade=expressions[frame][y-17]?.[x-13] ?? head[y-6]?.[x-3];
      if(shade && shade!==".") put(target,ids[0],parseInt(shade,16));
    }
    assert.equal(tiles.size,(frame?17:18)*64);
    assert.equal(components(map,i=>pixel(target,i)).length,1,"Detached portrait pixels");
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
    "...9....9...........",
    "...9b9..9b9.........",
    "9...98899b899.......",
    "9b9..9bb888bb9......",
    "9b8b99aaaabb8b9.....",
    ".9b888888baab8b9....",
    "..97bbbbaa8bba9.....",
    "99b88aa9bb8ba79.....",
    ".9bba99c9bbaab79....",
    ".979cc9c9babaa9.....",
    "..9c1111cdc9ab9.....",
    "..9d1ef9dc9a79......",
    "..9deefddc9ab911....",
    ".9cdddddc9a7912211..",
    "..9dddcdc9791366241.",
    "..979ddc9913625541..",
    "...9ddc913625541....",
    "....99916255411.....",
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
const sprintPixels=Array.from(sprint.join(""),c=>parseInt(c,16)||0);
const movement={
  ff:[
    "..........9.....",
    ".......9.9b9..9.",
    ".....99b98b9.9b9",
    "...99b888ba99b89",
    "..9b88bbb88bb8a9",
    ".9b8babbab888ba9",
    "9bbab8baabb988b9",
    ".97b8a9b9abbaa79",
    ".9ab9cc9bd9abba9",
    "9bb9c99c9cc9a979",
    ".9a9111dd9111a9.",
    ".9cd1efdddef1c9.",
    ".9cdfeedddeefc9.",
    "..9cddddcdddd9..",
    "...9cddddddc9...",
    "....9dd99dd9....",
    ".....9cddd9.....",
    "......9999......",
  ],
  fl:[
    "....9...........",
    ".9.9b9.9........",
    "9b99b89b999.....",
    ".9b8bb8888b99...",
    ".9ab8bbbaab8b9..",
    "9bbbbb88bbab8b9.",
    "9b889bbaabb8bab9",
    "97aabba9b9a8b79.",
    "9abba9dbc9bba9..",
    ".9ba9cc99c97ba9.",
    ".9c11d9111c9ab9.",
    ".9deddd1efdc979.",
    ".9fedddeefdc9a9.",
    ".9ddcdddddc9a9..",
    "..9dddddddc99...",
    "...9d99ddc99....",
    "....9cdd99......",
    ".....999........",
  ],
  ll:[
    "...9....9.......",
    "...9b9..9b9.....",
    "9...98899b899...",
    "9b9..9bb888bb9..",
    "9b8b99aaaabb8b9.",
    ".9b888888baab8b9",
    "..97bbbbaa8bba9.",
    "99b88aa9bb8ba79.",
    ".9bba99c9bbaab79",
    ".979cc9c9babaa9.",
    "..9c1111cdc9ab9.",
    "..9d1ef9dc9a79..",
    "..9deefddc9ab9..",
    ".9cdddddc9a79...",
    "..9dddcdc979....",
    "..979ddc99......",
    "...9ddc9........",
    "....999.........",
  ],
  bl:[
    "...9....9.......",
    "...9b9..9b9.....",
    "9...98899b899...",
    "9b9..9bb888bb9..",
    "9b8b99aaaabb8b9.",
    ".9b888888baab8b9",
    "..97bbbbaa8bba9.",
    "9b888b97abba7a9.",
    ".9ba97bbbab8bb9.",
    ".979baab8b7abb79",
    "..9ab87abab7aa9.",
    "..9b79a7aab7b79.",
    "..9a9cab79aba9..",
    "..9dc9a9ba7a79..",
    "...9c979a7a79...",
    "....9.9a7979....",
    ".......9.9......",
    "................",
  ],
  lean:[
    "....9....9......",
    "....9b9..9b9....",
    ".9...98899b899..",
    ".9b9..9bb888bb9.",
    "9b8b99aaaabb8b9.",
    ".9b888888baab8b9",
    "..97bbbbaa8bba9.",
    "99b88aa9bb8ba79.",
    ".9bba99c9bbaab79",
    ".979cc9c9babaa9.",
    "..9c1111cdc9ab9.",
    ".9d1ef9dc9a79...",
    ".9deefddc9ab9...",
    "9cdddddc9a79....",
    ".9dddcdc979.....",
    ".979ddc99.......",
    "..9ddc9.........",
    "...999..........",
  ],
  bb:[
    "..........9.....",
    ".......9.9b9..9.",
    ".....99b98b9.9b9",
    "...99b888ba99b89",
    "..9b88bbb88bb8a9",
    ".9b8babbab888ba9",
    "9bbab8baabb988b9",
    ".97b8a9b9abbaa79",
    ".9bb8babbb79ab9.",
    "97bba7b8baab979.",
    ".9aa7baba78ba9..",
    ".97b7baa7a97b9..",
    "..9aba97bac9a9..",
    "..97a7ab9a9cd9..",
    "...97a7a979c9...",
    "....9797a9.9....",
    "......9.9.......",
    "................",
  ],
  // Short, swept locks leave space for the eye and ear at battle scale.
  battleProfile:[
    ".......9..9.....",
    "....999b99b9....",
    "..99b888b8b99.9.",
    ".9b88bbba888bb9.",
    "9bbbaa988bbba9..",
    ".9aab88bba888b9.",
    "99b88babbaabbb99",
    "9bbaab9bba9aa79.",
    ".9a97b9ca97bab79",
    ".99cc9cc9cc9aa9.",
    "..9c1111cdd9ab9.",
    "..9d1ef9dc9a79..",
    "..9deefddc9ab9..",
    ".9cdddddc9a79...",
    "..9dddddc979....",
    "..979ddc99......",
    "...9ddc9........",
    "....999.........",
  ],
};
for(const [angle,rows] of Object.entries(movement)) {
  assert(rows.length===18 && rows.every(row=>/^[.1-9a-f]{16}$/.test(row)));
  movement[angle]=Array.from(rows.join(""),c=>c==="."?0:parseInt(c,16));
}
// Keep the crown fixed as he leans into the strike or turns away.
const combatHeads={
  ll:movement.battleProfile,
  lean:movement.battleProfile.map((c,i)=>i<11*16 ? c : i%16===15 ? 0 : movement.battleProfile[i+1]),
  bl:movement.battleProfile.slice(0,7*16).concat(movement.bl.slice(7*16))
};

// Sleeve centerlines in local sprite coordinates. The smaller hood exposes
// gaps that the original hair covered. Paired strides use mirrored strokes.
const sleeves={
  ff02:[
    [[-12,-25,-9,-23],[-9,-23,-5,-21]], [[12,-25,6,-24]],
    [[11,-36,10,-30],[10,-30,6,-24]], [[11,-31,8,-28],[8,-28,5,-23]]
  ],
  fl02:{
    1:[[-11,-21,-5,-19]],
    2:[[-14,-24,-6,-22],[-6,-22,-3,-23]],
    3:[[-15,-23,-7,-21]],
    4:[[-14,-19,-8,-17]],
    5:[[3,-33,5,-29],[5,-29,2,-24]],
    6:[[3,-39,6,-33],[6,-33,1,-26]],
    7:[[1,-36,5,-31],[5,-31,1,-25]]
  },
  ll02:{2:[[-18,-23,-10,-21]],3:[[-16,-22,-8,-21]]},
  ff03:{
    0:[[-14,-18,-12,-13],[-12,-13,-7,-10]],
    1:[[-12,-23,-12,-17],[-12,-17,-7,-14]],
    3:[[-12,-39,-9,-35],[-9,-35,-7,-29],[12,-38,7,-34],[7,-34,5,-30]],
    4:[[-12,-30,-7,-25],[-7,-25,-5,-22]],
    5:[[-6,-7,5,-7]]
  },
  fl03:{
    0:[[-14,-16,-11,-11],[-11,-11,-6,-10]],
    1:[[-13,-21,-12,-16],[-12,-16,-8,-13]],
    3:[[-15,-34,-14,-26],[-14,-26,-8,-22],[8,-33,1,-29]],
    4:[[-15,-24,-12,-20],[-12,-20,-7,-18]],
    5:[[-16,-14,-14,-10],[-14,-10,-9,-8]]
  },
  ll03:{1:[[3,-28,2,-23]]},
  bl03:{
    0:[[-3,-23,-4,-18]],
    3:[[-14,-29,-7,-26],[8,-35,2,-31]],
    4:[[-12,-25,-6,-23]]
  },
  bb03:{3:[[-12,-30,-6,-30],[12,-33,6,-31]]}
};
function sleeve(name,frame,x,y) {
  if(name==="ff02" && frame>=4) { x=-x; frame-=4; }
  const strokes=sleeves[name]?.[frame];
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
function components(map,read) {
  const ink=new Set();
  for(const [key,ids] of map) if(ids.some(read)) ink.add(key);
  return groupsOf(ink,[-1025,-1024,-1023,-1,1,1023,1024,1025]);
}

function groupsOf(ink,steps) {
  const islands=[];
  for(const k of ink) {
    const group=new Set([k]);
    for(const p of group) {
      ink.delete(p);
      for(const delta of steps)
        if(ink.has(p+delta)) group.add(p+delta);
    }
    islands.push(group);
  }
  islands.sort((a,b)=>b.size-a.size);
  return islands;
}

// A glove touching hair or hanging by a single pixel can pass the silhouette check.
function checkSleeves(map,target,pose) {
  const cloth=new Set(), solid=new Set();
  for(const [k,ids] of map) {
    const c=ids.map(i=>pixel(target,i)).find(Boolean);
    if(c && c<7) cloth.add(k);
  }
  for(const k of cloth) {
    const block=[k,k+1,k+1024,k+1025];
    if(block.every(p=>cloth.has(p))) for(const p of block) solid.add(p);
  }
  const edges=[-1,1,-1024,1024];
  // Allow small cuff glints and folds outside the continuous coat.
  assert((groupsOf(cloth,edges)[1]?.size || 0)<7,pose+" detached limb");
  assert((groupsOf(solid,edges)[1]?.size || 0)<10,pose+" narrow sleeve");
}

function checkBody(map,writes,source,name,frame) {
  const islands=components(map,i=>writes.get(i) ?? pixel(source,i));
  assert(islands[0].size>200);
  for(const stray of islands.slice(1)) {
    // The charging flash has a separate outline around the fighter.
    if(name==="sor1ll66" && frame===5 && stray.size===146) continue;
    assert(stray.size<=6, name+" frame "+frame+" lost "+stray.size+" pixels");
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

// These foreshortened blades have broken highlights. Follow the steel
// from a known pixel instead of treating the disconnected ends as cloth.
const bladeSeeds={
  ll50:{2:[-2,-6],8:[19,-1]}, ll56:{1:[35,-38]}, ll59:{4:[1,-44]},
  ll60:{5:[1,-49]}, bb61:{2:[-3,-63]}, ll68:{12:[34,-24]},
  ll74:{2:[-1,-15],6:[-33,-27]}, ll75:{2:[18,-33],5:[-21,-25],7:[29,-29]}
};

// A bank can turn, roll or flip before returning to its starting view.
// l = profile, d = lunge, f = three-quarter, b = back, r = rear left.
// u = inverted, s = face down, t = face up, q = rolling away, m = inverted back.
const poses={
  ll07:"lrrrlll", ll08:"dddlr", ll09:"lllldld",
  bl11:"rrrrrrsuqqr", bb11:"bbbbbbbuqqb",
  ll50:"llduldrfdlrdl", ll54:"rlfdr", ll55:"ldddl", ll56:"drdlrr",
  ll57:"ldrdl", ll58:"drrdrdrr", ll59:"frrrr", ll60:"qqdrrrbb",
  fl61:"fflfrrf", ll61:"llllddl",
  ll65:"lrrddlllll", ll66:"lllrrrr", ll67:"ldusdl",
  ll68:"lldddllddrrrdlll", ll69:"ldlllllsuuuuuttqrlrdll",
  ll70:"llfdllllddllrl", ll71:"sutmrlquuudlrr", ll72:"blqurrdd",
  ll73:"brlsdrrrd", ll74:"dldddrrlrrrl", ll75:"rslrdllbrll",
  fl26:"rrrrrrrl", bl26:"r", continue:"tttttttttttt",
};
const facing={l:"ll",d:"lean",f:"fl",b:"bb",r:"bl",u:"ll",s:"ll",t:"ll",q:"bl",m:"bb"};
function rotateHead(head,turn) {
  if(!turn || !"ustqm".includes(turn)) return head;
  return head.map((_,i)=>{
    const x=i%16,y=i>>4;
    if(turn==="u" || turn==="m") return head[287-i];
    if(y===0 || y===17) return 0;
    return turn==="t" ? head[(16-x)*16+y-1] : head[(x+1)*16+16-y];
  });
}

function convert(source,sprites,portrait) {
  const target=Buffer.from(source);
  // Close the eye before turning the profile for the Continue screen.
  const resting=sprites.ll.slice();
  resting.splice(11*16+4,3,13,13,13);
  resting.splice(12*16+4,3,9,9,9);
  resting.splice(13*16+3,3,13,13,13);
  let total=0,changed=0,fieldPoses=0,battlePoses=0;
  for(const line of fs.readFileSync(path.join(__dirname,"sora.tsv"),"utf8").trim().split("\n")) {
    const [name,o,s,n,a]=line.split(/\s+/),start=Number(o),end=start+Number(s);
    const {frames,at}=records(source,start,+n,+a);
    // Strike Raid's separate flying Keyblade has no player pixels.
    if(name==="sor1ll68w") {
      assert(target.subarray(start,end).equals(source.subarray(start,end)));
      continue;
    }
    const angle=name==="sora_keyblade" || name==="sora_gesture" ? "fl" : name.slice(4,6);
    const writes=new Map();
    const turns=poses[name.replace(/^sor1|^sora_/,"")];
    if(turns) assert.equal(turns.length,frames.length,name);
    const walk=name.endsWith("01"), run=name.endsWith("02");
    const sprinting=name==="sor1ll02";
    const jump=name.endsWith("03");
    const field=walk || run || jump;
    const battle=/^sor1..[5-7]\d$/.test(name);
    const offsets=sprinting ? strides : jump ? jumps[angle] : null;
    if(offsets) assert.equal(offsets.length,frames.length);
    for(const [frame,pieces] of frames.entries()) {
      total++;
      const map=frameMap(pieces,at,end), visible=new Map();
      for(const [key,ids] of map) visible.set(key,ids.map(i=>pixel(source,i)).find(Boolean)||0);
      const anchor=locate(visible);
      if(!anchor) { assert.equal(pieces.length,0); continue; }
      changed++;
      // Dash afterimages repeat the same tiles at new offsets. A second
      // conversion would paint over the leading copy with the trailing arm.
      if(name==="sor1ll65" && frame>=7) continue;
      let [cx,top]=offsets ? [512+offsets[frame][0],256+offsets[frame][1]] : anchor;

      const idle=pieces===frames[0] && (name.endsWith("00") || name==="sor1ll50");
      const standing=walk || idle;
      const turn=turns?.[frame];
      assert(!turn || facing[turn],name+" frame "+frame+" has no view");
      const view=facing[turn] || angle;
      const combatFace=battle && sprites===movement && combatHeads[view];
      const face=combatFace || sprites[view] || movement[view];
      const head=rotateHead(name==="sora_continue" ? resting : face,turn);
      const profile=sprinting || (jump && angle==="ll" && frame!==2 && frame!==6);
      if(field || battle) {
        if(field) fieldPoses++;
        else battlePoses++;
        // The top hair tile can be only eight pixels wide on alternate strides.
        const mask=profile ? sprintPixels : head, width=profile ? 20 : 16;
        const fit=[
          [0,0],[-1,0],[0,1],[1,0],[0,2],[-1,1],[-1,2],
          [0,-1],[0,-2],[2,0],[-2,0],[3,0],[4,0],[2,3],[1,4],[0,4]
        ].find(([dx,dy])=>
          mask.every((c,i)=>!c || map.has((top+dy+Math.floor(i/width))*1024+cx+dx-8+i%width)));
        if(sprites===movement) assert(fit,name+" clipped hair in frame "+frame);
        if(fit) { cx+=fit[0]; top+=fit[1]; }
      }
      // The blade crosses both sleeves and boots. Keep its connected silver
      // pixels even when they lie below the hem or above the character.
      const silver=new Set(), blade=new Set(), legs=[];
      for(const [k,c] of visible) {
        if(c===3 || c===15 || (c===2 && !walk && !run && !jump &&
            (visible.get(k+1)===3 || visible.get(k-1)===3))) silver.add(k);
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
      const seed=bladeSeeds[name.slice(4)]?.[frame];
      if(seed) {
        const steel=new Set([(seed[1]+256)*1024+seed[0]+512]);
        for(const p of steel) {
          assert([2,3,15].includes(visible.get(p)));
          blade.add(p);
          for(const d of [-1025,-1024,-1023,-1,1,1023,1024,1025])
            if([2,3,15].includes(visible.get(p+d))) steel.add(p+d);
        }
        assert(steel.size>=16);
      }
      // The gold guard surrounds the hilt just beyond the silver blade.
      const guard=new Set();
      for(const k of blade) for(let j=-4;j<=4;j++) for(let i=-4;i<=4;i++) {
        const q=k+j*1024+i;
        // The trailing boot sits under the blade during the landing.
        if(name==="sor1ll50" && frame===8 && (q>>10)>=256) continue;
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
      const length=standing?13:run?10:8;
      const coat=walk || legs.length>=20 && waist-top>=21 && waist-top<=31;
      for(const [key,ids] of map) {
        const x=(key&1023)-cx+8,y=(key>>10)-top,c=visible.get(key);
        const id=c?ids.find(i=>pixel(source,i)):ids[0];
        if(field) for(const under of ids) if(under!==id) writes.set(under,0);
        const u=(key&1023)-hip,v=(key>>10)-waist;
        // These poses have no weapon. Keep the raised hands in the coat
        // palette and avoid treating their highlights as a blade.
        if(jump || run) {
          const width=profile ? 20 : 16;
          const ink=x>=0 && x<width ? (profile ? sprintPixels : head)[y*width+x] : 0;
          if(ink) { writes.set(id,ink); continue; }
          const arm=sleeve(name.slice(4),frame,(key&1023)-512,(key>>10)-256);
          if(arm && (!c || c>=9 && c<=11)) { writes.set(id,arm); continue; }
          // Two diagonal poses leave the old hood outline sticking above the elbow.
          if(angle==="fl" && (jump && frame===4 && x>=16 && y<=8 ||
              run && frame===2 && x>=16 && y<=7)) {
            writes.set(id,0);
            continue;
          }
          if(y<18) {
            // The gloves and elbows extend into the same rows as the hair.
            // Only clear the old hair, keeping the cuff and arm outlines.
            const hair=c>=9 && c<=11;
            const outside=x<0 || x>=16;
            const fringe=hair && y<14 && !outside || (hair || c===1) && y<=11 &&
              x>=-4 && x<20 && ![-1024,1024,-1,1].some(d=>[2,3,12,13,14,15].includes(visible.get(key+d)));
            if(c) writes.set(id,fringe ? arm : c===15 ? 3 : cloth[c]);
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
        if(!field && !behind && (blade.has(key) || gold.has(key))) continue;
        // On narrow top tiles the original fringe can sit above the new crown.
        if(battle && y<0 && (key>>10)>=anchor[1] && Math.abs((key&1023)-anchor[0])<=10 && c>=9 && c<=11) {
          for(const layer of ids) writes.set(layer,0);
          continue;
        }
        // The overhand strike leaves an old hair outline above the crown.
        if(name==="sor1ll75" && frame===0 && y>=0 && y<=2 && x<=5 && x>=-2) {
          writes.set(id,0);
          continue;
        }
        // Keep the gap inside the charge halo and clear the old fringe during the tumble.
        if(name==="sor1ll66" && frame===5 && !c && y<16) continue;
        if(name==="sor1ll67" && frame===3 && x>=14 && y>=2 && y<=6) {
          writes.set(id,0);
          continue;
        }
        if(y>=0 && y<18 && x>=-5 && x<=20) {
          const shade=x>=0 && x<16 ? head[y*16+x] : 0;
          if(shade) { writes.set(id,shade); continue; }
          // The gloves and blade share rows with hair. Clear only the old
          // hair silhouette and the face behind the new fringe.
          if(y<15 && c>=9 && c<=11 && ![-1024,-1,1,1024].some(d=>[2,3,7,8,12,13,15].includes(visible.get(key+d)))) {
            // Erase the hidden copy too, except on shared dash afterimages.
            if(battle && name!=="sor1ll65") {
              for(const layer of ids) if([9,10,11].includes(pixel(source,layer))) writes.set(layer,0);
            } else writes.set(id,0);
            continue;
          }
        }
        if(!c && !(coat && v>=0 && v<length)) continue;
        let color=c===15 && y>15 ? 3 : cloth[c];
        if(coat && v>=0 && v<length && (standing || c!==15 && c!==3)) {
          const shift=run && name.includes("ll")?v:0;
          const edge=(walk ? 4+Math.floor(v/3) : (standing?6:5)+(v>>2))-Math.abs(u-shift);
          if(edge>=0 && !(v>=length-3 && Math.abs(u-shift)<v-length+4)) {
            // Highlight the folded fabric inside a dark hem. The zip follows
            // the front of the body on turns and splits above the knees.
            const seam=(view==="ll" || view==="fl") ? -2-(v>>2) : 0;
            color=!edge||v===length-1?1:edge===1?2:edge===2?5:4;
            if(edge>2 && v>4 && Math.abs(u-shift)===2+(v>>3)) color=5;
            if(standing && view.startsWith("f") && u===seam && v<length-3)
              color=v<2?3:6;
          }
        }
        if(!run && !jump && y>=17 && y<=23 && (view==="ff" || view==="fl")) {
          const dx=x-(view==="ff"?8:5);
          if(y===20-Math.abs(dx) && Math.abs(dx)<=3 && c) color=3;
          if(!dx && y>20 && c) color=6;
        }
        // Keep the cuff glints and the silver fastener visible above the hem.
        if(run && c && y>=18 && y<26) {
          const dx=x-(angle==="ff" ? 8 : 5);
          if(angle.startsWith("f") && Math.abs(dx)<=3 && y===21-Math.abs(dx)) color=3;
          if(sprinting && y===18 && x>=8 && x<=10) color=x===9?3:6;
        }
        if(color!==c) writes.set(id,color);
      }
    }
    // Check the final tile assignments, including tiles shared by later poses.
    for(const [frame,pieces] of frames.entries()) if(pieces.length)
      checkBody(frameMap(pieces,at,end),writes,source,name,frame);
    for(const [id,c] of writes) put(target,id,c);
    assert(target.subarray(start,at).equals(source.subarray(start,at)));
    for(const [frame,pieces] of frames.entries()) if(pieces.length) {
      const map=frameMap(pieces,at,end);
      if(field) checkSleeves(map,target,name+" frame "+frame);
      const seed=bladeSeeds[name.slice(4)]?.[frame];
      if(seed) {
        const ids=map.get((seed[1]+256)*1024+seed[0]+512);
        assert.equal(ids.map(i=>pixel(target,i)).find(Boolean),ids.map(i=>pixel(source,i)).find(Boolean));
      }
      // Cleanup in a later frame can also affect an earlier shared tile.
      const groups=components(map,i=>pixel(target,i));
      assert.equal(groups.length,components(map,i=>pixel(source,i)).length,name+" changed the number of separate pieces");
      let edited=0;
      for(const ids of map.values()) if(ids.some(i=>pixel(source,i)!==pixel(target,i))) edited++;
      assert(edited>=32, name+" contains an unconverted pose");
    }
  }
  colors.forEach((c,i)=>target.writeUInt16LE((c>>19)|((c>>11&31)<<5)|((c>>3&31)<<10),0xf683a4+i*2));
  const pick=art(path.join(__dirname,"../art/RoxasDialogue.png"),384,528,portraitColors);
  portraits(source,target,pick);
  hud(source,target);
  routeLabels(source,target);
  frozen(source,target);
  require("./title.js")(target,portrait);
  assert.equal(battlePoses,224);
  assert.equal(fieldPoses,115);
  assert.equal(total,564);
  assert.equal(changed,561);
  console.error(changed,"visible poses across",total,"animation frames");
  return target;
}

// US save and load panels store the route label as three background tiles.
// Both slots share the same graphic. No change to file data or the Riku row.
function routeLabels(source,target) {
  const small=[
    "1110 0110 1001 0110 0111",
    "1001 1001 1001 1001 1000",
    "1110 1001 0110 1111 0110",
    "1010 1001 1001 1001 0001",
    "1001 0110 1001 1001 1110"
  ];
  const save=0x195a424,load=0x1968024;
  assert(source.subarray(save,save+96).equals(source.subarray(load,load+96)));
  for(const offset of [save,load]) {
    for(const [y,row] of small.entries()) {
      assert.equal(row.length,24);
      for(let x=0;x<24;x++)
        put(target,2*offset+(x>>3)*64+(y+2)*8+(x&7),row[x]==="1"?5:y<2?8:11);
    }
  }

  // The unlocked title has separate idle and selected sprites. Only the
  // final 40 pixels are private to this route (sprites_title.yaml, frame 4).
  const large=[
    "     111110 011110 110011 011110 011111 ",
    "11   110011 110011 110011 110011 110000 ",
    "11   110011 110011 011110 110011 110000 ",
    "     111110 110011 001100 111111 011110 ",
    "     111100 110011 001100 111111 000011 ",
    "11   110110 110011 011110 110011 000011 ",
    "11   110011 110011 110011 110011 000011 ",
    "     110011 011110 110011 110011 111110 "
  ];
  for(const [start,size,ink] of [[0x1772040,0xb20,9],[0x1773d68,0x1600,1]]) {
    const {frames,at}=records(source,start,6,1);
    const maps=frames.map(ps=>frameMap(ps,at,at+size));
    const other=new Set(maps.flatMap((map,i)=>i===4?[]:[...map.values()].flat()));
    for(const [y,row] of large.entries()) {
      assert.equal(row.length,40);
      for(let x=0;x<40;x++) {
        const [id]=maps[4].get((256+y)*1024+512+80+x);
        assert(!other.has(id));
        put(target,id,row[x]==="1"?ink:0);
      }
    }
  }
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

  // The journal has a pointer per printed row. Keep its blank lines, page
  // counts and scroll positions. The longer name crowds these US lines.
  const shorter=new Map([
    [0x140366,"Roxas at last recalled"], [0x1405ea,"Roxas wants to"],
    [0x1406fa,"Roxas hoped to face"], [0x1421f6,"Riku and Roxas\x92 hands,"],
    [0x142f1c,"Roxas need only call."],
    [0x1430b6,"When Roxas calls,"], [0x1430ea,"Dumbo comes to help."],
    [0x1432a4,"When Roxas calls,"], [0x1432d8,"Mushu comes to help."],
    [0x1441b4,"Roxas by using Riku"],
    [0x14f4e0,"forgotten Roxas, but"], [0x14f510,"somehow he still"],
    [0x14fb18,"Roxas was thrilled, but"],
    [0x150358,"with Roxas\x92 aid she and"], [0x152150,"with Roxas\x92 aid she and"],
    [0x1503e2,"Riku and Roxas\x92 return."], [0x1521da,"Riku and Roxas\x92 return."],
    [0x1511c4,"Riku, Roxas and the king"], [0x151770,"They found Roxas"],
    [0x151ce0,"and with Roxas"], [0x15a0cc,"Drive +0.2s to 650 CP"]
  ]);
  // JiminyDetail headers, the two journals and level-up descriptions.
  assert(to<0x1f08000);
  to=0x1f08000;
  const moved=new Map();
  let count=0;
  for(const [first,end] of [[0x15574c,0x1591f0],[0x1edb7ec,0x1ede3fc],[0x1ee78e0,0x1ee78e8]]) {
    for(let ptr=first;ptr<end;ptr+=4) {
      const start=source.readUInt32LE(ptr)-0x08000000;
      if(start<0x13fe50 || start>0x15b55c) continue;
      let stop=start;
      while(source.readUInt16LE(stop)) stop+=2;
      const line=source.toString("utf16le",start,stop);
      const index=line.indexOf("Sora");
      if(index<0 && !shorter.has(start)) continue;
      if(!moved.has(start)) {
        moved.set(start,to);
        if(shorter.has(start)) {
          to+=target.write(shorter.get(start)+"\0",to,"utf16le");
        } else {
          // Copy the surrounding text from the player's game. Keep the
          // apostrophe in possessives and drop the extra s after Roxas.
          const at=start+2*index;
          append(start,at);
          to+=name.copy(target,to);
          const suffix=at+old.length;
          if(/^['\x92]s\b/.test(line.slice(index+4))) {
            append(suffix,suffix+2);
            append(suffix+4,stop+2);
          } else append(suffix,stop+2);
        }
        assert(to<=0x1f10000);
      }
      target.writeUInt32LE(0x08000000+moved.get(start),ptr);
      count++;
    }
  }
  assert.equal(moved.size,95);
  assert.equal(count,102);
  return copies;
}

function main(game,atlas,out,portrait) {
  const source=fs.readFileSync(game);
  assert.equal(hash(source),fs.readFileSync(path.join(__dirname,"../iphone/target.sha256"),"utf8").trim(),"Use Action 14");
  const target=convert(source,heads(atlas),portrait);
  const patch=encode(source,target,renameDialogue(source,target));
  assert.deepEqual(apply(source,patch),target);
  fs.writeFileSync(out,patch,{flag:"wx"});
  console.log(hash(target));
}
if(require.main===module) main(...process.argv.slice(2));
