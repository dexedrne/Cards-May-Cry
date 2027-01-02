"use strict";
// US mode_title backgrounds share a 4bpp tile bank. Map 0 fades to map 1.
// Pheenoh/khcom config/assets/sprites_title.yaml
const path=require("node:path");
const {execFileSync:run}=require("node:child_process");
const assert=require("node:assert/strict");
const art=file=>path.join(__dirname,"../art",file);
function render(close) {
  const zoom=close ? ["-crop","840x1292+0+112","+repage"] : [];
  return run("magick",[art("RoxasTitle.png"),...zoom,
    "-resize","104x160!","-gravity","east","-background","white","-extent","120x160","-depth","8","rgb:-"]);
}

// Keep one opaque white entry in every bank so both layers fade cleanly.
const banks=[
  "ffffff 11101b 212032 333247 48465b 616079 817e96 a3a3b5 c5c3cf dddde1 f6f4ed bbb0a0 cec5b7 e0d8cc ece7df",
  "ffffff 17101c 402032 623318 92461a c0762c f59f37 ffce64 ffe5a1 fff2c2 633626 b66339 f19659 ffc18b ffdbb1",
  "ffffff 1a1225 482330 873e1a c47625 f8ac3c ffd966 fff1ab d97a4c ffa972 ffca95 ffdfad 193066 398be9 85bfff",
  "ffffff 17121d 342132 54231e 873b1b b7742d e9aa52 ffdd83 fff0bf fffbe7 ab2831 d64939 fb7064 9c7880 594054",
  "ffffff 100e18 232031 444052 676278 a1a5b8 c6c4cf dfd9d0 ece5d7 6d3b22 af5b20 e48d2a f9b642 ffda7a fff1c4",
  "ffffff 100e18 272439 454256 686779 a3a3ae b9c3d8 d5d3dc f6f3ed 1a3562 3a5891 7292bf 9c5923 f3aa42 ffdc76",
  "ffffff 110e18 27243a 37354b 59576e 71728a b2aab2 d5d2cc e9e0d1 562d20 884522 b86a3c ee905e ffbc85 ffdda8",
  "ffffff fff9f2 fff4df ffebcb ffe4b7 ffd69d ffc790 ffb48b f8a284 f39076 e8845e d76f4d c2654b a7513f 81413f",
  "ffffff fff2e2 ffdab0 f9c397 eba686 dc9073 c37a65 ab5d54 81423e 5a3341 d8b3b6 bd949e 966e81 754b62 553447",
  "ffffff fff0d7 ffdeaa ffc985 f29464 cb7452 ab5137 7f4336 4a2b32 211b2b 12111f 393448 6b667e 9c97b0 d7d8e6",
  "ffffff ffebd8 f8cda5 ebab8f db8d79 b86c55 95514e 623d48 473749 13121d 2b273d 484358 69657a 9892a6 c6c7d4"
].map(row=>row.split(" ").map(s=>s.match(/../g).map(x=>parseInt(x,16))));
const rgb555=([r,g,b])=>(r>>3)|((g>>3)<<5)|((b>>3)<<10);

function background(rom, pixels, map, first) {
  const stride=pixels.length/(120*160);
  assert(stride===3 || stride===4);
  if(stride===4) rom.fill(0,map,map+0x800);
  for(let ty=0;ty<20;ty++) for(let tx=0;tx<30;tx++) {
    const cell=map+2*(ty*32+tx);
    if(tx<15) { rom.writeUInt16LE(stride===4?0:1,cell); continue; }
    const tile=first+ty*15+tx-15;
    let min=Infinity;
    for(const [bank,colors] of banks.entries()) {
      const data=Buffer.alloc(32);
      let error=0;
      for(let i=0;i<64;i++) {
        const src=stride*((ty*8+(i>>3))*120+(tx-15)*8+(i&7));
        if(stride===4 && pixels[src+3]<128) continue;
        let best=Infinity,index=0;
        for(let j=0;j<colors.length;j++) {
          const [r,g,b]=colors[j];
          const d=(r-pixels[src])**2+(g-pixels[src+1])**2+(b-pixels[src+2])**2;
          if(d<best) { best=d;index=j+1; }
        }
        data[i>>1]|=index<<(4*(i&1));
        error+=best;
      }
      if(error<min) {
        min=error;
        rom.writeUInt16LE(tile|(bank<<12),cell);
        data.copy(rom,0x17c77b8+tile*32);
      }
    }
  }
}

// US subtitle sprite consists of three 32x16 pieces and one 16x16 piece.
function subtitle(rom) {
  // Each row is a seven-pixel mask. Keep the stems two pixels wide.
  const letters={
    C:[30,51,97,96,96,96,96,96,97,51,30],
    A:[8,28,54,54,99,99,127,99,99,99,119],
    R:[126,51,51,51,54,60,54,54,51,51,123],
    D:[124,54,51,51,51,51,51,51,51,54,124],
    S:[62,99,97,112,60,30,7,3,67,99,62],
    M:[99,99,119,119,127,107,107,99,99,99,99],
    Y:[119,99,99,54,54,28,12,12,12,12,30]
  };
  const mask=new Set();
  let left=4;
  for(const letter of "CARDS MAY CRY") {
    if(letter===" "){left+=6;continue;}
    for(let y=0;y<11;y++) for(let x=0;x<7;x++) {
      if(letters[letter][y] & (64>>x)) mask.add((y+2)*112+left+x);
    }
    left+=8;
  }
  const gfx=rom.subarray(0x176ed5a,0x176ed5a+0x380);
  gfx.fill(0);
  for(let y=0;y<16;y++) for(let x=0;x<112;x++){
    const at=y*112+x;
    const border=[-113,-112,-111,-1,1,111,112,113,-224].some(d=>mask.has(at+d));
    const c=mask.has(at)?[15,15,14,14,13,12,10,10,11,13,12][y-2]:border?1:0;
    const tile=(x>>5)*8+(y>>3)*(x<96?4:2)+((x>>3)&3);
    gfx[32*tile+(y&7)*4+((x>>1)&3)]|=c<<(4*(x&1));
  }
}

// The opening zoom uses a separate affine plane of 8bpp tiles.
function opening(rom) {
  const rgb=run("magick",[art("Logo.png"),"-crop","1254x768+0+242","+repage","-resize","160x96!","-depth","8","rgb:-"]);
  assert.equal(rgb.length,160*96*3);
  const map=rom.subarray(0x183fb98,0x183ff98);
  const tiles=rom.subarray(0x17cf758,0x17d3658);
  tiles.fill(0);map.fill(0);
  const palette=[0x000000,0x19121b,0x3c2621,0x723116,0xa34312,0xd55b0e,0xff7205,
    0xff9e00,0xffc201,0xffe400,0x480100,0x990401,0xe61000,0xa75c32,0xd79756,
    0xf6d87d,0x34343d,0x53525a,0x77757c,0xa5a4a5,0xcac9ca,0xededed,0xffffff]
    .map(n=>[n>>16,n>>8&255,n&255]);
  palette.forEach((c,i)=>rom.writeUInt16LE(rgb555(c),0x184a618+i*2));
  for(let y=0;y<96;y++) for(let x=0;x<160;x++) {
    const tile=1+(y>>3)*20+(x>>3);
    map[(5+(y>>3))*32+5+(x>>3)]=tile;
    const n=3*(y*160+x);
    let best=Infinity;
    for(const [i,[r,g,b]] of palette.entries()){
      const d=(r-rgb[n])**2+(g-rgb[n+1])**2+(b-rgb[n+2])**2;
      if(d<best){best=d;tiles[64*tile+8*(y&7)+(x&7)]=176+i;}
    }
  }
}

function floatingTitle(rom,portrait) {
  const file="png:"+path.resolve(portrait);
  const size=run("magick",["identify","-format","%wx%h",file]).toString();
  assert(["540x768","1060x1484"].includes(size),"Expected 540x768 or 1060x1484");
  const [w,h,x,top]=size==="540x768"?[90,128,30,8]:[100,140,18,10];
  const pixels=run("magick",[file,"-filter","Lanczos","-resize",w+"x"+h+"!","-depth","8","rgba:-"]);
  assert.equal(pixels.length,w*h*4);
  // Match the iPhone framing, leaving room above and below for the scroll.
  const sprite=Buffer.alloc(120*160*4);
  for(let y=0;y<h;y++) pixels.copy(sprite,4*((y+top)*120+x),y*w*4,(y+1)*w*4);
  const alpha=pixels.filter((_,i)=>i%4===3);
  assert(alpha.some(a=>a<128) && alpha.some(a=>a>=128),"Use a transparent sprite");
  assert(rom.subarray(0x17c77b8,0x17c77b8+32).every(x=>x===0));
  background(rom,sprite,0x183e398,2);
  const town=run("magick",[art("Twilight.png"),"-resize","120x160!","-gravity","east",
    "-crop","104x160+0+0","+repage","-background","white","-extent","120x160","-depth","8","rgb:-"]);
  background(rom,town,0x183eb98,302);

  const at=0x1fe0000;
  const {symbols,code}=require("./build.js").compile("float.c","floating_title",0x08000000+at);
  assert.equal(rom.readUInt32LE(0x1ef4e58),0x080d5d41);
  assert.equal(symbols.floating_title,0x08000000+at);
  assert(code.length>0 && code.length<=0x10000 && rom.subarray(at,at+code.length).every(x=>x===255));
  code.copy(rom,at);
  rom.writeUInt32LE(symbols.floating_title|1,0x1ef4e58);
}

module.exports=function title(rom,portrait) {
  opening(rom);
  const base=0x184a418;
  for(const [i,row] of banks.entries()) for(const [j,c] of row.entries())
    rom.writeUInt16LE(rgb555(c),base+2*(16*i+j+1));
  // Leave tile zero, the overlay at the end of the bank and palette 15 intact.
  rom.fill(0x11,0x17c77b8+32,0x17c77b8+64);
  if(portrait) floatingTitle(rom,portrait);
  else {
    background(rom,render(true),0x183e398,2);
    background(rom,render(false),0x183eb98,302);
  }
  // Indigo behind the silver lettering, sunset gold on the heart and subtitle.
  const tint=(addr,row)=>row.split(" ").forEach((hex,i)=>
    rom.writeUInt16LE(rgb555(hex.match(/../g).map(c=>parseInt(c,16))),addr+2*i));
  tint(0x184a738,"1080b8 ffffff fffaf4 8987a1 af9c9d 261d35 35253a 503143 74404a 99524c be6547 d67b45 eca152 f3b969 ffda92 ffedcd");
  tint(0x184a718,"2048a8 101121 252039 33314b 393651 464362 534d68 645b71 736d86 837d93 a5a4ba bfbfd3 dfdfed eeedf2 f8f8ff ffffff");
  tint(0x184a6f8,"00b0a8 210f21 482139 714735 844623 90471a a65b1c c2781f e09521 f4a82e f7b331 f8c557 fbd374 ffe391 fff1ba fffbee");
  subtitle(rom);
  assert(rom.subarray(0x17cf798,0x17cf798+240*64).every(index=>index>=176));
  for(const [map,first] of [[0x183e398,2],[0x183eb98,302]]) {
    const left=portrait && first===2 ? 0 : 1;
    for(let y=0;y<20;y++) for(let x=0;x<30;x++) {
      const cell=rom.readUInt16LE(map+2*(y*32+x));
      assert.equal(cell&1023,x<15?left:first+y*15+x-15);
      assert((cell>>12)<banks.length);
    }
  }
};
