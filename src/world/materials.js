import * as THREE from 'three'
import { noiseTexture } from './textures.js'

/** Uniforms shared by every patched shader. */
export const G = {
  uTime: { value: 0 },
  uNoise: { value: null },
  uRim: { value: new THREE.Color(0xfff0d8) },
}

// A soft sky-coloured rim on everything lit: the cheapest way to get the "animated film" read on plain shapes.
let patched = false
export function initMaterials() {
  if (!G.uNoise.value) G.uNoise.value = noiseTexture()
  if (patched) return
  patched = true
  THREE.ShaderChunk.opaque_fragment = `
  #ifdef STANDARD
  {
    float rimV = 1.0 - saturate(dot(normalize(normal), normalize(vViewPosition)));
    float rimUp = 0.5 + 0.5 * inverseTransformDirection(normalize(normal), viewMatrix).y;
    float rimNear = 1.0 - smoothstep(25.0, 70.0, length(vViewPosition));
    outgoingLight += diffuseColor.rgb * pow(rimV, 3.0) * rimUp * 0.55 * rimNear;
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
