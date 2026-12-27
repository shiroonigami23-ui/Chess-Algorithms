<div align="center">

<img src="docs/screenshots/hub.png" alt="Chess Algorithm Hub" width="100%">

# ♞ Chess Algorithm Hub

### Watch algorithms *think* on a chessboard — replayed frame by frame in 2D and as a rising space-time landscape, and as a genuine four-dimensional point cloud you can rotate

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white) ![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white) ![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white) ![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white)

[![CI](https://img.shields.io/github/actions/workflow/status/shiroonigami23-ui/Chess-Algorithms/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/shiroonigami23-ui/Chess-Algorithms/actions) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE) ![Last commit](https://img.shields.io/github/last-commit/shiroonigami23-ui/Chess-Algorithms?style=flat-square) ![Repo size](https://img.shields.io/github/repo-size/shiroonigami23-ui/Chess-Algorithms?style=flat-square) ![Tests](https://img.shields.io/badge/tests-75_passing-brightgreen?style=flat-square)

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/shiroonigami23-ui/Chess-Algorithms?quickstart=1)

[**🚀 Live Hub**](https://shiroonigami23-ui.github.io/Chess-Algorithms/) · [**Labs**](#-the-labs) · [**4D view**](#-what-4d-means-here) · [**Algorithms**](#-algorithms) · [**Run it**](#-getting-started) · [**Architecture**](#-architecture) · [**Roadmap**](#-roadmap)

</div>

---

## 📸 Preview

<p align="center"><img src="assets/showcase.gif" alt="Hub showcase" width="85%"></p>

<p align="center"><img src="assets/hyperspace.gif" alt="Hyperspace: a search rotating through the fourth dimension" width="60%"><br><sub><b>Hyperspace</b>: a Dijkstra search in Quantum look: superposed frontier, collapse shockwaves, energy along the tree</sub></p>

<table>
<tr>
<td width="50%"><img src="docs/screenshots/pathfinder-3d.png" alt="Pathfinder in 3D space-time"><br><sub><b>Pathfinder · 3D space-time</b> — columns rise with path cost as the search runs</sub></td>
<td width="50%"><img src="docs/screenshots/race.png" alt="Race lab"><br><sub><b>Race</b> — every algorithm on the same board, in lockstep</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/tour.png" alt="Knight's tour"><br><sub><b>Knight's Tour</b> — Warnsdorff + backtracking with gradient trails</sub></td>
<td><img src="docs/screenshots/queens.png" alt="N-Queens"><br><sub><b>N-Queens</b> — backtracking with live attack shading</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/reach-3d.png" alt="Reach terrain"><br><sub><b>Reach</b> — distance wavefront as 3D terrain</sub></td>
<td><img src="docs/screenshots/arena.png" alt="Arena benchmark"><br><sub><b>Arena</b> — benchmark all algorithms over random boards</sub></td>
</tr>
</table>

## 🧭 The labs

| Lab | What you do |
|---|---|
| **Pathfinder** | Draw walls and mud, drag start/goal, pick one of 7 algorithms and scrub through every event. Pseudocode highlights in sync. 2D or 3D. |
| **Race** | Run all algorithms on the same setup, advanced in lockstep by expansions, with a live leaderboard. |
| **Knight's Tour** | Warnsdorff's heuristic with backtracking, degree overlay and numbered trail. |
| **N-Queens** | Backtracking replay, solution gallery and a bitmask solution counter. |
| **Reach** | BFS wavefront distance field for any piece, drawn as numbers or 3D terrain. |
| **Hyperspace** | Every generated square is a 4D point (column, row, event number, path cost). Rotate it in the column/row/time ↔ cost planes, spin it automatically, change eye distance and perspective, slice a time slab, and pick a Quantum, Wire or Solid look. Live counts of superposed (frontier) and collapsed (expanded) squares. |
| **Arena** | Benchmarks on seeded random boards (expansions, path length, cost, optimality) plus reference cards for every algorithm. |

Every setup is stored in the URL hash (`#/pathfinder?p=…&n=…&g=…`), so any board is shareable.

## 🌌 What “4D” means here

Two meanings, one per view.

**Hyperspace lab (true 4D).** Each `open` event of a search is a point `(x, y, t, w)`: board column, board row, event number and cost so far. Rotations use the six coordinate planes of ℝ⁴ (the three that mix in `w` are exposed), and a perspective projection along `w` brings the result to 3D. The wireframe is a tesseract bounding the data; the bright cube is the hyperplane `t = now`. Tree edges connect each point to its parent, and the final path is drawn in gold. The **Quantum** look treats the search as a wavefunction: unexpanded squares are shimmering probability clouds (superposition), expanding one collapses it with a shockwave ring, photons travel along the parent→child edges, board slices float through time with walls marked, and a nebula backdrop plus a lens pass (chromatic fringe, vignette, grain) finish the picture. **Wire** and **Solid** looks are there for clarity. The maths lives in `src/core/hyper.ts` and is unit-tested (rotations preserve length, a full turn is the identity, a quarter turn in `xw` swaps `x` and `w`).

**Space-time columns (3D + time).** 
Two spatial axes (the board) + **height** (cost per step, so the cheapest path is literally the lowest ridge) + **time** (playback). The 3D stage is Three.js with instanced columns, spring-smoothed heights, HDR colours feeding a bloom pass, tube paths, beacons and billboard sprites of the pieces. Scrub the timeline and the landscape grows or un-grows.

## 🧮 Algorithms

BFS · DFS · Iterative Deepening DFS · Dijkstra · A* (admissible per-piece heuristic) · Greedy best-first · Bidirectional BFS. Tile costs: mud = 5, walls block; sliders stop at walls, knights jump. All are verified against a reference Dijkstra on seeded random boards.

## 🚀 Getting started

```bash
git clone https://github.com/shiroonigami23-ui/Chess-Algorithms.git
cd Chess-Algorithms
npm ci
npm run dev        # http://localhost:5173
npm test           # 75 tests
npm run build      # outputs dist/
```

Deployment is automatic: pushing to `main` runs tests, builds with Vite and publishes `dist/` to GitHub Pages (Settings → Pages → Source: **GitHub Actions**).

## 🏗 Architecture

```
src/
  core/    pure, tested logic: board, heap, pathfinding, puzzles, catalog, replay, hyper (4D)
  render/  Board2D canvas renderer, Scene3D (Three.js), palettes
  ui/      dom helper, store (URL-synced), player clock, widgets, stage
  labs/    pathfinder, race, tour, queens, field, hyperspace, learn, hub
```

Algorithms emit a full event trace; `PathReplay` rebuilds any frame from periodic snapshots, which is what makes scrubbing instant. More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 🗺 Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md). Next: weighted-A* slider, more puzzles (Hamiltonian paths, domination), shareable GIF export.

## 📄 License

MIT — see [LICENSE](LICENSE).
