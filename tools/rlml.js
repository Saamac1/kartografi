// RLML:n muutos Kartografiin yhdellä komennolla:
//   npm run rlml [-- RLML-REPO]   (oletus ../rlml)
// 1. kääntää wasmin ja kopioi kirjaston (build-rlml.js)
// 2. päivittää välimuistin tiedostolistan (build-sw.js)
// 3. ajaa yksikkötestit (npm test).
// vendor/rlml/VERSION kertoo RLML-commitin; muutokset ilman committia näkyvät
// merkintänä "-dirty", jottei Kartografiin päädy versiota, jota ei voi toistaa.
const path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const repo = path.resolve(process.argv[2] || path.join(root, '..', 'rlml'));
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit' });
run(process.execPath, [path.join(__dirname, 'build-rlml.js'), repo]);
run(process.execPath, [path.join(__dirname, 'build-sw.js')]);
run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['test']);
console.log('\nvendor/rlml/VERSION:', require('fs').readFileSync(path.join(root, 'vendor', 'rlml', 'VERSION'), 'utf8').trim());
