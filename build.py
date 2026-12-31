"""Build the offline player kit from a local clean US copy."""
import argparse
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("game", type=Path)
args = parser.parse_args()
src = root / "src"
html = (src / "com.html").read_text(encoding="utf-8")
for name in ("com.js", "com-editor.js"):
    tag = f'<script src="{name}"></script>'
    script = (src / name).read_text(encoding="utf-8")
    if html.count(tag) != 1 or "</script" in script.lower():
        raise ValueError(f"Cannot embed {name}")
    html = html.replace(tag, f"<script>\n{script}</script>")

with TemporaryDirectory() as tmp:
    patches = Path(tmp) / "patches"
    subprocess.run(["node", src / "com.js", args.game, patches], check=True)
    files = {
        "Cards May Cry.html": html.encode(),
        "CMC.ips": (patches / "CMC.ips").read_bytes(),
        "CMC.json": (patches / "CMC.json").read_bytes(),
        "README.txt": (root / "PLAY.txt").read_bytes(),
        "LICENSE.txt": (root / "LICENSE").read_bytes(),
        "CREDITS.txt": (root / "UPSTREAM-CREDITS.txt").read_bytes(),
    }

out = root / "dist"
out.mkdir(exist_ok=True)
with ZipFile(out / "Cards-May-Cry-GBA-1.1.0.zip", "w") as archive:
    for name, contents in files.items():
        archive.writestr(ZipInfo(name), contents, compress_type=ZIP_DEFLATED)
