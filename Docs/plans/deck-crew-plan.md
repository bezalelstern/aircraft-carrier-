# Deck crew plan and status

Full plan, 24 December 2026: https://claude.ai/artifact/JmPpm76d23PrNgnGPexHn3

**Status, 24 December 2026: Bezalel approved the look (C02). Round I10 puts 60 people on deck and adds a launch crew with a director. It is on `main` since 24 December, 13:05, commit 50645d4, with I09 (deck story), C02 and ship F02.** To see it: https://claude.ai/artifact/TDHHJyy8bFzxCc9g7CBUoZ . One person up close: https://claude.ai/artifact/A6gEY4nVHJPq7cm7ynj43r . Reference: "People on deck" in `apps/experience/README.md`, and `Crew/README.md`.

**Crew round C03 = viewer round I17, 24 December 2026, 19:50: Bezalel approved the look and the motion. Pushed on branch `feature/crew-polish`, commit ea1441a, pull request #12. All tests pass, on GitHub too. It goes to `main` with I14, I15, I16 and F03 as one release, branch `release/i17-f03`, pull request #13. Bezalel approved that release in the dashboard at 20:05. At 20:15 it was not merged yet.** It contains I14, I15 and I16. I12 (deck sound) now follows I17 in `config/rounds.json` on this branch. Private previews: one person https://claude.ai/artifact/NMK71YFwsUSdzvop5DDfhc , on deck https://claude.ai/artifact/2ZhHhGiAwCVmWV6zQU8y9C . Files: `Crew/`, new `Crew/Web/rig.js` and `gait.js`, `apps/experience/crew.js`, new `tests/crew.test.mjs`.

- Motion: joints are blended one by one, so arms keep their length. Footprints are planned, so feet do not slide and people turn in steps. Signals have arcs and follow-through. Standing people change their pose.
- Look: 18,694 triangles up close, woven cloth, dirt, laced boots, neck gaiter as its own part, clear, amber and dark goggles, dark jackets. Radio, microphone, tie-down chain, tool pouch and torch by job (an estimate).

**Decided by Bezalel, 24 December 2026:** realistic look, 60 people, launch crew as the first scene.

**In C02**

- One body and face. People differ in build, skin tone, neck gaiter, gloves, trousers, dirt, pace and lettering on the back. Seven jersey colors.
- 18 motions. Walking, jogging and waiting come from motion capture. The signals follow the wording of Navy training text P-1211: come ahead, turn left and right, stop, tension, launch. Also thumbs up, salute, arms folded, hands on hips, talk, kneel, brace.
- The launch signal touches the deck. In that clip the bow is on the person's left.
- Lit wands for night, one extra draw call for everybody.
- Detail levels of 9,495, 2,100 and 420 triangles. One draw call per level, plus the same again for shadows.
- Poses depend only on the clip time that the caller gives, so replay and frame steps can work.
- The folder `Crew/` is new. No existing file was changed. The branch starts at 14625f8, before I08.

**In I10**

- 60 people: a launch crew of 12 and teams at the aircraft, weapons, fuel, tractors, landing area, crash equipment and lifts. Some walk to another place and back. They step aside for tractors and towed aircraft.
- The launch starts 6.5 s earlier. The jet rolls the last 9 m to the catapult behind the signals of the aircraft director: come ahead, stop, tension. The holdback man works at the nose gear, the catapult officer touches the deck, the catapult fires at 9.5 s (13.4 s since I53). The same in the deck story.
- Three new cameras (25 in total): Behind the yellow shirt, Yellow shirt, Launch officer. Scene tab: 60, 25 or none.
- `tests/crew.py` checks free places, all four catapults, the distance to the wing, rewinding, the deck story and stepping aside.

**Next, if wanted:** drivers and pilots, directors for taxi and landing, the landing officers' platform, tools and chocks in hand.

**Open**

- The signals follow text. None was compared with reference video.
- The Navy text gives the final launch signal to a catapult officer or a catapult safety petty officer. Who does it on the Ford's deck still needs a source.
- No chocks or tools in the hands yet. The coat lettering is plausible, not copied from a photo.
- Not tested on a real phone or graphics card.
- Places, numbers of people and times of the launch crew are estimates.
- On catapult 4 only 54 of 60 find a free place.
- People are left out of the mesh view. The viewer page grew from about 29 to 42 MB.
