// Everything that makes a job different lives here.
export const LEVELS = [
  {
    id: 'sunny', kind: 'windows', seed: 11, tools: ['sponge', 'squeegee'],
    W: 18, D: 12.5, base: 5, floors: 13, floorH: 3.3, H: 48.4, strips: [-5.4, 0, 5.4], door: 2.72,
    brick: '#e07a55', mortar: '#f3cfae', trim: 0xf7e8cf, parapet: 0xf2dcbc, coping: 0x5a6a80,
    shops: ['PIEROGI', 'KAWA', 'KWIATY'],
    roofColor: '#8d93a6', roofInk: '#3b4a6b', hutColor: '#f1d9b5', hut: [-5.6, -10.1], crate: [-1.6, -9.4],
    ac: [[6.9, -10.6], [4.4, -10.6]], tank: null, umbrella: [2.0, -10.6], laundry: [6.0, -8.4], pigeons: 10,
    anchors: [
      ['ring', -6.6, -6.4], ['beam', 0.2, -6.6], ['post', 6.8, -5.6], ['ring', 3.9, -6.2], ['post', -3.2, -6.2],
      ['pipe', -3.4, -3.5], ['antenna', 3.1, -3.4], ['gnome', 0.6, -3.3], ['vent', -6.4, -3.3], ['pipe', 6.6, -3.2, 2],
    ],
    wind: 0, payCell: 12, par: 600,
    env: {
      seed: 5, H: 48, depth: 12.5,
      sunDir: [0.62, 0.60, 0.55], sunColor: 0xffe3b8, sunIntensity: 4.3,
      skyTop: 0x1f6fd0, skyMid: 0x63b4ee, skyHorizon: 0xd9ecf2, groundBounce: 0xc9a98c,
      hemiSky: 0xbcd6f2, hemiGround: 0xe0ae88, hemiIntensity: 0.75, envIntensity: 0.62,
      cloudLit: 0xffffff, cloudShade: 0x9db6da, cloudCover: 0.36, fog: 0xbcd8ea, fogSun: 0xffdca8, fogNear: 120, fogFar: 900, groundHaze: 0.22, scatter: 0.55,
      lift: [0.004, 0.003, 0.012], gain: [1.03, 1.0, 0.95], sat: 1.07, contrast: 0.2,
      // city: a fresh riverside town, cream and terracotta with teal accents
      road: 0x72695f, walk: 0xc4b49c, lot: 0xc2b08f, grass: 0x7da24a, hills: 0x6f9a68, forest: 0x4c7d45, crop: 0xd9bd62, rock: 0xb0a596, snow: 0xe8ecee, mount: 0.8, river: 0x3b7f84, pond: 0x43989a,
      glassA: 0x2b4656, glassB: 0x7fb0c0, litWindows: 0.03,
      hMin: 11, hMax: 25, nearMax: 25, towers: 0.10, towerMin: 42, towerMax: 78, wheelR: 23, castle: [215, 560],
      marks: { '0,1': 'square', '-1,1': 'park', '1,3': 'cathedral', '2,3': 'fair', '-1,4': 'tvtower', '3,1': 'crane52', '-3,-2': 'crane58', '-2,-3': 'opera' },
      kinds: { near: ['merchant', 'longroof', 'mansard', 'loft', 'bays', 'longroof', 'bays'], mid: ['merchant', 'longroof', 'mansard', 'loft', 'bays', 'slab', 'longroof', 'works'], far: ['longroof', 'mansard', 'loft', 'slab', 'merchant', 'office', 'bays'], tall: ['tower', 'office', 'tower', 'deco'] },
      palette: {
        plaster: [0xeadbb8, 0xe6cf9f, 0xdca579, 0xe8c9ae, 0xdfd6c2, 0xc98d68, 0x9dbfb4, 0xe0b968, 0xb9c9c4, 0xe3b8a0], brick: [0xb0573c, 0xc06c48, 0x9c4c38, 0xc88a60], stone: [0xe2d3b4, 0xe6dcc6, 0xd8bf98, 0xd9cdb8],
        modern: [0xe6dcc8, 0xd9d6c8, 0xc9d2c8, 0xe0bf98], glass: [0x6fa3a8, 0x86aebc, 0x7f9f94], fin: [0xe6dfcf, 0xc9b48c, 0x8a9a9a], accent: [0x3f8f8a, 0xc9603f, 0x5f8a6a, 0x4f7f9a, 0xdca23f, 0x8a4a3a],
        trim: [0xdfd4bc, 0xd9ccb0, 0xe0d8c6, 0xd3c2a0], tile: [0xc2603c, 0xb04f34, 0xcf7a4a, 0xa85a40, 0xc86a48], slate: [0x5f7480, 0x4f7f78, 0x6d7078, 0x7a5a50],
      },
      leaves: [0x6d9c3e, 0x86ac48, 0x4f8a48],
    },
  },
  {
    id: 'giraffe', kind: 'mural', seed: 23, tools: ['jet', 'roller'],
    W: 20, D: 15, base: 10, H: 74, strips: [-5.2, 0, 5.2], door: 2.6,
    trim: 0xf6efe2, parapet: 0xe9ddcb, coping: 0x3a4356,
    roofColor: '#a4949c', roofInk: '#7a2f55', hutColor: '#e8c7b8', hut: [6.2, -11.6], crate: [2.6, -10.6],
    ac: [[-7.8, -8.4], [-7.8, -10.4]], tank: [-3.6, -11.6], umbrella: null, laundry: null, pigeons: 12,
    neon: { text: 'HOTEL', x: -2.2, z: -9.0 },
    anchors: [
      ['ring', -7.2, -5.4], ['beam', 5.4, -7.2], ['ring', 0.4, -6.4], ['post', 7.9, -5.2], ['post', -3.7, -6.6],
      ['neon', -5.4, -3.6], ['chair', 0.5, -3.5, 2.6], ['vent', 5.3, -3.4], ['antenna', 2.9, -3.8], ['pipe', -2.4, -3.3], ['gnome', 7.8, -3.0],
    ],
    wind: 1, payCell: 40, par: 1100,
    env: {
      seed: 19, H: 74, depth: 15,
      sunDir: [-0.72, 0.30, 0.6], sunColor: 0xffa95e, sunIntensity: 4.8,
      skyTop: 0x3b56b0, skyMid: 0xb08ac4, skyHorizon: 0xffc08c, groundBounce: 0xa87a70,
      hemiSky: 0xb9bdf0, hemiGround: 0xd09078, hemiIntensity: 0.8, envIntensity: 0.62,
      cloudLit: 0xffd9b0, cloudShade: 0xa886bc, cloudCover: 0.56, fog: 0xe9b3a0, fogSun: 0xffb066, fogNear: 110, fogFar: 820, groundHaze: 0.32, scatter: 0.9,
      lift: [0.010, 0.003, 0.018], gain: [1.05, 0.99, 0.95], sat: 1.04, contrast: 0.2,
      // city: a golden-hour metropolis, stone, brick and teal; the sunset does the colouring
      style: 'metro', road: 0x665d54, walk: 0xb8a78c, lot: 0xad9d82, grass: 0x7f9148, hills: 0x8a8458, forest: 0x5c6a3c, crop: 0xc9a04c, rock: 0xa08c78, snow: 0xe6dcd0, mount: 0.55, river: 0x3f7f86, pond: 0x3f8a8c,
      glassA: 0x24363c, glassB: 0x7f9c9c, litWindows: 0.24,
      hMin: 17, hMax: 38, nearMax: 37, towers: 0.34, towerMin: 56, towerMax: 118, wheelR: 27, castle: [-300, 520],
      marks: { '0,1': 'park', '-1,3': 'spire', '-2,3': 'fair', '1,3': 'opera', '0,4': 'twins', '-3,1': 'crane74', '3,3': 'crane80', '2,4': 'crane92', '-4,4': 'tvtower', '-1,-3': 'twins' },
      kinds: { near: ['loft', 'loft', 'mansard', 'bays', 'slab', 'office', 'loft', 'mansard', 'deco', 'bays', 'longroof'], mid: ['loft', 'office', 'mansard', 'slab', 'deco', 'bays', 'works'], far: ['loft', 'office', 'slab', 'mansard', 'deco'], tall: ['tower', 'office', 'deco', 'office', 'tower'] },
      palette: {
        plaster: [0xe3cfa6, 0xd9b483, 0xcf9468, 0xe6dac0, 0x8faea4, 0xc9b08c, 0xb9785a, 0xd8a85c], brick: [0xa04e36, 0x8a4232, 0xb8683f, 0x7a4a3a, 0xc08a5e], stone: [0xdcc8a0, 0xe2d6bc, 0xc9a878, 0xcdbfa8],
        modern: [0xe0d4bc, 0xc9c6b6, 0xa9bab0, 0xd0a478], glass: [0x3f7a7c, 0x5c8a94, 0x7a8a78, 0x9a8a68], fin: [0xd8c39a, 0xe2d8c4, 0x5a6a6c, 0xb08a54], accent: [0x2f7a78, 0xb8502f, 0x6f8a52, 0x3f6480, 0xd09a3a, 0x7c3a30],
        trim: [0xdbcfb4, 0xd3c29e, 0xd9cfbc, 0xc9b48c], tile: [0xb0553a, 0x9c4632, 0xbf6c44], slate: [0x4f6a74, 0x3f7a74, 0x5c5c62, 0x6e4a40],
      },
      leaves: [0x6f8f3e, 0x9a9a40, 0x54803f, 0xc9853a],
    },
  },
]
