"use strict";
// US mode_title backgrounds share a 4bpp tile bank. Map 0 fades to map 1.
// Pheenoh/khcom config/assets/sprites_title.yaml
const fs=require("node:fs"), path=require("node:path");
const {execFileSync:run}=require("node:child_process");
const assert=require("node:assert/strict");
const art=file=>path.join(__dirname,"../art",file);
function render(close) {
  const portrait=run("magick",[art("Dialogue.png"),"-fuzz","14%","-transparent","#00ff00","-resize","384x576","png:-"],{maxBuffer:4e6});
  const svg=fs.readFileSync(art("Title.svg"),"utf8").replace("Dialogue.png","data:image/png;base64,"+portrait.toString("base64"))
    .replace("Twilight.png","data:image/png;base64,"+fs.readFileSync(art("Twilight.png")).toString("base64"))
    .replace('viewBox="0 0 120 160"',close?'viewBox="2 5 88.5 118"':'viewBox="0 0 120 160"')
    .replace('id="sky"',close?'display="none"':'id="sky"');
  const png=run("rsvg-convert",["-w","600","-h","800","-b","white"],{input:svg,maxBuffer:4e6});
  return run("magick",["png:-","-resize","120x160","-depth","8","rgb:-"],{input:png});
}

// Keep one opaque white entry in every bank so both layers fade cleanly.
const banks=[
  "ffffff 11101b 212032 333247 48465b 616079 817e96 a3a3b5 c5c3cf dddde1 f6f4ed bbb0a0 cec5b7 e0d8cc ece7df",
  "ffffff 17101c 402032 623318 92461a c0762c f59f37 ffce64 ffe5a1 fff2c2 633626 b66339 f19659 ffc18b ffdbb1",
  "ffffff 181420 36202a 65371c 95511b d18330 f5ab42 ffdb7c fff0ad dc8052 ffb677 ffcd98 123475 4072b4 8da4d3",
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
  assert.equal(pixels.length,120*160*3);
  for(let ty=0;ty<20;ty++) for(let tx=0;tx<30;tx++) {
    const cell=map+2*(ty*32+tx);
    if(tx<15) { rom.writeUInt16LE(1,cell); continue; }
    const tile=first+ty*15+tx-15;
    let min=Infinity;
    for(const [bank,colors] of banks.entries()) {
      const data=Buffer.alloc(32);
      let error=0;
      for(let i=0;i<64;i++) {
        const src=3*((ty*8+(i>>3))*120+(tx-15)*8+(i&7));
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

module.exports=function title(rom) {
  opening(rom);
  const base=0x184a418;
  for(const [i,row] of banks.entries()) for(const [j,c] of row.entries())
    rom.writeUInt16LE(rgb555(c),base+2*(16*i+j+1));
  // Leave tile zero, the overlay at the end of the bank and palette 15 intact.
  rom.fill(0x11,0x17c77b8+32,0x17c77b8+64);
  background(rom,render(true),0x183e398,2);
  background(rom,render(false),0x183eb98,302);
  // Indigo behind the silver lettering, sunset gold on the heart and subtitle.
  const tint=(addr,row)=>row.split(" ").forEach((hex,i)=>
    rom.writeUInt16LE(rgb555(hex.match(/../g).map(c=>parseInt(c,16))),addr+2*i));
  tint(0x184a738,"1080b8 ffffff fffaf4 8987a1 af9c9d 261d35 35253a 503143 74404a 99524c be6547 d67b45 eca152 f3b969 ffda92 ffedcd");
  tint(0x184a718,"2048a8 101121 252039 33314b 393651 464362 534d68 645b71 736d86 837d93 a5a4ba bfbfd3 dfdfed eeedf2 f8f8ff ffffff");
  tint(0x184a6f8,"00b0a8 210f21 482139 714735 844623 90471a a65b1c c2781f e09521 f4a82e f7b331 f8c557 fbd374 ffe391 fff1ba fffbee");
  subtitle(rom);
  assert(rom.subarray(0x17cf798,0x17cf798+240*64).every(index=>index>=176));
  for(const [map,first] of [[0x183e398,2],[0x183eb98,302]]) {
    for(let y=0;y<20;y++) for(let x=0;x<30;x++) {
      const cell=rom.readUInt16LE(map+2*(y*32+x));
      assert.equal(cell&1023,x<15?1:first+y*15+x-15);
      assert((cell>>12)<banks.length);
    }
  }
};
