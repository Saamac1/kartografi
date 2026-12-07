// Kopioi RLML:n wasm-moduulin ja vakiokirjaston Kartografiin (RLML-kartografi.md, vaihe 4):
//   node tools/build-rlml.js [RLML-REPO]   (oletus ../rlml)
// Kääntää rlml-webin wasmiksi, ajaa wasm-bindgenin (selaimen ES-moduuli) hakemistoon
// vendor/rlml/pkg/ ja kirjoittaa kirjaston tiedostot (lib/) tiedostoon vendor/rlml/lib.json.
// Tarvitsee rustupin kohteen wasm32-unknown-unknown ja wasm-bindgen-clin (RLML:n Cargo.toml).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const repo = path.resolve(process.argv[2] || path.join(root, '..', 'rlml'));
const out = path.join(root, 'vendor', 'rlml');
const run = (cmd, args) => execFileSync(cmd, args, { cwd: repo, stdio: 'inherit' });
run('cargo', ['build', '-q', '-p', 'rlml-web', '--release', '--target', 'wasm32-unknown-unknown']);
fs.rmSync(path.join(out, 'pkg'), { recursive: true, force: true });
run('wasm-bindgen', ['--target', 'web', '--no-typescript', '--out-dir', path.join(out, 'pkg'), 'target/wasm32-unknown-unknown/release/rlml_web.wasm']);
// ES-moduuli myös Nodelle (testit lataavat sen import()-kutsulla)
fs.writeFileSync(path.join(out, 'pkg', 'package.json'), '{ "type": "module" }\n');
// kirjaston tiedostot polkuineen kuten pelin paketissa (bundle.sh): { "lib/std.rlml": "…" }
const lib = {};
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(rlml|md|rogue)$/.test(e.name)) lib[path.relative(repo, p).split(path.sep).join('/')] = fs.readFileSync(p, 'utf8');
  }
})(path.join(repo, 'lib'));
fs.writeFileSync(path.join(out, 'lib.json'), JSON.stringify(lib));
const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: repo }).toString().trim() ? '-dirty' : '';
const rev = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: repo }).toString().trim() + dirty;
fs.writeFileSync(path.join(out, 'VERSION'), `rlml ${rev}\n`);
console.log('vendor/rlml:', rev, Object.keys(lib).length, 'kirjaston tiedostoa');
