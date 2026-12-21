# Art direction (every visual change is judged against this)

Reference feel: a frame from a top-tier animated feature (Spider-Verse warmth, Pixar material richness, Townscaper charm). Chunky cartoon shapes with REAL material detail. "Cartoon realism".

1. **Silhouette first, then big shapes, then crafted small detail.** No naked boxes anywhere the player can look. Everything has bevels, thickness, a base, a top, a joint, a story.
2. **Three scales of detail**: large colour blocks, medium construction (frames, cornices, bolts, seams), small wear (edge highlights, drips, stains, stickers). Detail clusters near focal points, calm areas between.
3. **Colour**: warm lit side, cool but not navy shadow. A few saturated accents on softer neutrals; never everything saturated at once. No pure black, no pure white albedo (keep 0.04 to 0.85) or bloom will eat it.
4. **Light is fixed**: sky.js / post.js / materials.js are owned by the lead. Do not fight it with emissive hacks. Emissive only for things that emit light.
5. **Imperfection**: slight rotation, scale and hue variation on repeated things. Nothing perfectly aligned that people placed by hand.
6. **Humour**: small jokes people discover (dry, wordless when possible).
7. **No artefacts**: no z-fighting (min 2 cm between coplanar faces), no shimmering sub-pixel texture at distance (fade detail with fwidth / distance), no floating or intersecting junk.
8. **Budget** for the whole game: 60 fps at 1080p high on an M1, so merge static geometry by material, instance repeats, keep textures <= 2048. Everything procedural: no downloaded assets.
