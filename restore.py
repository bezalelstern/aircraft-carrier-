"""Run python restore.py to reconstruct the two large originals."""
from pathlib import Path
import hashlib
root=Path(__file__).resolve().parent
for line in (root/'Parts/checksums.txt').read_text().splitlines():
    digest,name=line.split()
    dest=root/name
    data=b''.join(p.read_bytes() for p in sorted((root/'Parts').glob(dest.name+'.part-*')))
    if hashlib.sha256(data).hexdigest()!=digest:
        raise ValueError(name)
    if not dest.exists():
        dest.write_bytes(data)
    elif dest.read_bytes()!=data:
        raise FileExistsError(dest)
    print('Verified',name)
