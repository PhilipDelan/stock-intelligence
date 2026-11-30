"""Exercise production archive scripts against a local bare Git remote."""

import subprocess
import tempfile
import unittest
from pathlib import Path

from scripts.common import ROOT


class ArchiveTest(unittest.TestCase):
    def test_first_commit_resume_and_noop(self):
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            remote, code, archive, resumed = [
                base / name for name in ("remote.git", "code", "archive", "resumed")
            ]

            def run(*args, cwd=None):
                return subprocess.run(
                    args, cwd=cwd, check=True, capture_output=True, text=True
                ).stdout.strip()

            run("git", "init", "--bare", str(remote))
            run("git", "init", str(code))
            run("git", "-C", str(code), "config", "user.name", "Local Test")
            run("git", "-C", str(code), "config", "user.email", "test@example.org")
            (code / "README.md").write_text("local fixture")
            run("git", "-C", str(code), "add", "README.md")
            run("git", "-C", str(code), "commit", "-qm", "Fixture")
            run("git", "-C", str(code), "remote", "add", "origin", str(remote))
            run("bash", str(ROOT / "scripts/open_archive.sh"), str(archive), cwd=code)
            self.assertFalse((archive / "README.md").exists())
            (archive / "state.json").write_text('{"fixture":1}\n')
            run("bash", str(ROOT / "scripts/save_archive.sh"), str(archive), cwd=code)
            first = run("git", "-C", str(archive), "rev-parse", "HEAD")
            run("bash", str(ROOT / "scripts/save_archive.sh"), str(archive), cwd=code)
            self.assertEqual(run("git", "-C", str(archive), "rev-parse", "HEAD"), first)
            run("bash", str(ROOT / "scripts/open_archive.sh"), str(resumed), cwd=code)
            self.assertEqual((resumed / "state.json").read_text(), '{"fixture":1}\n')
            (resumed / "state.json").write_text('{"fixture":2}\n')
            run("bash", str(ROOT / "scripts/save_archive.sh"), str(resumed), cwd=code)
            self.assertNotEqual(
                run("git", "-C", str(remote), "rev-parse", "analysis-data"), first
            )


if __name__ == "__main__":
    unittest.main()
