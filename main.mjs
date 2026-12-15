// Fastest nested JSON flattener to dotted CSV.
//
// JSON.parse does the parsing natively. Flattening walks a tree of Maps
// keyed by the short per-level key, so the dotted column name is built
// only once, when a column is first seen, instead of being concatenated
// and hashed for every leaf of every row. A tree node can hold both a
// column index and children, for keys that are an object in some rows
// and a leaf in others. String/array values are CSV-escaped once while
// flattening; numbers and booleans never need quoting. Emission is a
// fill + join per row and a single write at the end.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';

const NEEDS_QUOTE = /[",\r\n]/;

function escapeField(s) {
  return NEEDS_QUOTE.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

// Column registry: names[col] is the dotted name; the tree maps each
// key path to a node { name, col, kids }.
const names = [];
const colByName = new Map(); // dotted name -> col; "a.b" leaf and a.b path share one column
const root = { name: '', col: -1, kids: new Map() };

// Flat (col, value) pairs for every row, with row start offsets.
const pairCol = [];
const pairVal = [];
const rowStart = [];

function walk(obj, node) {
  const kids = node.kids;
  for (const k in obj) {
    const v = obj[k];
    let child = kids.get(k);
    if (child === undefined) {
      child = { name: node.name === '' ? k : node.name + '.' + k, col: -1, kids: null };
      kids.set(k, child);
    }
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      if (child.kids === null) child.kids = new Map();
      walk(v, child);
    } else {
      if (child.col < 0) {
        let col = colByName.get(child.name);
        if (col === undefined) {
          col = names.length;
          names.push(child.name);
          colByName.set(child.name, col);
        }
        child.col = col;
      }
      pairCol.push(child.col);
      pairVal.push(
        v === null ? '' :
        typeof v === 'string' ? escapeField(v) :
        typeof v === 'object' ? escapeField(JSON.stringify(v)) :
        typeof v === 'boolean' ? (v ? 'true' : 'false') :
        String(v)
      );
    }
  }
}

function solve(text) {
  const rows = JSON.parse(text);
  for (let i = 0; i < rows.length; i++) {
    rowStart.push(pairCol.length);
    walk(rows[i], root);
  }
  rowStart.push(pairCol.length);

  const nCols = names.length;
  const order = new Array(nCols);
  for (let i = 0; i < nCols; i++) order[i] = i;
  order.sort((a, b) => (names[a] < names[b] ? -1 : 1));
  const pos = new Int32Array(nCols);
  const header = new Array(nCols);
  for (let i = 0; i < nCols; i++) {
    pos[order[i]] = i;
    header[i] = escapeField(names[order[i]]);
  }

  const lines = new Array(rows.length + 1);
  lines[0] = header.join(',');
  const cells = new Array(nCols);
  for (let r = 0; r < rows.length; r++) {
    cells.fill('');
    const end = rowStart[r + 1];
    for (let p = rowStart[r]; p < end; p++) cells[pos[pairCol[p]]] = pairVal[p];
    lines[r + 1] = cells.join(',');
  }
  return lines.join('\n') + '\n';
}

// Harness mode: /input/<id>.in -> /output/<id>.out (dirs overridable via
// argv). With no input directory, fall back to stdin -> stdout, which is
// how the public sample is run.
const inDir = process.argv[2] || '/input';
const outDir = process.argv[3] || '/output';
let files = null;
try {
  files = readdirSync(inDir);
} catch {
  files = null;
}
const inputName = files && (files.find((f) => f.endsWith('.in')) || files[0]);
if (inputName) {
  const out = solve(readFileSync(inDir + '/' + inputName, 'utf8'));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outDir + '/' + inputName.replace(/\.in$/, '.out'), out);
} else {
  process.stdout.write(solve(readFileSync(0, 'utf8')));
}
