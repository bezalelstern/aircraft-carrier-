# CVN-78 construction film

Run from the repository root. Use Blender 4.3.2 on PATH for model capture, Python 3.11+, Pillow, DejaVu fonts and FFmpeg with libx264. Linux is the tested platform. All sources must be self-contained. No network or GPU is required for the preview.

## Agent handoff

1. Sync main without discarding edits. Read the last model and sea IDs with the command below. Work from the actual latest cumulative source for your track. Never label an independent branch as a continuation. Reconcile parallel changes in Blender or Three.js first.
2. Save a unique full snapshot outside Timelapse. Keep existing mesh names and tl_id properties. For new meshes assign a unique persistent string in obj['tl_id'] once and save it. Do not copy an ID to a duplicate. When renaming a legacy object, set tl_id to its old key including the name: prefix. For a replacement give the new object a fresh ID and set tl_replaces to the predecessor key. Preserve metre units, X forward, Y port, Z up and waterline zero.
3. Run the matching command with actual IDs, path and short English summary. record.py stores the full file in the snapshot repository and writes Assets/ID.json. Use one capture per completed round. Choose wide, edge, bow or island. The sea track takes the complete standalone HTML plus a clean 16:9 Hero JPEG from that same revision. Use ?qa and shot('Hero',4.24) after warming up at 4 and 4.12 seconds. Keep the same viewport and no UI.
4. Inspect the manifest, the frame and Animation/Ford-Timelapse.mp4. Check that the new ID appears once. Commit the new files under Manifests, Frames, Index and Assets with your model changes. Never commit a file under Snapshots: it is a local copy that Git ignores. Sync again before pushing. Run film.py again after any merge. Never force push or overwrite a round. If you cannot push, return the new files and the snapshot as a ZIP with paths intact. Unshared work cannot be discovered.

```sh
(cd Timelapse && python3 -c "import sys; sys.path.insert(0,'Scripts'); from film import timeline; print({r['track']:r['id'] for r in timeline()})")
python3 Timelapse/Scripts/record.py D01 C08 /work/Ford-D01.blend "Deck fittings" --view wide
python3 Timelapse/Scripts/record.py S17 S16C /work/S17.html "Storm swell" --hero /work/S17.jpg
python3 Timelapse/Scripts/film.py
```

The examples assume C08 and S16C are still the latest. record.py rebuilds immediately. film.py validates both parent chains and selected frame hashes. A fork, missing parent or inconsistent snapshot stops assembly. Animation/timeline.json records frame offsets at 30 fps. The film groups model history first and the environment second. The opening isolates layers of Base. Cyan highlights visible pixel changes, including shading. The edit is a silent review cut, not the final cinematic animation.

## Snapshot files

Full snapshot files (.blend and .html) live in the private, append-only repository named in config/snapshots.json, not in this one. Git here keeps each round's manifest, frame, index and SHA-256, and Assets/ID.json gives the file's path, blob and commit there. film.py and tools/rounds.mjs check that each record matches its manifest. A new model or sea round fails the checks without its record, and so does a new file under Snapshots.

```sh
python3 Timelapse/Scripts/assets.py fetch S52 D21     # local copies in Timelapse/Snapshots, SHA-256 checked
python3 Timelapse/Scripts/assets.py publish D22       # store the file of a recorded round, if record.py could not
python3 Timelapse/Scripts/assets.py verify --fetch    # download every stored file and compare its SHA-256
```

The script keeps a bare partial clone in ~/.cache/ford-snapshots and downloads only the files it reads, so nobody needs to clone the snapshot repository. Publishing needs push access to it. Never change, rename or delete a stored file. Rounds up to S52 and F05 were moved there from this repository on 29 December 2026, byte for byte. Their files stay in the Git history here. Older rounds (Base to C08, S01 to S16C) were never in Git and stay in the archive below.

## Archive

The portable archive includes full historical sources, raw scans, locked renders and the review cut. Git contains the compact replay data. Historical Blender sources also live in Models and the restore_c08.py archives. Base and r1 through r4 precede A05. A09 and A10 follow C06. Historical dates use UTC calendar days. Sea variants S16A and S16B use stern views. The camera field is authoritative. The web track stores screenshots and available render metrics, without per-object Blender deltas.

Each Index/*.json.gz stores raw mesh geometry hashes, world matrices, names, object colors, groups and hidden names. Manifests compare render-enabled meshes, counting raw polygons before modifiers. Transform changes include scaling and rotation. Object name fallback can misclassify renamed or reused objects. Explicit replacement pairs are a subset of additions and removals. Hidden archives stay in the original files. Materials, procedural modifiers and animations are not compared. Blender scans never save changes into the source file.

Scripts/history.py is a one-time historical import for Base through S16 using the original snapshots, measurements, scans and stills in a fresh staging directory. For normal replay use film.py. To recreate the opening run Blender with the Base file and Scripts/scan.py followed by -- Base wide --assembly.

## Integrated viewer checkpoints

The integration track follows the model and sea chapters. Its first checkpoint is I01. It uses independent parent IDs. Build and test the viewer following apps/experience/README.md. The committed JPEG and manifest are sufficient for film replay. The HTML digest records the exact offline build. integration.py stores the built HTML in the snapshot repository, so later rounds can be fetched like any other. The HTML of the integration rounds up to I44 was never stored.

For a later revision, set a fresh experience ID in config/versions.json, build it, run tests/experience.py and run the following commands with the actual parent and summary.

```sh
python3 Timelapse/Scripts/integration.py I01 "Short English description"
python3 Timelapse/Scripts/film.py
```
