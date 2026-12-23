# High Rinse

Industrial climbing for people with bad judgement.

**[Play it in the browser](https://vkhrystych.dev/ideas/highrinse/)** (keyboard and mouse)

![Boris and the gnome after a 40 m fall](docs/gnome.jpg)

A cartoon third-person game that runs in the browser. Tie your ropes on the roof, go over the edge, and wash, pressure-wash or paint a very tall building one strip at a time. A bad knot or a bad anchor lets go at a random moment. Falling never hurts.

Two jobs so far: 39 windows on Sunny Street 9, and a 60 m giraffe on the side of a hotel. It is a solo demo. It would be great in co-op, but I am not developing it any further, so that part is up to you.

## Run

```bash
npm install
npm run dev
```

Then open http://localhost:5240.

## Controls

| | |
|---|---|
| On the roof | WASD walk, Shift run, Space jump, E use, F tug an anchor or skip a step |
| On the rope | S down, W up, A/D sideways, Space push off, mouse moves the tool, LMB soap / jet, RMB squeegee / roller, C look around |

## Built with

Three.js and Vite, plain JavaScript. Every model, texture and sound is generated in code; there are no asset files. `CLAUDE.md` has the code map, `ART.md` the art direction.

![The finished mural](docs/giraffe.jpg)

## License

[MIT](LICENSE). Take the code, take the idea, change it, sell it, make money on it. Do whatever you want.
