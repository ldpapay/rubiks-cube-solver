# Rubik's Cube solver — make.fun entry

Kociemba two-phase solver for `rubiks-cube-solver-01-run-20261206`.
`node main.ts` (Node 22, type stripping) reads every `cube.txt` under
`$MAKEFUN_INPUT_DIR` (default `/input`) and writes a `solution.txt` under
`$MAKEFUN_OUTPUT_DIR` (default `/output`) for each of the 10 instances.

## Strategy

Built on the kit's MIT-licensed `cube.mjs` / `twophase.mjs` (see `NOTICE`),
with my own search strategy on top:

1. **Fallback** — the first solution of at most 22 moves, as the house
   baseline answers. A solution of at most 20 moves always exists, so every
   cube is answered.
2. **Improvement** — iterative deepening over total length in four cube
   orientations (the identity and the two other choices of the two-phase
   algorithm's special axis, plus the U -> D flip, rotation 1, via
   `rotate.ts`), each on a fixed node budget of 15,000,000 search nodes.
   Every orientation searches only for strictly shorter solutions than
   the best so far, tightening the bound as the best shortens. Each
   candidate is verified by replaying it on the original cube before it
   is kept. The flip was added after measuring all 24 rotations: it is the
   only extra orientation that strictly improves any practice cube (i009:
   20 -> 19 moves). Raising the per-orientation budget to 100M nodes, and
   trying the other 20 rotations, changes nothing on this set — the
   two-phase ceiling with this engine is lengths
   [19,20,19,20,19,19,20,18,19,18].

**Deterministic:** every search is bounded by a fixed node count, never by
the wall clock, and the cubes are visited in a fixed order, so two executions
write identical bytes. No clock is read, no network, no files outside
`/bot`, `/input`, `/output` and `/tmp`.

## Files

- `main.ts` — entry point, plain ESM, no dependencies, no build step.
  Type-stripping compatible (no enums, namespaces, parameter properties or
  decorators; the one `.ts` import uses its `.ts` extension). Passes
  `tsc --noEmit --strict`.
- `rotate.ts` — whole-cube rotations from a 3D coordinate model of the
  facelet net (my own code).
- `cube.mjs`, `twophase.mjs` — the kit's cube model and two-phase tables /
  search (MIT, see `NOTICE`).
- `LICENSE`, `NOTICE` — MIT licence and attribution.

## Size estimates (checked before coding)

- Move tables: 1,063,350 entries × 4 B (Int32Array) = 4,253,400 B
- Pruning tables: 4,031,685 B (Uint8Array)
- Merge table: 336 × 336 × 4 B = 451,584 B
- **Tables total: 8,736,669 B = 8.33 MiB** (sandbox limit 512 MiB)
- State space: full group 4.325e19 states; phase-1 subgroup 2,217,093,120;
  phase-2 subgroup 19,508,428,800; G1 × G2 = full group.
- Search budget: at most ~60M nodes per cube (~20M nodes/s here).
- Repository: well under the 1 MiB cap.

## Verification (practice set, 2026-12-07)

- **Score 697,332** vs house baseline **585,405** — margin **+111,927**,
  all 10 instances solved and answered (`passed: 1`).
  Lengths: 19, 20, 19, 20, 19, 19, 20, 18, 19, 18 (avg 19.1; baseline avg 21.7).
  (v1 scored 692,470 with three orientations; the U -> D flip adds i009
  20 -> 19 moves, +4,862.)
- **Runtime 29.3 s** for all 10 cubes (limit 60 s).
- **Determinism:** two runs produce byte-identical outputs.
- **Profiling** (`node --cpu-prof`): 90.1% of samples in the phase-1 search
  loop (`twophase.mjs`), driver overhead negligible; tables are typed arrays
  and the search loop is allocation-free.
- **Brute force:** 36 tiny scrambles (1–4 moves) all solved at their
  brute-force optimum, each solution replay-verified.
- **Robustness:** 5 extra scrambles drawn with the kit's own generator
  (16–18 moves) all solved — lengths 20, 20, 20, 17, 19, mean 726.0 points.
- Every solution is replay-verified with the kit's checker before scoring.
