import * as THREE from 'three';
import { ALGOS, ALGO_ORDER } from '../core/catalog';
import { type Angles, NEVER, buildCloud, project4, rotate4, tesseract, zeroAngles } from '../core/hyper';
import { type AlgoId, runSearch } from '../core/pathfinding';
import { Scene3D } from '../render/scene3d';
import { clamp, fmt, h } from '../ui/dom';
import { Player } from '../ui/player';
import { clearBoard, randomise, resize, setPiece, setup, subscribe } from '../ui/store';
import { icon, metric, panel, pieceRow, seg, slider, timeline } from '../ui/widgets';
import type { Lab } from './types';

const RAMP = ['#7c5cff', '#38bdf8', '#34d399', '#fbbf24', '#fb7185'].map((c) => new THREE.Color(c));
const GOLD = new THREE.Color('#ffd66b');
const TAU = Math.PI * 2;
let algo: AlgoId = 'astar';

function ramp(f: number, out: THREE.Color) {
  const x = clamp(f, 0, 1) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(x));
  return out.copy(RAMP[i]).lerp(RAMP[i + 1], x - i);
}

export const hyperLab: Lab = {
  id: 'hyperspace',
  title: 'Hyperspace',
  tagline: 'A search in four dimensions',
  blurb: 'Every generated square becomes a point in 4D: column, row, time and cost. Rotate the search through the fourth axis and watch its shape turn inside out.',
  accent: '#c084fc',
  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M8 10l4-2 4 2v4l-4 2-4-2z" opacity=".75"/><path d="M4 8l4 2M20 8l-4 2M4 16l4-2M20 16l-4-2M12 4v4M12 20v-4" opacity=".6"/></svg>',

  mount({ stage: root, side, dock }) {
    root.classList.add('stage');
    root.dataset.mode = '3d';
    const layer = h('div.layer.l3d');
    const overlay = h('div.overlay');
    root.append(layer, overlay);

    const hasGL = (() => {
      try {
        const c = document.createElement('canvas');
        return !!(c.getContext('webgl2') || c.getContext('webgl'));
      } catch {
        return false;
      }
    })();
    if (!hasGL) {
      layer.append(h('p.hint', { style: { padding: '24px' } }, 'WebGL is not available in this browser, so the 4D view cannot be drawn.'));
      return () => root.replaceChildren();
    }

    const sc = new Scene3D(layer, { autoRotate: false });
    sc.controls.maxPolarAngle = Math.PI;
    sc.controls.minDistance = 3;
    sc.controls.maxDistance = 140;
    for (const o of sc.scene.children) if (o.name === 'floor' || o instanceof THREE.GridHelper) o.visible = false;
    sc.scene.fog = new THREE.FogExp2(0x07080d, 0.012);

    const player = new Player();
    const tl = timeline(player, { unit: 'event' });
    dock.append(tl.el);

    // ---------------------------------------------------------------- state
    let cloud = buildCloud(runSearch(algo, { board: setup.board, piece: setup.piece, start: setup.start, goal: setup.goal }), setup.board.size);
    let inst: THREE.InstancedMesh | null = null;
    let edges: THREE.LineSegments | null = null;
    let edgePos = new Float32Array(0);
    let edgeCol = new Float32Array(0);
    let cursorBox: THREE.LineSegments | null = null;
    let frame: THREE.LineSegments | null = null;
    const frameGeo = tesseract(1);

    const user: Angles = zeroAngles();
    let spin = true;
    let spinRate = 1;
    let spinT = 0;
    let depth = 22;
    let persp = 1;
    let showEdges = true;
    let showFrame = true;
    let showSlice = true;
    let slab = 100;

    // ---------------------------------------------------------------- side panel
    const pieces = pieceRow(setup.piece, (p) => setPiece(p));
    const sizeSl = slider('Board size', 4, 16, setup.board.size, (v) => resize(v), (v) => `${v}×${v}`);
    const algoSeg = seg<AlgoId>(
      ALGO_ORDER.map((id) => ({ value: id, label: ALGOS[id].short, color: ALGOS[id].color, title: ALGOS[id].name })),
      algo,
      (a) => {
        algo = a;
        rebuild(true);
      },
      'algos',
    );
    const rot = (key: 'xw' | 'yw' | 'tw', label: string) =>
      slider(label, -180, 180, 0, (v) => (user[key] = (v / 180) * Math.PI), (v) => `${v}°`);
    const sXW = rot('xw', 'Column ↔ cost');
    const sYW = rot('yw', 'Row ↔ cost');
    const sTW = rot('tw', 'Time ↔ cost');
    const spinCheck = h('label.check', null, h('input', { type: 'checkbox', checked: true, onchange: (e: Event) => (spin = (e.target as HTMLInputElement).checked) }), 'Spin through 4D');
    const spinSl = slider('Spin speed', 1, 40, 10, (v) => (spinRate = v / 10), (v) => `${(v / 10).toFixed(1)}×`);
    const depthSl = slider('Eye distance', 8, 60, depth, (v) => (depth = v), (v) => String(v));
    const perspSl = slider('Perspective', 0, 100, 100, (v) => (persp = v / 100), (v) => `${v}%`);
    const slabSl = slider('Time slab', 2, 100, 100, (v) => (slab = v), (v) => (v >= 100 ? 'all' : `${v}%`));
    const chk = (label: string, init: boolean, fn: (v: boolean) => void) =>
      h('label.check', null, h('input', { type: 'checkbox', checked: init, onchange: (e: Event) => fn((e.target as HTMLInputElement).checked) }), label);

    const legend = h('div.legend', null, h('span', null, 'cheap'), h('i'), h('span', null, 'costly'));
    legend.querySelector('i')!.setAttribute('style', `background:linear-gradient(90deg,${RAMP.map((c) => `#${c.getHexString()}`).join(',')})`);
    const axes = h(
      'ul.axes',
      null,
      ...[
        ['x', 'board column'],
        ['y', 'board row'],
        ['t', 'event number'],
        ['w', 'path cost so far'],
      ].map(([k, v]) => h('li', null, h('b', null, k), v)),
    );
    const m = {
      points: metric('Points'),
      shown: metric('Visible'),
      span: metric('Cost span'),
      angle: metric('4D angle'),
    };
    const note = h('p.insight');

    side.append(
      panel('Search', algoSeg.el, pieces.el, sizeSl.el, h('div.row', null,
        h('button.btn', { type: 'button', html: `${icon.dice}<span>Random</span>`, onclick: () => randomise() }),
        h('button.btn', { type: 'button', html: `${icon.eraser}<span>Clear</span>`, onclick: () => clearBoard() }),
      )),
      panel('Rotate in 4D', sXW.el, sYW.el, sTW.el, spinCheck, spinSl.el),
      panel('Projection', depthSl.el, perspSl.el, slabSl.el,
        h('div.row.checks', null,
          chk('Tree edges', true, (v) => (showEdges = v)),
          chk('Hypercube', true, (v) => (showFrame = v)),
          chk('Now-slice', true, (v) => (showSlice = v)),
        )),
      panel('Axes', axes, legend, note),
      panel('Cloud', h('div.metrics', null, m.points.el, m.shown.el, m.span.el, m.angle.el)),
    );

    // ---------------------------------------------------------------- scene objects
    const dummyCol = new THREE.Color();
    function build() {
      if (inst) {
        sc.dispose3(inst);
        inst = null;
      }
      if (edges) {
        sc.dispose3(edges);
        edges = null;
      }
      const n = Math.max(1, cloud.n);
      const geo = new THREE.IcosahedronGeometry(1, 1);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      inst = new THREE.InstancedMesh(geo, mat, n);
      inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      inst.frustumCulled = false;
      sc.world.add(inst);

      edgePos = new Float32Array(n * 6);
      edgeCol = new Float32Array(n * 6);
      const eg = new THREE.BufferGeometry();
      eg.setAttribute('position', new THREE.BufferAttribute(edgePos, 3));
      eg.setAttribute('color', new THREE.BufferAttribute(edgeCol, 3));
      edges = new THREE.LineSegments(
        eg,
        new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      edges.frustumCulled = false;
      sc.world.add(edges);

      if (!frame) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(32 * 6), 3));
        frame = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x6d5bd0, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
        frame.frustumCulled = false;
        sc.world.add(frame);
        const c = new THREE.BufferGeometry();
        c.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 6), 3));
        cursorBox = new THREE.LineSegments(c, new THREE.LineBasicMaterial({ color: new THREE.Color(0.5, 1.7, 1.9), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        cursorBox.frustumCulled = false;
        sc.world.add(cursorBox);
      }
      const d = cloud.extent * 5.2;
      sc.camera.position.set(d * 0.8, d * 0.55, d * 1.1);
      sc.controls.target.set(0, 0, 0);
      sc.controls.update();
    }

    function rebuild(play: boolean) {
      const r = runSearch(algo, { board: setup.board, piece: setup.piece, start: setup.start, goal: setup.goal });
      cloud = buildCloud(r, setup.board.size);
      player.setLength(Math.max(1, cloud.length));
      player.baseRate = Math.max(40, cloud.length / 10);
      build();
      m.points.set(fmt(cloud.n), cloud.truncated ? 'capped' : '');
      m.span.set(fmt(r.found ? r.cost : 0), r.found ? 'path cost' : 'no path');
      note.textContent = ALGOS[algo].insight;
      if (play) player.play();
      else player.seek(player.length);
    }

    const unsub = subscribe(() => {
      pieces.set(setup.piece);
      sizeSl.set(setup.board.size);
      rebuild(false);
    });

    // ---------------------------------------------------------------- per-frame 4D transform
    const v: [number, number, number, number] = [0, 0, 0, 0];
    const out: [number, number, number] = [0, 0, 0];
    const eff: Angles = zeroAngles();
    const tmpM = new THREE.Matrix4();
    const tmpQ = new THREE.Quaternion();
    const tmpP = new THREE.Vector3();
    const tmpS = new THREE.Vector3();

    function pt(i: number, a: Angles) {
      v[0] = cloud.pos[i * 4];
      v[1] = cloud.pos[i * 4 + 1];
      v[2] = cloud.pos[i * 4 + 2];
      v[3] = cloud.pos[i * 4 + 3];
      rotate4(v, a);
      return project4(v, depth, persp, out);
    }

    function updateFrame(a: Angles) {
      if (!frame || !cursorBox) return;
      const e = cloud.extent;
      const arr = frame.geometry.getAttribute('position') as THREE.BufferAttribute;
      const proj = frameGeo.verts.map((vv) => {
        const q: [number, number, number, number] = [vv[0] * e, vv[1] * e, vv[2] * e, vv[3] * e];
        rotate4(q, a);
        const o: [number, number, number] = [0, 0, 0];
        project4(q, depth, persp, o);
        return o;
      });
      frameGeo.edges.forEach(([i, j], k) => {
        arr.setXYZ(k * 2, ...proj[i]);
        arr.setXYZ(k * 2 + 1, ...proj[j]);
      });
      arr.needsUpdate = true;
      frame.visible = showFrame;

      // the "now" hyperplane: a cube of constant time through (x, y, w)
      const tNow = (clamp(player.t, 0, Math.max(1, cloud.length - 1)) / Math.max(1, cloud.length - 1)) * 2 * e - e;
      const cb = cursorBox.geometry.getAttribute('position') as THREE.BufferAttribute;
      const cv: [number, number, number][] = [];
      for (let i = 0; i < 8; i++) {
        const q: [number, number, number, number] = [i & 1 ? e : -e, i & 2 ? e : -e, tNow, i & 4 ? e : -e];
        rotate4(q, a);
        const o: [number, number, number] = [0, 0, 0];
        project4(q, depth, persp, o);
        cv.push(o);
      }
      let k = 0;
      for (let i = 0; i < 8; i++)
        for (let b = 0; b < 3; b++)
          if (!(i & (1 << b))) {
            cb.setXYZ(k++, ...cv[i]);
            cb.setXYZ(k++, ...cv[i | (1 << b)]);
          }
      cb.needsUpdate = true;
      cursorBox.visible = showSlice;
    }

    let angleDeg = 0;
    sc.onFrame = (dt) => {
      player.tick(dt);
      if (!inst || !edges) return;
      if (spin) spinT += dt * spinRate;
      eff.xy = eff.xt = eff.yt = 0;
      eff.xw = user.xw + (spin ? spinT * 0.31 : 0);
      eff.yw = user.yw + (spin ? spinT * 0.23 : 0);
      eff.tw = user.tw + (spin ? spinT * 0.17 : 0);
      angleDeg = Math.round((((eff.xw % TAU) + TAU) % TAU) * (180 / Math.PI));

      const cur = player.t;
      const slabEv = (slab / 100) * cloud.length;
      let shown = 0;
      const imat = inst.instanceMatrix.array as Float32Array;
      const icol = inst.instanceColor!.array as Float32Array;
      const ep = edgePos;
      const ec = edgeCol;
      const unit = Math.max(0.05, cloud.extent / 20);
      tmpQ.identity();

      for (let i = 0; i < cloud.n; i++) {
        const age = cur - cloud.born[i];
        const alive = age >= 0 && (slab >= 100 || age <= slabEv);
        let scale = 0;
        let onPath = false;
        if (alive) {
          const s4 = pt(i, eff);
          const pop = Math.min(1, age / 10);
          const closedNow = cloud.closed[i] !== NEVER && cloud.closed[i] <= cur;
          onPath = cloud.pathAt[i] !== NEVER && cloud.pathAt[i] <= cur;
          scale = unit * s4 * (0.6 + 0.4 * pop) * (onPath ? 1.9 : closedNow ? 1.3 : 0.85);
          tmpP.set(out[0], out[2], out[1]);
          tmpS.set(scale, scale, scale);
          tmpM.compose(tmpP, tmpQ, tmpS);
          tmpM.toArray(imat, i * 16);
          ramp(cloud.cost[i], dummyCol);
          const flash = 1 + Math.max(0, 1 - age / 14) * 1.6;
          const glow = (onPath ? 1.35 : closedNow ? 1.15 : 0.8) * flash;
          if (onPath) dummyCol.copy(GOLD);
          icol[i * 3] = dummyCol.r * glow;
          icol[i * 3 + 1] = dummyCol.g * glow;
          icol[i * 3 + 2] = dummyCol.b * glow;
          shown++;
          // edge to parent
          const pi = cloud.parent[i];
          if (showEdges && pi >= 0) {
            ep[i * 6] = out[0];
            ep[i * 6 + 1] = out[2];
            ep[i * 6 + 2] = out[1];
            pt(pi, eff);
            ep[i * 6 + 3] = out[0];
            ep[i * 6 + 4] = out[2];
            ep[i * 6 + 5] = out[1];
            const k = onPath ? 1.6 : 0.34;
            const c = onPath ? GOLD : dummyCol;
            for (let j = 0; j < 2; j++) {
              ec[i * 6 + j * 3] = c.r * k;
              ec[i * 6 + j * 3 + 1] = c.g * k;
              ec[i * 6 + j * 3 + 2] = c.b * k;
            }
            continue;
          }
        } else {
          tmpM.makeScale(0, 0, 0).toArray(imat, i * 16);
        }
        ep.fill(0, i * 6, i * 6 + 6);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor!.needsUpdate = true;
      (edges.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (edges.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
      edges.visible = showEdges;
      updateFrame(eff);
      m.shown.set(fmt(shown), `of ${fmt(cloud.n)}`);
      m.angle.set(`${angleDeg}°`, 'column ↔ cost');
    };

    rebuild(true);
    return () => {
      unsub();
      tl.dispose();
      sc.onFrame = null;
      sc.dispose();
      root.replaceChildren();
      root.classList.remove('stage');
    };
  },
};
