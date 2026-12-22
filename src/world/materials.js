import * as THREE from 'three'
import { noiseTexture } from './textures.js'

/** Uniforms shared by every patched shader. */
export const G = {
  uTime: { value: 0 },
  uNoise: { value: null },
  uRim: { value: new THREE.Color(0xfff0d8) },
}

/** Haze: plain objects on purpose, three passes them by reference to every material, cached ones included. */
const AIR = { airSun: { value: { x: 0, y: 1, z: 0 } }, airCol: { value: { x: 1, y: 1, z: 1 } }, airPar: { value: { x: 0.35, y: 40, z: 0 } }, airMove: { value: { x: 0, y: 0, z: 0.5 } } }
export const tickAir = (t) => { AIR.airMove.value.x = t * 2.2; AIR.airMove.value.y = t * 0.8 }
export function setAir(sun, col, p) {
  Object.assign(AIR.airSun.value, { x: sun.x, y: sun.y, z: sun.z }); Object.assign(AIR.airCol.value, { x: col.r, y: col.g, z: col.b })
  Object.assign(AIR.airPar.value, { x: p.groundHaze ?? 0.3, y: p.hazeH ?? 26, z: p.scatter ?? 0.75 }); AIR.airMove.value.z = p.cloudShadow ?? 0.5
}

// A soft sky-coloured rim on everything lit: the cheapest way to get the "animated film" read on plain shapes.
let patched = false
export function initMaterials() {
  if (!G.uNoise.value) G.uNoise.value = noiseTexture()
  if (patched) return
  patched = true
  for (const k of ['standard', 'physical']) Object.assign(THREE.ShaderLib[k].uniforms, AIR)
  // three rotates its 5 shadow taps per pixel, which reads as hatching: use a fixed, wide, smooth kernel instead
  const C = THREE.ShaderChunk, a = C.shadowmap_pars_fragment.indexOf('float phi = interleavedGradientNoise'), b = C.shadowmap_pars_fragment.indexOf(') * 0.2;', a)
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, a) + `
    shadow = 0.; for (int i = 0; i < 14; i++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 14, .7) * radius, shadowCoord.z)); shadow /= 14.;` + C.shadowmap_pars_fragment.slice(b + 8)
  // cloud shadows sliding over the town; the job site itself stays mostly in the sun
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace('float getSunShadow(', `uniform vec3 airMove;
    float cloudSun(vec3 w) {
      vec2 p = (w.xz - airMove.xy) * .0105; p += .55 * vec2(sin(p.y * 1.7 + 1.3), sin(p.x * 1.3 - .7));
      float n = sin(p.x) * sin(p.y * 1.13 + .6) + .5 * sin(p.x * 2.3 + p.y * 1.1) * sin(p.y * 2.1 - p.x * .7) + .2 * sin(p.x * 5.1 + 2.) * sin(p.y * 4.7);
      return 1. - airMove.z * smoothstep(.12, .62, n) * smoothstep(26., 80., length(w.xz));
    }
    float getSunShadow(`).replace('return shadow;', 'return shadow * cloudSun(vSunShadowWorldPosition.xyz);')
  // aerial perspective: haze glows towards the sun, pools near the ground
  C.fog_pars_fragment += `
  #if defined(USE_FOG) && defined(STANDARD)
    uniform vec3 airSun, airCol, airPar;
  #endif`
  C.fog_fragment = `
  #if defined(USE_FOG) && defined(STANDARD)
  {
    float fd = length(vViewPosition); vec3 fv = inverseTransformDirection(-vViewPosition / fd, viewMatrix);
    float fy = max(cameraPosition.y + fv.y * fd, 0.);
    float ff = smoothstep(fogNear * .25, fogFar, fd); ff = 1. - pow(1. - ff, 1.55);
    ff = clamp(ff + airPar.x * exp(-fy / airPar.y) * smoothstep(35., 330., fd) * (1. - ff), 0., 1.);
    float fs = max(dot(fv, airSun), 0.);
    vec3 fc = fogColor + airCol * (pow(fs, 3.) * .28 + pow(fs, 14.) * .30) * airPar.z;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, ff);
  }
  #elif defined(USE_FOG)
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
  #endif`
  THREE.ShaderChunk.opaque_fragment = `
  #ifdef STANDARD
  {
    float rimV = 1.0 - saturate(dot(normalize(normal), normalize(vViewPosition)));
    float rimUp = 0.5 + 0.5 * inverseTransformDirection(normalize(normal), viewMatrix).y;
    float rimNear = 1.0 - smoothstep(25.0, 70.0, length(vViewPosition));
    outgoingLight += diffuseColor.rgb * pow(rimV, 3.5) * rimUp * 0.34 * rimNear;
  }
  #endif
  ` + THREE.ShaderChunk.opaque_fragment
}

const cache = new Map()
/** Cached plain material. */
export function mat(color, o = {}) {
  const key = JSON.stringify([color, { ...o, map: o.map?.uuid }])
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, ...o }))
  return cache.get(key)
}

/** Add code to a MeshStandardMaterial. `frag.color` runs right after the albedo map, `frag.rough` after roughness. */
export function patch(material, { uniforms = {}, vertHead = '', vert = '', fragHead = '', color = '', rough = '', emissive = '', key }) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: G.uTime, uNoise: G.uNoise }, uniforms)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN;\n${vertHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n
        #ifdef USE_INSTANCING
          mat4 wm_ = modelMatrix * instanceMatrix;
        #else
          mat4 wm_ = modelMatrix;
        #endif
        vW = (wm_ * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(wm_) * normal);\n${vert}`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform float uTime; uniform sampler2D uNoise;\n${fragHead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`)
  }
  material.customProgramCacheKey = () => key
  return material
}
