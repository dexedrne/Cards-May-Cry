"use strict";
// node action/build.js /path/to/clean.gba
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const {crc32} = require("node:zlib");
const Chain = require("../src/com.js");

function decompFlags(root) {
  if (!root) return [];
  const dir=path.resolve(root);
  const names=new Map();
  for(const row of fs.readFileSync(path.join(dir,"config/us/named_funcs.cfg"),"utf8").split(/\r?\n/)) {
    const [kind,address,name]=row.trim().split(/\s+/);
    if(kind==="thumb_func") names.set(name,Number(address));
  }
  for(const [id,address] of [[0,0x0801e098],[1,0x0801e854],[3,0x080273b8]]) {
    if (names.get("task_btl_sora_"+id)!==address)
      throw Error("Unexpected US Sora task address for callback "+id);
  }
  return ["-DKHCOM","-DVERSION_US","-isystem",path.join(dir,"include"),
          "-isystem",path.join(dir,"tools/agbcc/include")];
}

function compile(source,entry,address,{hooks=false,flags=[]}={}) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "cmc-"));
  const run = (name, ...args) => execFileSync(name, args, {cwd, encoding:"utf8"});
  try {
    run("clang","-target","arm-none-eabi","-mcpu=arm7tdmi","-mthumb","-Oz","-Wall","-Wextra",
      "-ffreestanding",...flags,"-c",path.join(__dirname,source),"-o","code.o");
    if(hooks) run("arm-none-eabi-as",path.join(__dirname,"hooks.s"),"-o","hooks.o");
    run("arm-none-eabi-ld","-Ttext=0x"+address.toString(16),"-e",entry,...(hooks?["hooks.o"]:[]),"code.o","-o","action.elf");
    run("arm-none-eabi-objcopy","-O","binary","-j",".text","-j",".rodata","action.elf","action.bin");
    const symbols = {};
    for (const row of run("arm-none-eabi-nm","action.elf").split("\n")) {
      const [addr,type,name] = row.split(" ");
      if (type === "T") symbols[name] = parseInt(addr,16);
    }
    return {symbols, code:fs.readFileSync(path.join(cwd,"action.bin"))};
  } finally { fs.rmSync(cwd,{recursive:true,force:true}); }
}

// Keep the native message windows and lesson exits. The old intermediate
// states wait for card breaks, stocking and reloads that Action never sends.
function lessons(rom) {
  for(const [at,old,next] of [[0x5de4c,0x2206,0x222a], // opening message -> 42
                            [0x5db74,0x202b,0x2030], // Leon starts at 48
                            [0x5e59c,0x2236,0x2240]]) { // 53 -> 64
    if(rom.readUInt16LE(at)!==old) throw Error("Unexpected tutorial state");
    rom.writeUInt16LE(next,at);
  }
  // US CardMessageDef.text, UTF-16 with three lines per page.
  let cursor=0x1ff8000;
  function message(id,lines) {
    const def=0x1ee8008+20*id;
    if(rom.readUInt32LE(def)!==(id===72?3:31) || lines.some(s=>s.length>26))
      throw Error("Unexpected lesson portrait or text width");
    const text=Buffer.from(lines.join("\n")+"\0","utf16le");
    if(cursor+text.length>rom.length || !rom.subarray(cursor,cursor+text.length).every(b=>b===255))
      throw Error("No space for lesson text");
    rom.writeUInt32LE(0x08000000+cursor,def+12);
    text.copy(rom,cursor);
    cursor+=text.length;
  }
  message(72,["Leave your deck behind.","A strikes. B jumps.","L rolls. R hits hard."]);
  message(116,["A strikes. R hits hard.","B + R casts Fire.","Tilt up for Thunder,","down for Blizzard.","Cast after a sword hit","for a stronger spell."]);
  message(117,["Up + R launches me.","Chain A in the air.","Down + R slams me down.","Want to stay up there?","Tap B as your hit lands","to jump again."]);
  message(118,["L rolls past a swing.","Press R during the roll","to counter and heal.","In the air, L dashes.","Use it to stay close."]);
  message(119,["That letter is Style.","Hits earn 2. Mix for 3.","Getting hit costs 5.","Each bar is 4 points.","D, C, B, A, S, SS, SSS.","Two bars put you at B."]);
  message(120,["At B, spend 8 points.","Down + L + R casts Cure.","It heals up to 1/4 HP."]);
  message(121,["Or press L + R for Drive.","It burns all your Style","for faster, harder hits.","No Cure during Drive.","Each 25 CP adds 0.2 sec","up to 3 extra seconds."]);
}

async function assemble(source) {
  const game = await Chain.open(source);
  // Keep the original deck and matching groups in scripted card encounters.
  const {cards, ...timing} = Chain.presets.CMC;
  const target = Buffer.from(game.build({...timing,riku:0}).copy);
  // Sora finisher 8 becomes the rising strike. Keep its low damage and
  // trade horizontal pushback for a short launch so light attacks can follow it.
  const rise = 0x13400c + 24 * (12 + 8 * 3 + 2);
  target.writeUInt32LE(72,rise+4);
  target.writeUInt32LE(390,rise+8);
  const {symbols,code} = compile("combat.c","input",0x09ff0000,{
    hooks:true, flags:decompFlags(process.env.KHCOM_DIR)
  });
  const tail = 0x1ff0000;
  if (!code.length || code.length > 0x8000 ||
      !target.subarray(tail,tail+code.length).every(x=>x===255))
    throw Error("No space for action code");
  code.copy(target,tail);
  lessons(target);
  for (const [name,offset] of Object.entries({input:0x19350,hud:0x77e10,player:0x1e854})) {
    const address = symbols[name];
    if (!(address >= 0x09ff0000 && address < 0x09ff0000 + code.length))
      throw Error("Missing hook " + name);
    target.writeUInt16LE(0x4b00,offset); // ldr r3, [pc]
    target.writeUInt16LE(0x4718,offset+2); // bx r3
    target.writeUInt32LE(address|1,offset+4);
  }
  // Player spell starters. Leave the separate FireAtPlayer callback intact.
  for(const [name,offset,original] of [
    ["flame",0x12f68,0x08012c09], ["frost",0x13414,0x08013071],
    ["bolt",0x158e0,0x08015699], ["storm",0x13d58,0x08013b01]
  ]) {
    const address=symbols[name];
    if(source.readUInt32LE(offset)!==original || !(address>=0x09ff0000 && address<0x09ff0000+code.length))
      throw Error("Unexpected effect callback "+name);
    target.writeUInt32LE(address|1,offset);
  }
  const task=0x1edae40;
  if (source.readUInt32LE(task+8)!==0x801e855 || source.readUInt32LE(task+20)!==0x1ac)
    throw Error("Unexpected player task");
  for(const [name,offset] of Object.entries({style_init:4,style_exit:16})) {
    const address=symbols[name];
    if (!(address>=0x09ff0000 && address<0x09ff0000+code.length)) throw Error("Missing style callback");
    target.writeUInt32LE(address|1,task+offset);
  }
  target.writeUInt32LE(0x1c4,task+20);
  const settingsOffset=symbols.roll_settings-0x08000000;
  if (!(settingsOffset>=tail && settingsOffset+3<=tail+code.length) ||
      !target.subarray(settingsOffset,settingsOffset+3).equals(Buffer.from([10,30,1])))
    throw Error("Missing roll settings");
  return {target,settingsOffset};
}

async function build(source) {
  return (await assemble(source)).target;
}

// Relocated dialogue uses SourceCopy to keep the original lines in the local game.
function encode(source,target,copies=[]) {
  const data = [66,80,83,49]; // BPS1
  function integer(n) {
    while (n >= 128) { data.push(n & 127); n = (n >>> 7)-1; }
    data.push(n | 128);
  }
  integer(source.length); integer(target.length); integer(0);
  let relative=0, next=0;
  for (let i=0; i<target.length;) {
    const copy=copies[next];
    if(copy && i===copy.to) {
      integer((copy.length-1)*4+2);
      integer(Math.abs(copy.from-relative)*2 + Number(copy.from<relative));
      relative=copy.from+copy.length;
      i+=copy.length;
      next++;
      continue;
    }
    const limit=copy?copy.to:target.length;
    const start=i, diff=source[i]!==target[i];
    while (i<limit && (source[i]!==target[i])===diff) i++;
    integer((i-start-1)*4 + Number(diff));
    if (diff) data.push(...target.subarray(start,i));
  }
  function checksum(buf) {
    const n=crc32(buf);
    for(let i=0;i<32;i+=8) data.push((n>>>i)&255);
  }
  checksum(source); checksum(target); checksum(Uint8Array.from(data));
  return Uint8Array.from(data);
}

async function main(file) {
  if (!file || fs.statSync(file).size!==Chain.size) throw Error("Choose a clean 32 MiB US copy");
  const source=fs.readFileSync(file);
  const {target,settingsOffset}=await assemble(source);

  const patch=Buffer.from(encode(source,target));
  const html=fs.readFileSync(path.join(__dirname,"patcher.html"),"utf8")
    .replace("PATCH_DATA",patch.toString("base64"))
    .replace("SOURCE_DIGEST",Chain.digest)
    .replace("SETTINGS_OFFSET",String(settingsOffset))
    .replace("ENCODE_BPS",()=>encode.toString());
  const dir=path.join(__dirname,"../dist");
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,"Cards-May-Cry-Action.bps"),patch);
  fs.writeFileSync(path.join(dir,"Cards-May-Cry-Action.html"),html);
  for(const id of ["Preview04","Preview05","Preview06","Preview07","Preview08","Preview09","Preview10","Preview11","Preview12","Preview13","Build38"]) {
    const previous=require("./apply.js")(source,fs.readFileSync(path.join(__dirname,"fixtures/"+id+".bps")));
    fs.writeFileSync(path.join(dir,"Upgrade"+id.replace("Preview","")+".bps"),encode(previous,target));
  }
  const digest=require("node:crypto").createHash("sha256").update(target).digest("hex");
  fs.writeFileSync(path.join(dir,"target.sha256"),digest+"\n");
}
module.exports={build,compile,encode:(a,b,copies)=>Buffer.from(encode(a,b,copies))};
if (require.main===module) main(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1;});
