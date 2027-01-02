import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

from extras import APP, NAMES, recover


class ExtrasTest(unittest.TestCase):
    def test_keep_newest_and_ignore_unrelated_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            old, new, out = (Path(tmp) / name for name in ("old.ipa", "new.ipa", "out"))
            with ZipFile(old, "w") as z:
                z.writestr(APP + NAMES[1], b"aa")
                z.writestr(APP + NAMES[2], b"bb")
                z.writestr(APP + "Starter.srm", b"skip")
                z.writestr(APP + "../RoxasHit3.pcm", b"skip")
            with ZipFile(new, "w") as z:
                z.writestr(APP + NAMES[1], b"cc")
            with self.assertRaises(ValueError):
                recover([new, old], out, complete=True)
            self.assertFalse(out.exists())
            recover([new, old], out)
            self.assertEqual({p.name: p.read_bytes() for p in out.iterdir()},
                             {NAMES[1]: b"cc", NAMES[2]: b"bb"})
            with self.assertRaises(FileExistsError):
                recover([old], out)

    def test_invalid_file_leaves_no_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            ipa, out = Path(tmp) / "test.ipa", Path(tmp) / "out"
            for name, data in [(NAMES[0], b"bad"), (NAMES[1], b"x"), (NAMES[2], bytes(65538))]:
                with ZipFile(ipa, "w") as z:
                    z.writestr(APP + name, data)
                with self.assertRaises(ValueError):
                    recover([ipa], out)
                self.assertFalse(out.exists())


if __name__ == "__main__":
    unittest.main()
