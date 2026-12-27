/**
 * Visual effects for the Hyperspace lab: soft glow sprites, shockwave rings,
 * a nebula backdrop and a lens pass (chromatic fringe, vignette, grain).
 */
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export interface GlowPoints {
  points: THREE.Points;
  pos: Float32Array;
  size: Float32Array;
  col: Float32Array;
  alpha: Float32Array;
  /** call after writing the arrays */
  commit(): void;
  /** world-size to pixels factor; call when the canvas or camera changes */
  setScale(px: number): void;
  dispose(): void;
}

const VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
uniform float uScale;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale / max(0.1, -mv.z), 0.0, 256.0);
  vAlpha = aAlpha;
  vColor = aColor;
}`;

const FRAG = /* glsl */ `
uniform float uRing;
varying float vAlpha;
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float soft = exp(-d * d * 3.2);
  float ring = exp(-pow((d - 0.82) * 7.0, 2.0));
  float a = mix(soft, ring, uRing) * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}`;

export function glowPoints(n: number, ring = false): GlowPoints {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const col = new Float32Array(n * 3);
  const alpha = new Float32Array(n);
  const attrs = {
    position: new THREE.BufferAttribute(pos, 3),
    aSize: new THREE.BufferAttribute(size, 1),
    aColor: new THREE.BufferAttribute(col, 3),
    aAlpha: new THREE.BufferAttribute(alpha, 1),
  };
  for (const [k, a] of Object.entries(attrs)) geo.setAttribute(k, a);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uScale: { value: 600 }, uRing: { value: ring ? 1 : 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    pos,
    size,
    col,
    alpha,
    commit() {
      for (const a of Object.values(attrs)) a.needsUpdate = true;
    },
    setScale(px) {
      mat.uniforms.uScale.value = px;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

/** Big inverted sphere painted with a few soft nebula blobs. */
export function nebula(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#05060c';
  g.fillRect(0, 0, c.width, c.height);
  const blobs: [number, number, number, string][] = [
    [220, 150, 260, 'rgba(124,92,255,.30)'],
    [700, 300, 300, 'rgba(34,211,238,.20)'],
    [520, 90, 220, 'rgba(251,113,133,.14)'],
    [900, 120, 200, 'rgba(124,92,255,.22)'],
    [80, 400, 230, 'rgba(34,211,238,.14)'],
  ];
  for (const [x, y, r, col] of blobs) {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, c.width, c.height);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(150, 40, 20),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  m.name = 'nebula';
  return m;
}

/** Radial chromatic fringe + vignette + faint grain. */
export function lensPass(): ShaderPass {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAmount: { value: 0.0016 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse; uniform float uTime; uniform float uAmount; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec2 c = vUv - 0.5; float r = dot(c,c);
        vec2 off = c * r * uAmount * 22.0;
        float cr = texture2D(tDiffuse, vUv + off).r;
        float cg = texture2D(tDiffuse, vUv).g;
        float cb = texture2D(tDiffuse, vUv - off).b;
        vec3 col = vec3(cr, cg, cb);
        col *= 1.0 - smoothstep(0.18, 0.62, r) * 0.55;
        col += (hash(vUv * 900.0 + uTime) - 0.5) * 0.012;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
