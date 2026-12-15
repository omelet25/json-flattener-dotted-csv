import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
let name = '';
for (const entry of readdirSync(inDir)) if (entry.endsWith('.in')) { name = entry; break; }
let rows = JSON.parse(readFileSync(inDir + '/' + name, 'utf8'));
const special = /[",\n\r]/;
const quote = (t) => t.indexOf('"') < 0 ? '"' + t + '"' : '"' + t.replace(/"/g, '""') + '"';
// Trie of key paths: children are found by their short key, so each long
// dotted path is built once, not once per row. A dotted key and a nested
// path spelling the same column share an id through the ids table.
const ids = Object.create(null), names = [], rowCells = [];
const root = { path: '', kids: Object.create(null), id: -1 };
function walk(object, node, cells) {
  for (const key in object) {
    const value = object[key];
    let child = node.kids[key];
    if (child === undefined) {
      child = { path: node.path === '' ? key : node.path + '.' + key, kids: null, id: -1 };
      node.kids[key] = child;
    }
    let text;
    if (typeof value === 'object') {
      if (value === null) text = null;
      else if (Array.isArray(value)) {
        const json = JSON.stringify(value);
        text = special.test(json) ? quote(json) : json;
      } else {
        if (child.kids === null) child.kids = Object.create(null);
        walk(value, child, cells);
        continue;
      }
    } else if (typeof value === 'string') text = special.test(value) ? quote(value) : value;
    else text = String(value);
    if (child.id < 0) {
      let id = ids[child.path];
      if (id === undefined) { id = names.length; ids[child.path] = id; names.push(child.path); }
      child.id = id;
    }
    if (text !== null) cells.push(child.id, text);
  }
}
for (const row of rows) { const cells = []; walk(row, root, cells); rowCells.push(cells); }
rows = null;
names.sort();
const cols = names.length, pos = new Array(cols);
for (let i = 0; i < cols; i++) pos[ids[names[i]]] = i;
for (const row of rowCells) for (let i = 0; i < row.length; i += 2) row[i] = pos[row[i]];
let out;
if (cols === 0) out = '\n'.repeat(rowCells.length + 1);
else {
  out = names.map((n) => special.test(n) ? quote(n) : n).join(',') + '\n';
  const commas = ','.repeat(cols), dense = cols <= 128;
  for (const row of rowCells) {
    if (dense || row.length > 96) {
      const fields = new Array(cols).fill('');
      for (let i = 0; i < row.length; i += 2) fields[row[i]] = row[i + 1];
      out += fields.join(',') + '\n';
    } else if (row.length === 0) out += commas.slice(0, cols - 1) + '\n';
    else {
      for (let i = 2; i < row.length; i += 2) {
        const p = row[i], text = row[i + 1];
        let j = i - 2;
        while (j >= 0 && row[j] > p) { row[j + 2] = row[j]; row[j + 3] = row[j + 1]; j -= 2; }
        row[j + 2] = p; row[j + 3] = text;
      }
      let line = '', previous = -1;
      for (let i = 0; i < row.length; i += 2) {
        line += commas.slice(0, row[i] - previous - (previous < 0 ? 1 : 0)) + row[i + 1];
        previous = row[i];
      }
      out += line + commas.slice(0, cols - 1 - previous) + '\n';
    }
  }
}
writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out);
