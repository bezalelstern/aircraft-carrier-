"""Restore the full CVN 78 checkpoint bundle with Python 3.12 or newer."""
from pathlib import Path
import hashlib, shutil, tempfile, tarfile

root = Path(__file__).resolve().parent
target = root / 'snapshot'
if target.exists():
    raise SystemExit('snapshot already exists. Move it aside before restoring again.')
digest = hashlib.sha256()
with tempfile.TemporaryDirectory(dir=root) as tmp:
    archive = Path(tmp) / 'project.tar.gz'
    with archive.open('wb') as out:
        for i in range(27):
            data = (root / 'Parts' / 'C08' / f'project.{i:03}').read_bytes()
            digest.update(data)
            out.write(data)
    if digest.hexdigest() != '262e0cca393240c21e98eb4b366fef2e02210399710162957177b1c283eb5533':
        raise SystemExit('Archive checksum mismatch. Check the 27 parts.')
    with tarfile.open(archive) as bundle:
        for member in bundle:
            if member.isdir():
                continue
            if not (member.isreg() or member.islnk()):
                raise ValueError(member.name)
            path = (Path(tmp) / member.name).resolve()
            if not path.is_relative_to(Path(tmp) / 'snapshot'):
                raise ValueError(member.name)
            path.parent.mkdir(exist_ok=True, parents=True)
            with bundle.extractfile(member) as src, path.open('xb') as dst:
                shutil.copyfileobj(src, dst)
    (Path(tmp) / 'snapshot').rename(target)
print(target / 'C08' / 'Models' / 'Ford-C08.glb')
