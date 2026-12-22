"""Stage only the public files from the current Git commit."""
import io
import os
import re
from pathlib import Path
import shutil
import subprocess
import tarfile
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
PUBLIC_PATHS = (
    "404.html",
    "analytics/download-click",
    "download-analytics.js",
    "_headers",
    "assets/blue-wave-icon.webp",
    "assets/henry-klassen.webp",
    "assets/time-core-icon.webp",
    "docs/checksums",
    "hbomb-rg-web-apps-social.png",
    "holiday-gallery.html",
    "index.html",
    "classic.html",
    "app.js",
    "data.js",
    "styles.css",
    "build-info.json",
    "assets/Media-Player.ico",
    "assets/Notepad.ico",
    "assets/Weather.ico",
    "assets/mockup.png",
    "assets/music/beautiful-chaos.webp",
    "assets/music/cold-city.webp",
    "assets/music/ghost-on-the-gardiner.webp",
    "assets/music/glass-static.webp",
    "assets/music/gravity-of-ghosts-2.webp",
    "assets/music/gravity-of-ghosts.webp",
    "assets/music/last-mile.webp",
    "assets/music/new-eden.webp",
    "assets/music/sleep-walker.webp",
    "assets/music/the-re-up.webp",
    "assets/previews/beautiful-chaos.mp3",
    "assets/previews/cold-city.mp3",
    "assets/previews/ghost-on-the-gardiner.mp3",
    "assets/previews/glass-static.mp3",
    "assets/previews/gravity-of-ghosts-2.mp3",
    "assets/previews/gravity-of-ghosts.mp3",
    "assets/previews/last-mile.mp3",
    "assets/previews/new-eden.mp3",
    "assets/previews/sleep-walker.mp3",
    "assets/previews/the-re-up.mp3",

    "orbit-deck-static-pulse-edition.webp",
    "previews",
    "robots.txt",
    "signal-in-the-snowfall-2-webgl-product.png",
    "sitemap.xml",
    "sorry-webgl-product.png",
    "static-pulse-preview.mp4",
    "subzero-signal-product.png",
    "test-pattern-webgl-product.png",
    "transfer-chat.html",
)

# CI/Cloudflare always default to committed HEAD. Local review may supply
# a tree from a temporary Git index (no new commit required).
tree = os.environ.get("HBOMB_ASSET_TREE", "HEAD")
if tree != "HEAD" and not re.fullmatch(r"[0-9a-f]{40}|[0-9a-f]{64}", tree):
    raise ValueError("HBOMB_ASSET_TREE must be a Git object SHA")
archive = subprocess.check_output(
    ["git", "archive", tree, "--", *PUBLIC_PATHS], cwd=ROOT
)
with TemporaryDirectory(dir=ROOT) as temp:
    staged = Path(temp) / "assets"
    with tarfile.open(fileobj=io.BytesIO(archive)) as bundle:
        bundle.extractall(staged, filter="data")

    output = ROOT / "dist"
    if output.exists():
        shutil.rmtree(output)
    staged.rename(output)
