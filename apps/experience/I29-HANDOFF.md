# I29 deck sound integration

Branch feature/deck-life-sounds, based on d2a7b867 (I23). See SOUND.md for listening
points and sound/recordings/SOURCES.md for credits. Leave the PR in draft until Bezalel listens.

## Plan for the integration agent

1. Compare the latest main and feature/deck-propulsion (I27). Neither was merged here.
   Preserve the round claim. Resolve shared files by function.
2. In audio.js keep I27 engine banks plus both PA banks and the machine and weather
   imports. Keep one world and limiter. Call quietMachines on mute and hide.
   In Ocean/main.js keep main's changes and expose weather.light in env() for cancellation.
3. In panels/sound.js preserve I27 aircraft rows. Pass the live clock, jump, crew,
   machines and weather before hearCrafts clears jumped. Check the active jet mask.
4. Combine sound/bank.js buffers. In sound/deck.js set all voices before settle.
   Keep cancellation and grouped hit accounting in sound/world.js. Counts cover world
   voices. Flight audio and PA have separate paths. Check the combined load after I27.
5. Keep crew.soundRows read-only. Preserve the rig clock and leg curves.
   Pass true to flight.hear only on Living Deck. The plan owns its panels.
   A standalone launch keeps its old loop and strikes. Try another panel at the same time.
6. Run node --test tests/*.test.mjs and node Ocean/experience.mjs.
   Run python3 tests/sound.py, python3 tests/livedeck.py and python3 tests/story.py
   one at a time. See Docs/Self-hosted-tests.md. Check pause, hide, mute, seeks,
   lightning off, 1x to 16x and inactive levels within 1 dB of the parent.
   Check horn masking, crew contact and the lower panel strike on a phone and headphones.

## Evidence

16 focused Node tests passed in a partial checkout. Chromium OfflineAudioContext
rendered the actual audio bundle with mock scene inputs. No full viewer build, full
suite, GPU, phone or I27 comparison was verified here. Listening files stay outside the build.

- Operations at 1x, ear (159,21.7,26). Steps, warning at 4 s, lift at 9 s, tractor at 11 s.
  Peak 0.229, up to 10 world voices before preview gain.
- Storm at 1x, ear (183,21.7,0), storm 0.74. Idle jet, runner, deflector up at 5 s
  and down at 10 s. Peak 0.472, up to 16 world voices before preview gain.

The pump is intentional. Manual lifts warn at motion onset. Thunder range and PA
words are estimates. No wave-off, foul or clear call until the plan provides reliable events.

## Second mix

Outside only, keep both PA banks at +3 dB, thunder at +2 dB and rain at -1.5 dB relative to
29328cd1. The trims apply to each source before mixing. They do not change the
master, cockpit, horn, jet or wind. The peaks above are from this second mix.
