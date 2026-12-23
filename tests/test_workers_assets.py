"""Run from a committed checkout: python -m unittest discover -s tests -p test_workers_assets.py."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]

class LocalAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = set()

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key not in ("src", "href") or not value:
                continue
            url = urlsplit(value)
            if not url.scheme and not url.netloc and url.path:
                self.paths.add(unquote(url.path).lstrip("/"))

class WorkersAssetsTest(unittest.TestCase):
    def test_v4(self):
        subprocess.run(["node", "tests/v4.cjs"], cwd=ROOT, check=True)

    def test_homepage_assets_are_packaged(self):
        subprocess.run([sys.executable, str(ROOT / "scripts/build-workers-assets.py")], cwd=ROOT, check=True)
        dist = ROOT / "dist"
        marker_dir = ROOT / "analytics/download-click"
        expected = {p.name: p.read_bytes() for p in marker_dir.glob("*.txt")}
        self.assertEqual(len(expected), 7)
        self.assertEqual({p.name: p.read_bytes() for p in (dist / "analytics/download-click").glob("*.txt")}, expected)
        self.assertEqual((dist / "download-analytics.js").read_bytes(),
                         (ROOT / "download-analytics.js").read_bytes())
        self.assertIn("/analytics/download-click/*\n  Cache-Control: no-store",
                      (dist / "_headers").read_text(encoding="utf-8"))
        parser = LocalAssets()
        parser.feed((dist / "index.html").read_text(encoding="utf-8"))
        for file in ("classic.html", "build-info.json", "app.js", "data.js", "styles.css"):
            self.assertTrue((dist / file).is_file(), file)
        for file in (ROOT / "assets").rglob("*"):
            if file.is_file():
                self.assertTrue((dist / file.relative_to(ROOT)).is_file(), file)
        self.assertIn("assets/henry-klassen.webp", parser.paths)
        for path in sorted(parser.paths):
            with self.subTest(path=path):
                self.assertTrue((dist / path).is_file(), f"Missing packaged asset: {path}")
        self.assertEqual((dist / "assets/henry-klassen.webp").read_bytes(),
                         (ROOT / "assets/henry-klassen.webp").read_bytes())

if __name__ == "__main__":
    unittest.main()
