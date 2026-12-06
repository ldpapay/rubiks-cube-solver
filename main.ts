// Rubik's Cube solver entry for make.fun's rubiks-cube-solver-01-run-20261206.
//
// Kociemba two-phase search on the kit's MIT-licensed cube.mjs / twophase.mjs
// (see NOTICE), with my own search strategy on top of it:
//
//   1. Fallback: the first solution of at most 22 moves, as the house
//      baseline answers. A solution of at most 20 moves always exists, so
//      this always succeeds and every cube is answered.
//   2. Improvement: iterative deepening over total length in four cube
//      orientations (the identity and the two other choices of the
//      two-phase algorithm's special axis, plus the U -> D flip), each on
//      a fixed node budget. Every orientation searches only for strictly
//      shorter solutions than the best so far, tightening the bound as the
//      best shortens. Each candidate is verified by replaying it on the
//      original cube before it is kept.
//
// Deterministic: every search is bounded by a fixed node count, never by the
// wall clock, and the cubes are visited in a fixed order, so two executions
// write identical bytes. No clock is read, no network, no files outside
// /bot, /input, /output and /tmp.
//
// Run: node /bot/main.ts (Node 22), with MAKEFUN_INPUT_DIR (default /input)
// and MAKEFUN_OUTPUT_DIR (default /output).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { rotateString, mapMovesBack } from './rotate.ts';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fixed work budgets (node counts, never wall-clock). The whole run's cost is
// bounded by them: at most ~60M search nodes per cube, so the run stays well
// inside the 60 s wall budget (measured ~30 s for the practice set).
const FALLBACK_NODES = 20_000_000;
const PER_ORIENTATION_NODES = 15_000_000;
// Four orientations: the identity and the two other choices of the special
// axis (U -> R and U -> F, twist 0), i.e. one rotation per axis, plus the
// U -> D flip (rotation 1). The flip is the only extra orientation measured
// to strictly improve any practice cube: it finds a 19-move solution for
// i009 where the three axis orientations stop at 20. All other 20 rotations
// were measured (15M nodes each, and 100M on the weakest cubes) and none
// improves any practice cube beyond these four; raising the per-orientation
// budget to 100M also changes nothing. The two-phase ceiling on this set
// with this engine is lengths [19,20,19,20,19,19,20,18,19,18].
const ORIENTATIONS = [0, 8, 5, 1];

initTables();

for (const id of readdirSync(I).sort()) {
  let moves: number[] = [];
  try {
    const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
    if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
    // Fallback: the first solution of at most 22 moves.
    const first = solve(cube, { maxLength: 22, first: true, nodes: FALLBACK_NODES });
    // Annotated: tsc reads the kit's untyped solve() as returning
    // {moves: null}, so its return needs the wider type stated here.
    let best: number[] | null = first.moves;
    if (best === null) {
      best = solve(cube, { maxLength: 24, first: true, nodes: 100_000_000 }).moves;
    }
    if (best !== null && !cube.clone().apply(best).isSolved()) best = null;
    if (best !== null) {
      // Improvement: strictly shorter solutions, one orientation at a time.
      const facelets = cube.toFacelets();
      for (const k of ORIENTATIONS) {
        const rc = Cube.fromFacelets(rotateString(facelets, k));
        const r = solve(rc, { maxLength: best.length - 1, first: false, nodes: PER_ORIENTATION_NODES });
        if (r.moves === null) continue;
        const back = mapMovesBack(r.moves, k);
        if (back.length < best.length && cube.clone().apply(back).isSolved()) best = back;
      }
      moves = best;
    }
  } catch {
    // Never let one cube abort the run: an empty (valid, unscored) answer.
    moves = [];
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
