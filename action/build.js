"use strict";
// node action/build.js /path/to/clean.gba
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const {crc32} = require("node:zlib");
const Chain = require("../src/com.js");

// An optional decomp checkout verifies the ABI and the US task callbacks.
// Use the original ARM data alignment for the headers only.
function checkLayout(root) {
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
  execFileSync("clang",["--target=arm-none-eabi","-mcpu=arm7tdmi","-mthumb","-mabi=apcs-gnu",
    "-DVERSION_US","-isystem",path.join(dir,"include"),"-isystem",path.join(dir,"tools/agbcc/include"),
    "-fsyntax-only",path.join(__dirname,"check_layout.c")]);
}

function compile() {
  if(process.env.KHCOM_DIR) checkLayout(process.env.KHCOM_DIR);
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "cmc-"));
  const run = (name, ...args) => execFileSync(name, args, {cwd, encoding:"utf8"});
  try {
    run("clang","-target","arm-none-eabi","-mcpu=arm7tdmi","-mthumb","-Oz","-Wall","-Wextra",
      "-ffreestanding","-c",path.join(__dirname,"combat.c"),"-o","combat.o");
    run("arm-none-eabi-as",path.join(__dirname,"hooks.s"),"-o","hooks.o");
    run("arm-none-eabi-ld","-Ttext=0x09ff0000","-e","input","hooks.o","combat.o","-o","action.elf");
    run("arm-none-eabi-objcopy","-O","binary","-j",".text","-j",".rodata","action.elf","action.bin");
    const symbols = {};
    for (const row of run("arm-none-eabi-nm","action.elf").split("\n")) {
      const [addr,type,name] = row.split(" ");
      if (type === "T") symbols[name] = parseInt(addr,16);
    }
    return {symbols, code:fs.readFileSync(path.join(cwd,"action.bin"))};
  } finally { fs.rmSync(cwd,{recursive:true,force:true}); }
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
  const {symbols,code} = compile();
  const tail = 0x1ff0000;
  if (!code.length || code.length > target.length-tail ||
      !target.subarray(tail,tail+code.length).every(x=>x===255))
    throw Error("No space for action code");
  code.copy(target,tail);
  for (const [name,offset] of Object.entries({input:0x19350,hud:0x77e10,player:0x1e854})) {
    const address = symbols[name];
    if (!(address >= 0x09ff0000 && address < 0x09ff0000 + code.length))
      throw Error("Missing hook " + name);
    target.writeUInt16LE(0x4b00,offset); // ldr r3, [pc]
    target.writeUInt16LE(0x4718,offset+2); // bx r3
    target.writeUInt32LE(address|1,offset+4);
  }
  const task=0x1edae40;
  if (source.readUInt32LE(task+8)!==0x801e855 || source.readUInt32LE(task+20)!==0x1ac)
    throw Error("Unexpected player task");
  for(const [name,offset] of Object.entries({style_init:4,style_exit:16})) {
    const address=symbols[name];
    if (!(address>=0x09ff0000 && address<0x09ff0000+code.length)) throw Error("Missing style callback");
    target.writeUInt32LE(address|1,task+offset);
  }
  target.writeUInt32LE(0x1bc,task+20);
  const settingsOffset=symbols.roll_settings-0x08000000;
  if (!(settingsOffset>=tail && settingsOffset+3<=tail+code.length) ||
      !target.subarray(settingsOffset,settingsOffset+3).equals(Buffer.from([10,30,1])))
    throw Error("Missing roll settings");
  return {target,settingsOffset};
}

async function build(source) {
  return (await assemble(source)).target;
}

// BPS SourceRead and TargetRead only. Include just the changed bytes.
function encode(source,target) {
  const data = [66,80,83,49]; // BPS1
  function integer(n) {
    while (n >= 128) { data.push(n & 127); n = (n >>> 7)-1; }
    data.push(n | 128);
  }
  integer(source.length); integer(target.length); integer(0);
  for (let i=0; i<target.length;) {
    const start=i, diff=source[i]!==target[i];
    while (i<target.length && (source[i]!==target[i])===diff) i++;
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
  const previous=require("./apply.js")(source,fs.readFileSync(path.join(__dirname,"fixtures/Preview04.bps")));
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
  fs.writeFileSync(path.join(dir,"Upgrade04.bps"),encode(previous,target));
  const digest=require("node:crypto").createHash("sha256").update(target).digest("hex");
  fs.writeFileSync(path.join(dir,"target.sha256"),digest+"\n");
}
module.exports={build,encode:(a,b)=>Buffer.from(encode(a,b))};
if (require.main===module) main(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1;});
