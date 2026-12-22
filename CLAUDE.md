# High Rinse

Cartoon third-person game about industrial climbers, Three.js + Vite, plain JS modules. Rig the ropes on the roof, go over the edge,
clean / wash / paint the facade top to bottom, one strip at a time. A bad rig fails at a random moment and you fall. Falling never hurts.

Status: single-player demo, two jobs. Working title.

## Run
- `npm run dev` -> http://localhost:5240 (no HMR, reload by hand). `npm run build && npm run serve` -> :5241 (LAN too).
- `npm test`: rules (rig failures, wash/paint mask). `npm run e2e [names]`: a bot plays both jobs with real inputs and breaks the rig in every way; needs dev on 5240.
- `node tools/real.mjs`: real-time DOM events, pointer lock, knots by mouse, fps. `node tools/aim.mjs`: tool reach left/right/up/down and leg placement.
- `npm run shot -- '/?manual&l=1' name 'app.step(60)'`: screenshot into `shots/`. `?manual` stops the loop, step it with `app.step(n)`.
- `node tools/looks.mjs <prefix> [names]`: beauty shots of both jobs into `shots/`. `node tools/perf.mjs`: calls, triangles, ms per frame. Both take `BASE=`.
- The trailer (capture, score, edit) lives in its own local project, `../highrinse-trailer`. Screenshots in `README.md` come from it.
- URL: `l=0|1` job, `q` disables auto quality. Always launch headless with `--mute-audio`.

## Core loop (from the brief, keep it)
1. Crate -> ropes. Two ropes: working (orange) and backup (blue), each on its own anchor. Tug (F) tells how solid an anchor is.
2. Knot minigame: trace, tighten, lock the carabiner. "Good enough" lets you stop early on purpose.
3. At strip 1/2/3: throw ropes, edge pad, clip in (thread the descender), over the edge. Every safety step can be skipped.
4. Hang: S down, W up, A/D sideways, Space push off, LMB prep tool, RMB finish tool. Ground -> lift -> next strip.
   The mouse moves the tool over the wall 1:1 in every direction (`Game.mouse`, `aimOff`), the working hand swaps by side; hold C or push past arm's reach to look around.
5. The rig stays on its strip after a safe descent (`Rig.release`): only the clip is undone. It is cleared by a fall, by untying, or pulled up to move to another strip (knots stay tied).

Rules in `src/rig/rig.js`: weakest link >= 0.7 never fails; below that a hidden random fuse. No pad: both ropes wear through.
Main fails -> backup catches (if good) -> otherwise fall. The game never hints at the exact fuse, only a creak shortly before.

## Map
- `src/main.js` App: state machine, input, settings, save (`localStorage highrinse.v1`). `src/game.js` Game: one job, interactions, events, effects.
- `src/player/player.js` walk / over / rope (pendulum with feet) / fall / splat, and FollowCam. `character.js` procedural climber (noodle limbs, IK, 4 outfits). `ropes.js` rope drawing.
- `src/rig/` rules and knot minigame (centreline + over/under order per crossing).
- `src/world/workmask.js` facade state (RGBA8: dirt, foam, paint, wetness), tools, scoring cells; no three.js inside. `facade.js` glass with fake rooms, mural wall. `mural.js` the giraffe. `levels.js` all per-job data.
- World art, all procedural: `sky.js` + `clouds.js` (cloud panorama ray-marched once at load), `air.js` (birds, airliner), `materials.js` (shared look: haze, cloud shadows, shadow kernel, `patch()`),
  `city.js` + `skyline-*.js` (town, landmarks, river), `street.js` + `street-*.js` (people, traffic, trees, furniture), `building.js` + `facade-*.js` (hero building, shops, hotel), `roof.js` + `roof-*.js` (anchors, props), `src/player/character-*.js` (climber).
- `src/fx/post.js` N8AO + ink outline from depth + bloom + grade. No CSS `backdrop-filter` over the canvas (Chrome on macOS flickers); blur is in the post chain.
- `src/core/audio.js` all sound is synthesised.

A new job = an entry in `levels.js` (+ i18n `lv_<id>`, `lv_<id>_d`). `kind: 'windows'` or `'mural'` picks the facade builder. UI strings live in `src/core/i18n.js` (English only).

## Multiplayer plan (not built)
Goal: 1 to 4 friends, solo stays fully playable. Join by link / room code.
- Model: host-authoritative, WebRTC data channels, small WebSocket relay for signalling and fallback.
- Prepared already: `emptyInput()` is the serialisable per-player packet; `Player` takes its input as an argument; `Rig` and `WorkMask` are render-free; `OUTFITS` has 4 climbers.
- To do: `Game.pl` -> list of players (camera, HUD and sound follow the local one); a `Rig` per player, anchors shared; strips can be worked in parallel;
  sync positions at 20 Hz with interpolation; send brush strokes (tool, from, to, dt), not pixels, plus a mask snapshot on join; failure fuses are rolled on the host only.
- Co-op ideas: buddy check of a friend's knots, two people on one anchor, holding a friend's rope, pulling them up, pranks (opening someone's carabiner), one washes while the other paints.

## Style
Binding art direction: `ART.md`. Light, haze and grade are tuned per job in `levels.js`; judge every visual change on `looks.mjs` shots of both jobs.
Cartoon realism: chunky shapes, warm light, cool shadows, thin ink outlines, dry humour. Height must feel scary: keep the street visible, keep it tall.
