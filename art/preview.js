// Local-only proof sheet. Keep the resulting HTML with your game files.
"use strict";
const fs = require("node:fs");
const path = require("node:path");

function image(file, width, height) {
  const bytes = fs.readFileSync(file);
  if (bytes.toString("hex",0,8)!=="89504e470d0a1a0a" ||
      bytes.readUInt32BE(16)!==width || bytes.readUInt32BE(20)!==height)
    throw Error("Unexpected PNG dimensions or format for "+path.basename(file));
  return "data:image/png;base64," + bytes.toString("base64");
}

const root=process.env.KHCOM_DIR;
if (!root) throw Error("Set KHCOM_DIR to your khcom checkout");
const sheet=image(path.join(root,"assets/us/sprites_sora/sor1ff00.png"),512,243);
const title=image(path.join(__dirname,"Wordmark.png"),2172,724);
const page=fs.readFileSync(path.join(__dirname,"preview.html"),"utf8")
  .replace("SORA_SHEET",sheet).replace("TITLE_ART",title);
const file=path.resolve(__dirname,"../dist/Cards-May-Cry-Sora.html");
fs.mkdirSync(path.dirname(file),{recursive:true});
fs.writeFileSync(file,page,{mode:0o600});
console.log("Local preview saved to "+file);
