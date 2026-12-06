// Whole-cube rotations, written for this entry from a 3D coordinate model of
// the facelet net (see the kit's generator/subject/cube.mjs for the net).
// Each facelet index (face*9 + row*3 + col, faces U,R,F,D,L,B) has a 3D
// position: 2*(cubie centre) + face normal, in half-units, with x right,
// y up, z out of F, so the two stickers of one cubie get distinct positions.
// A rotation is a 3x3 signed permutation matrix with det +1.
// rotateString(s, k) returns the facelet string of the cube rotated by
// rotation k; mapMoveBack(m, k) maps a move of the rotated frame back to a
// move of the original frame (same power, face through the inverse mapping).
// Verified: for every rotation, solve-then-map-back replays to solved.

type Vec = [number, number, number];

const FACES = 'URFDLB';
// [normal, rowdir, coldir] per face, as derived from the kit's net drawing.
const FACE_VEC: [Vec, Vec, Vec][] = [
  [[0, 1, 0], [0, 0, 1], [1, 0, 0]],   // U: row B->F, col L->R
  [[1, 0, 0], [0, -1, 0], [0, 0, -1]], // R: row U->D, col F->B
  [[0, 0, 1], [0, -1, 0], [1, 0, 0]],  // F: row U->D, col L->R
  [[0, -1, 0], [0, 0, -1], [1, 0, 0]], // D: row F->B, col L->R
  [[-1, 0, 0], [0, -1, 0], [0, 0, 1]], // L: row U->D, col B->F
  [[0, 0, -1], [0, -1, 0], [-1, 0, 0]],// B: row U->D, col R->L
];

const vadd = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vscale = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s];
const vkey = (a: Vec): string => a.join(',');

// Position of every facelet index: 2*(cubie centre) + face normal, in
// half-units, so the two stickers of one cubie get distinct positions.
const POS: Vec[] = [];
const POS_INDEX = new Map<string, number>();
for (let f = 0; f < 6; f++) {
  const [n, rd, cd] = FACE_VEC[f];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const centre = vadd(vadd(n, vscale(rd, r - 1)), vscale(cd, c - 1));
      const p = vadd(vscale(centre, 2), n);
      const idx = f * 9 + r * 3 + c;
      POS[idx] = p;
      POS_INDEX.set(vkey(p), idx);
    }
  }
}
const NORMAL_INDEX = new Map<string, number>();
for (let f = 0; f < 6; f++) NORMAL_INDEX.set(vkey(FACE_VEC[f][0]), f);

const matVec = (M: number[][], v: Vec): Vec => [
  M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
  M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
  M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
];
const det3 = (M: number[][]): number =>
  M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) -
  M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) +
  M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);

// All 24 rotation matrices: signed permutation matrices with det +1.
function* perm3(arr: number[]): Generator<number[]> {
  if (arr.length <= 1) { yield arr; return; }
  for (let i = 0; i < arr.length; i++) {
    const rest = arr.slice(0, i).concat(arr.slice(i + 1));
    for (const p of perm3(rest)) yield [arr[i], ...p];
  }
}
const MATRICES: number[][][] = [];
for (const p of perm3([0, 1, 2])) {
  for (const s0 of [1, -1]) for (const s1 of [1, -1]) for (const s2 of [1, -1]) {
    const M: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    M[0][p[0]] = s0; M[1][p[1]] = s1; M[2][p[2]] = s2;
    if (det3(M) === 1) MATRICES.push(M);
  }
}

export interface Rotation {
  /** PERM[oldIdx] = newIdx: where the facelet at oldIdx moves to. */
  perm: number[];
  /** faceMap[oldFace] = newFace. */
  faceMap: number[];
  /** invFace[rotatedFace] = originalFace. */
  invFace: number[];
}

// For rotation k: PERM[k][oldIdx] = newIdx, FACE_MAP[k][oldFace] = newFace.
export const ROTATIONS: Rotation[] = MATRICES.map((M) => {
  const perm = new Array<number>(54);
  for (let i = 0; i < 54; i++) perm[i] = POS_INDEX.get(vkey(matVec(M, POS[i]))) as number;
  const faceMap = new Array<number>(6);
  for (let f = 0; f < 6; f++) faceMap[f] = NORMAL_INDEX.get(vkey(matVec(M, FACE_VEC[f][0]))) as number;
  // inverse face map: rotated-frame face -> original-frame face
  const invFace = new Array<number>(6);
  for (let f = 0; f < 6; f++) invFace[faceMap[f]] = f;
  return { perm, faceMap, invFace };
});

export function rotateString(s: string, k: number): string {
  // The facelet at old position i moves to perm[i] and its colour is
  // renamed by the face map (the frame itself rotated).
  const { perm, faceMap } = ROTATIONS[k];
  const out = new Array<string>(54);
  for (let i = 0; i < 54; i++) out[perm[i]] = FACES[faceMap[FACES.indexOf(s[i])]];
  return out.join('');
}

/** Map a move number of the rotated frame back to the original frame. */
export function mapMoveBack(m: number, k: number): number {
  const face = (m / 3) | 0;
  return ROTATIONS[k].invFace[face] * 3 + (m % 3);
}

/** Map a whole move list back. */
export function mapMovesBack(moves: number[], k: number): number[] {
  return moves.map((m) => mapMoveBack(m, k));
}
