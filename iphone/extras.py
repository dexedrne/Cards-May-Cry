"""Recover optional Roxas art and calls from personal Cards May Cry installs."""
import argparse
from pathlib import Path
import struct
from zipfile import ZipFile

TITLE = "RoxasFloat.png"
NAMES = (TITLE, *(f"RoxasHit{i}.pcm" for i in range(1, 7)))
APP = "Payload/CardsMayCry.app/"


def recover(installers, destination, complete=False):
    # Only read named resources. Never extract archive paths or copy a game or save.
    files = {}
    for ipa in installers:
        with ZipFile(ipa) as source:
            for name in NAMES:
                if name in files or APP + name not in source.namelist():
                    continue
                entry = source.getinfo(APP + name)
                limit = 16 * 1024 * 1024 if name == TITLE else 65536
                if not 0 < entry.file_size <= limit:
                    raise ValueError(f"{name} has an invalid size in {ipa}")
                data = source.read(entry)
                if name == TITLE:
                    if (data[:16] != b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR" or len(data) < 33
                            or struct.unpack(">II", data[16:24]) not in ((540, 768), (1060, 1484))):
                        raise ValueError(f"Unexpected title image in {ipa}")
                elif len(data) % 2:
                    raise ValueError(f"Incomplete PCM sample in {name}")
                files[name] = data

    if not files or (complete and len(files) != len(NAMES)):
        raise ValueError("Missing " + ", ".join(n for n in NAMES if n not in files))
    destination.mkdir(mode=0o700)
    for name, data in files.items():
        with (destination / name).open("xb") as out:
            out.write(data)
    return list(files)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("destination", type=Path, help="new local folder")
    cli.add_argument("installers", type=Path, nargs="+", help="your previous IPAs, newest first")
    cli.add_argument("--complete", action="store_true", help="require the title and all six clips")
    args = cli.parse_args()
    print(*recover(args.installers, args.destination, args.complete), sep="\n")
