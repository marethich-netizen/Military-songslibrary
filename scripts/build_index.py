"""Expand music packs and build the track list for local use or GitHub Pages."""
from pathlib import Path, PurePosixPath
from urllib.parse import quote
import json
import shutil
import zipfile

ROOT = Path(__file__).resolve().parent.parent
MUSIC = ROOT / "music"
PARTS = ROOT / "music-parts"
CACHE = MUSIC / "_bundled"


def unpack_parts():
    """Expand each pack into its own generated folder and return its MP3 paths."""
    files = []
    if not PARTS.is_dir():
        return files
    for archive in sorted(PARTS.glob("*.zip")):
        folder = (CACHE / archive.stem).resolve()
        with zipfile.ZipFile(archive) as pack:
            for entry in pack.infolist():
                name = PurePosixPath(entry.filename)
                if entry.is_dir() or name.suffix.lower() != ".mp3":
                    continue
                target = (folder / str(name)).resolve()
                if "\\" in entry.filename or name.is_absolute() or folder not in target.parents:
                    raise ValueError(f"Invalid MP3 path in {archive.name}: {entry.filename}")
                target.parent.mkdir(parents=True, exist_ok=True)
                with pack.open(entry) as source, target.open("wb") as output:
                    shutil.copyfileobj(source, output)
                files.append(target)
    return files


def get_tracks(bundled=()):
    MUSIC.mkdir(exist_ok=True)
    loose = (path for path in MUSIC.rglob("*")
             if path.is_file() and CACHE not in path.parents and path.suffix.lower() == ".mp3")
    tracks = []
    for path in sorted([*loose, *bundled]):
        relative = path.relative_to(ROOT).as_posix()
        tracks.append({"title": path.stem, "url": quote(relative, safe="/"), "size": path.stat().st_size})
    return tracks


if __name__ == "__main__":
    tracks = get_tracks(unpack_parts())
    (ROOT / "tracks.json").write_text(json.dumps(tracks, ensure_ascii=False, indent=2), encoding="utf-8")
