"""Full snapshot files live in a separate, append-only repository (config/snapshots.json).

Git here keeps each round's manifest, frame, index and SHA-256. Assets/<ID>.json says
where the file is in the snapshot repository: path, blob and commit.

  python3 Timelapse/Scripts/assets.py fetch ID [ID ...]        copy into Timelapse/Snapshots and verify
  python3 Timelapse/Scripts/assets.py publish ID [ID ...]      store the files of recorded rounds and
                                                               write their Assets records
  python3 Timelapse/Scripts/assets.py publish ID --file PATH   take the file from PATH
  python3 Timelapse/Scripts/assets.py verify [--fetch]         records match their manifests, and with
                                                               --fetch also the stored bytes

A bare partial clone of the snapshot repository is kept in ~/.cache/ford-snapshots, or in
FORD_SNAPSHOTS_DIR. Only the blobs that are read are downloaded. FORD_SNAPSHOTS_URL replaces
the URL of config/snapshots.json, for example with a local mirror.
"""
import hashlib, json, os, subprocess, sys, tempfile
from pathlib import Path

TL = Path(__file__).resolve().parents[1]
ROOT = TL.parent
CONFIG = json.loads((ROOT / 'config/snapshots.json').read_text())
ASSETS = TL / 'Assets'
BRANCH = CONFIG.get('branch', 'main')


def sha256(data): return hashlib.sha256(data).hexdigest()
def manifest(k): return json.loads((TL / 'Manifests' / f'{k}.json').read_text())
def name(m): return Path(m['source']).name
def path(m): return f"{CONFIG['folder']}/{name(m)}"


def record(k):
    p = ASSETS / f'{k}.json'
    return json.loads(p.read_text()) if p.exists() else None


def git(d, *args, data=None, env=None):
    r = subprocess.run(['git', '-C', str(d), *args], input=data, capture_output=True, env=env)
    if r.returncode:
        raise RuntimeError(f"git {' '.join(args)}: {r.stderr.decode(errors='replace').strip()}")
    return r.stdout.decode().strip()


def store():
    """The bare partial clone, created on first use and updated to the remote branch."""
    d = Path(os.environ.get('FORD_SNAPSHOTS_DIR') or Path.home() / '.cache/ford-snapshots' / (CONFIG['repo'].split('/')[-1] + '.git'))
    url = os.environ.get('FORD_SNAPSHOTS_URL') or CONFIG['url']
    if not (d / 'HEAD').exists():
        d.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['git', 'clone', '-q', '--bare', '--filter=blob:none', url, str(d)], check=True)
    git(d, 'fetch', '-q', '--filter=blob:none', 'origin', f'+refs/heads/{BRANCH}:refs/remotes/origin/{BRANCH}')
    return d


def tip(d, ref):
    r = subprocess.run(['git', '-C', str(d), 'rev-parse', '--verify', '-q', ref + '^{commit}'], capture_output=True, text=True)
    return r.stdout.strip() or None


def blob(d, oid):
    r = subprocess.run(['git', '-C', str(d), 'cat-file', 'blob', oid], capture_output=True)
    if r.returncode:
        raise RuntimeError(f'blob {oid}: {r.stderr.decode(errors="replace").strip()}')
    return r.stdout


def check(k, r, m):
    """A record has to describe the file of its manifest."""
    if not r: raise LookupError(f'{k} has no record in Timelapse/Assets. Run assets.py publish {k}')
    want = dict(id=k, repo=CONFIG['repo'], path=path(m), sha256=m['sha256'])
    bad = [f for f, v in want.items() if r.get(f) != v]
    if bad or not r.get('blob') or not r.get('commit') or not r.get('bytes'):
        raise ValueError(f'{k}: record differs from its manifest in {bad or "blob, commit or bytes"}')
    if 'bytes' in m and m['bytes'] != r['bytes']: raise ValueError(f'{k}: {r["bytes"]} bytes, manifest says {m["bytes"]}')


def read(k, d=None):
    """The verified bytes of round k."""
    m, r = manifest(k), record(k)
    check(k, r, m)
    d = d or store()
    data = blob(d, r['blob'])
    if len(data) != r['bytes'] or sha256(data) != m['sha256']:
        raise ValueError(f'{k}: stored bytes differ from the manifest')
    return data


def fetch(keys):
    d = store()
    for k in keys:
        m = manifest(k)
        dst = TL / m['source']
        if dst.exists() and sha256(dst.read_bytes()) == m['sha256']:
            print(k, 'already in', dst.relative_to(ROOT)); continue
        if dst.exists(): raise FileExistsError(f'{dst} differs from its manifest. Move it away first.')
        data = read(k, d)
        dst.parent.mkdir(exist_ok=True)
        tmp = dst.with_name(dst.name + '.part')
        tmp.write_bytes(data)
        tmp.replace(dst)
        print(k, '->', dst.relative_to(ROOT))


def added(d, ref, p):
    """The commit that added path p."""
    return git(d, 'log', '-1', '--format=%H', '--diff-filter=A', ref, '--', p) or None


def commit(d, parent, entries, message):
    """A commit on top of parent that adds entries [(path, blob)]. Existing paths are never changed."""
    with tempfile.TemporaryDirectory() as t:
        env = dict(os.environ, GIT_INDEX_FILE=str(Path(t) / 'index'))
        if parent: git(d, 'read-tree', parent, env=env)
        for p, oid in entries:
            if parent and git(d, 'ls-tree', parent, '--', p): raise FileExistsError(f'{p} is already stored')
            git(d, 'update-index', '--add', '--cacheinfo', f'100644,{oid},{p}', env=env)
        tree = git(d, 'write-tree', env=env)
    return git(d, 'commit-tree', tree, *(['-p', parent] if parent else []), '-m', message)


def publish(keys, file=None, push=True):
    """Store the files of recorded rounds, one commit each, push, then write their records."""
    d = store()
    remote = tip(d, f'refs/remotes/origin/{BRANCH}')
    head, todo = remote, []
    for k in keys:
        m = manifest(k)
        if record(k):
            check(k, record(k), m); print(k, 'already published'); continue
        src = Path(file) if file else TL / m['source']
        data = src.read_bytes()
        if sha256(data) != m['sha256']: raise ValueError(f'{src} differs from manifest {k}')
        oid = git(d, 'hash-object', '-w', '--stdin', data=data)
        p = path(m)
        old = head and git(d, 'ls-tree', '--format=%(objectname)', head, '--', p)
        if old and old != oid: raise FileExistsError(f'{p} is stored with other bytes')
        if not old:
            head = commit(d, head, [(p, oid)], f"{k}: {m['summary'][:72]}\n\nsha256 {m['sha256']}")
        todo.append((k, m, p, oid, len(data)))
    if not todo: return
    if head != remote:
        if not push:
            print('Stored locally only. Run publish again without --no-push.'); return
        out = subprocess.run(['git', '-C', str(d), 'push', '-q', 'origin', f'{head}:refs/heads/{BRANCH}'], capture_output=True, text=True)
        if out.returncode:
            raise RuntimeError('Push failed. Another chat may have stored a round meanwhile: run publish again.\n' + out.stderr.strip())
        git(d, 'fetch', '-q', '--filter=blob:none', 'origin', f'+refs/heads/{BRANCH}:refs/remotes/origin/{BRANCH}')
    ref = f'refs/remotes/origin/{BRANCH}'
    ASSETS.mkdir(exist_ok=True)
    for k, m, p, oid, size in todo:
        if git(d, 'ls-tree', '--format=%(objectname)', ref, '--', p) != oid: raise RuntimeError(f'{p} did not arrive')
        rec = dict(id=k, repo=CONFIG['repo'], path=p, blob=oid, commit=added(d, ref, p), bytes=size, sha256=m['sha256'])
        with (ASSETS / f'{k}.json').open('x') as f: f.write(json.dumps(rec, indent=1) + '\n')
        print(k, 'published', rec['commit'][:7])


def verify(download=False):
    """Every record matches its manifest. With download, the stored bytes too."""
    d = store() if download else None
    n = 0
    for p in sorted(ASSETS.glob('*.json')):
        k = p.stem
        if download: read(k, d)
        else: check(k, record(k), manifest(k))
        n += 1
    print(n, 'records match their manifests' + (' and the stored bytes' if download else ''))


if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('command', choices=['fetch', 'publish', 'verify'])
    a.add_argument('ids', nargs='*')
    a.add_argument('--file', type=Path, help='publish: take the snapshot from this file')
    a.add_argument('--no-push', action='store_true', help='publish: commit in the local store only')
    a.add_argument('--fetch', action='store_true', help='verify: download and hash every file')
    o = a.parse_args()
    if o.command == 'verify': verify(o.fetch)
    elif not o.ids: a.error('name at least one round')
    elif o.command == 'fetch': fetch(o.ids)
    else:
        if o.file and len(o.ids) != 1: a.error('--file takes one round')
        publish(o.ids, o.file, not o.no_push)
