// Adapted from YALPS (MIT License, see notices/THIRD-PARTY.txt).
// Inlined Float64Array continuous simplex solver eliminating per-cell function call
// overhead in interpreter-mode JS runtimes (e.g. GraalJS) while preserving exact
// YALPS tableau semantics, pivot order, cycle detection, and numerical precision.

export interface Constraint {
  equal?: number;
  min?: number;
  max?: number;
}

export interface LinearModel {
  direction: 'maximize' | 'minimize';
  objective: string;
  constraints: Map<string, Constraint>;
  variables: Map<string, Map<string, number>>;
}

export interface SolveOptions {
  precision?: number;
  checkCycles?: boolean;
  maxPivots?: number;
  includeZeroVariables?: boolean;
}

export interface SolveResult {
  status: 'optimal' | 'infeasible' | 'unbounded' | 'cycled';
  result: number;
  variables: [string, number][];
}

interface Tableau {
  matrix: Float64Array;
  width: number;
  height: number;
  positionOfVariable: Int32Array;
  variableAtPosition: Int32Array;
  nzCols: Int32Array;
}

const DEFAULT_PRECISION = 1e-8;
const DEFAULT_MAX_PIVOTS = 8192;

function pivot(tableau: Tableau, row: number, col: number): void {
  const mat = tableau.matrix;
  const w = tableau.width;
  const h = tableau.height;
  const rOff = row * w;
  const quotient = mat[rOff + col];
  const invQ = 1 / quotient;

  const leaving = tableau.variableAtPosition[w + row];
  const entering = tableau.variableAtPosition[col];
  tableau.variableAtPosition[w + row] = entering;
  tableau.variableAtPosition[col] = leaving;
  tableau.positionOfVariable[leaving] = col;
  tableau.positionOfVariable[entering] = w + row;

  const nz = tableau.nzCols;
  let nzCount = 0;
  for (let c = 0; c < w; c++) {
    const val = mat[rOff + c];
    if (val > 1e-16 || val < -1e-16) {
      mat[rOff + c] = val / quotient;
      nz[nzCount++] = c;
    } else {
      mat[rOff + c] = 0;
    }
  }
  mat[rOff + col] = invQ;

  for (let r = 0, off = 0; r < h; r++, off += w) {
    if (r === row) continue;
    const coef = mat[off + col];
    if (coef > 1e-16 || coef < -1e-16) {
      for (let i = 0; i < nzCount; i++) {
        const c = nz[i];
        mat[off + c] -= coef * mat[rOff + c];
      }
      mat[off + col] = -coef * invQ;
    }
  }
}

function hasCycle(history: number[], tableau: Tableau, row: number, col: number): boolean {
  history.push(tableau.variableAtPosition[tableau.width + row], tableau.variableAtPosition[col]);
  const pairs = history.length >> 1;
  const maxLen = pairs >> 1;
  for (let length = 6; length <= maxLen; length++) {
    let cycle = true;
    const stride = length << 1;
    for (let i = 0; i < length; i++) {
      const idx = (pairs - 1 - i) << 1;
      if (history[idx] !== history[idx - stride] || history[idx + 1] !== history[idx - stride + 1]) {
        cycle = false;
        break;
      }
    }
    if (cycle) return true;
  }
  return false;
}

function roundToPrecision(num: number, precision: number): number {
  const rounding = Math.round(1 / precision);
  return Math.round((num + Number.EPSILON) * rounding) / rounding;
}

function phase2(
  tableau: Tableau,
  precision: number,
  maxPivots: number,
  checkCycles: boolean,
): ['optimal' | 'unbounded' | 'cycled', number] {
  const mat = tableau.matrix;
  const w = tableau.width;
  const h = tableau.height;
  const history: number[] = [];

  for (let iter = 0; iter < maxPivots; iter++) {
    let col = 0;
    let bestRc = precision;
    for (let c = 1; c < w; c++) {
      const rc = mat[c];
      if (rc > bestRc) {
        bestRc = rc;
        col = c;
      }
    }
    if (col === 0) return ['optimal', mat[0]];

    let row = 0;
    let minRatio = Infinity;
    for (let r = 1, off = w; r < h; r++, off += w) {
      const val = mat[off + col];
      if (val <= precision) continue;
      const ratio = mat[off] / val;
      if (ratio < minRatio) {
        row = r;
        minRatio = ratio;
        if (ratio <= precision) break;
      }
    }
    if (row === 0) return ['unbounded', col];
    if (checkCycles && hasCycle(history, tableau, row, col)) return ['cycled', NaN];
    pivot(tableau, row, col);
  }
  return ['cycled', NaN];
}

function phase1(
  tableau: Tableau,
  precision: number,
  maxPivots: number,
  checkCycles: boolean,
): ['optimal' | 'infeasible' | 'unbounded' | 'cycled', number] {
  const mat = tableau.matrix;
  const w = tableau.width;
  const h = tableau.height;
  const history: number[] = [];

  for (let iter = 0; iter < maxPivots; iter++) {
    let row = 0;
    let minRhs = -precision;
    for (let r = 1, off = w; r < h; r++, off += w) {
      const val = mat[off];
      if (val < minRhs) {
        minRhs = val;
        row = r;
      }
    }
    if (row === 0) return phase2(tableau, precision, maxPivots, checkCycles);

    const rOff = row * w;
    let col = 0;
    let maxRatio = -Infinity;
    for (let c = 1; c < w; c++) {
      const coef = mat[rOff + c];
      if (coef < -precision) {
        const ratio = -mat[c] / coef;
        if (ratio > maxRatio) {
          maxRatio = ratio;
          col = c;
        }
      }
    }
    if (col === 0) return ['infeasible', NaN];
    if (checkCycles && hasCycle(history, tableau, row, col)) return ['cycled', NaN];
    pivot(tableau, row, col);
  }
  return ['cycled', NaN];
}

type Kernel = (entries: string) => string;
let kernel: Kernel | undefined;

export function installKernel(fn?: Kernel) {
  kernel = typeof fn === 'function' ? fn : undefined;
}

export function solve(model: LinearModel, options?: SolveOptions): SolveResult {
  const sign = model.direction === 'maximize' ? 1 : -1;
  const precision = options?.precision ?? DEFAULT_PRECISION;
  const maxPivots = options?.maxPivots ?? DEFAULT_MAX_PIVOTS;
  const checkCycles = options?.checkCycles ?? false;
  const includeZero = options?.includeZeroVariables ?? false;

  const varNames: string[] = [];
  const varCols: Map<string, number>[] = [];
  for (const [name, col] of model.variables) {
    varNames.push(name);
    varCols.push(col);
  }

  const boundsMap = new Map<string, { row: number; lower: number; upper: number }>();
  let numConstraints = 1;
  for (const [key, c] of model.constraints) {
    let b = boundsMap.get(key);
    if (!b) {
      b = { row: 0, lower: -Infinity, upper: Infinity };
      boundsMap.set(key, b);
    }
    const lo = c.equal ?? c.min ?? -Infinity;
    const hi = c.equal ?? c.max ?? Infinity;
    if (lo > b.lower) b.lower = lo;
    if (hi < b.upper) b.upper = hi;
  }
  for (const b of boundsMap.values()) {
    b.row = numConstraints;
    numConstraints += (Number.isFinite(b.lower) ? 1 : 0) + (Number.isFinite(b.upper) ? 1 : 0);
  }

  const width = varNames.length + 1;
  const height = numConstraints;
  // Only cross the JVM boundary for large tableaux. Tiny routing problems stay local.
  const useKernel = kernel && !checkCycles && width > 1 && height > 1 && width * height >= 4096 &&
    width * height <= 16_000_000 && maxPivots <= DEFAULT_MAX_PIVOTS;
  const sparse: number[] = [width, height, precision, maxPivots];
  const mat = new Float64Array(useKernel ? 0 : width * height);
  const put = (index: number, value: number) => {
    if (useKernel) sparse.push(index, value);
    else mat[index] = value;
  };
  const obj = model.objective;
  for (let c = 1; c < width; c++) {
    for (const [cKey, coef] of varCols[c - 1]) {
      if (cKey === obj) put(c, sign * coef);
      const b = boundsMap.get(cKey);
      if (b !== undefined) {
        if (Number.isFinite(b.upper)) {
          put(b.row * width + c, coef);
          if (Number.isFinite(b.lower)) put((b.row + 1) * width + c, -coef);
        } else if (Number.isFinite(b.lower)) {
          put(b.row * width + c, -coef);
        }
      }
    }
  }
  for (const b of boundsMap.values()) {
    if (Number.isFinite(b.upper)) {
      put(b.row * width, b.upper);
      if (Number.isFinite(b.lower)) put((b.row + 1) * width, -b.lower);
    } else if (Number.isFinite(b.lower)) {
      put(b.row * width, -b.lower);
    }
  }

  if (useKernel) {
    try {
      const raw = kernel!(JSON.stringify(sparse));
      if (raw === 'cycled' || raw === 'infeasible') return { status: raw, result: NaN, variables: [] };
      if (raw.startsWith('unbounded:')) {
        const vi = Number(raw.slice(10)) - 1;
        return { status: 'unbounded', result: sign * Infinity,
          variables: vi >= 0 ? [[varNames[vi], Infinity]] : [] };
      }
      const data: number[] = JSON.parse(raw);
      const values = new Float64Array(width);
      for (let i = 1; i < data.length; i += 2) values[data[i]] = data[i + 1];
      return optimal(data[0], c => values[c]);
    } catch (error) {
      kernel = undefined;
      console.warn('[GTL Planner] simplex fallback', String(error));
      return solve(model, options);
    }
  }

  function optimal(raw: number, value: (c: number) => number): SolveResult {
    const variables: [string, number][] = [];
    for (let i = 0; i < varNames.length; i++) {
      const val = value(i + 1);
      if (val > precision) variables.push([varNames[i], roundToPrecision(val, precision)]);
      else if (includeZero) variables.push([varNames[i], 0]);
    }
    return { status: 'optimal', result: -sign * roundToPrecision(raw, precision), variables };
  }

  const numVars = width + height;
  const posOfVar = new Int32Array(numVars);
  const varAtPos = new Int32Array(numVars);
  for (let i = 0; i < numVars; i++) {
    posOfVar[i] = i;
    varAtPos[i] = i;
  }

  const tableau: Tableau = {
    matrix: mat,
    width,
    height,
    positionOfVariable: posOfVar,
    variableAtPosition: varAtPos,
    nzCols: new Int32Array(width),
  };

  const [status, result] = phase1(tableau, precision, maxPivots, checkCycles);
  if (status === 'optimal') {
    return optimal(result, c => {
      const r = posOfVar[c] - width;
      return r >= 0 ? mat[r * width] : 0;
    });
  }
  if (status === 'unbounded') {
    const vi = varAtPos[result] - 1;
    return {
      status: 'unbounded',
      result: sign * Infinity,
      variables: vi >= 0 && vi < varNames.length ? [[varNames[vi], Infinity]] : [],
    };
  }
  return { status, result: NaN, variables: [] };
}
