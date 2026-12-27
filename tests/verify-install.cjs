'use strict';
// Run on Windows with a stock client and a new output directory. Never start the client.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { AsarArchive } = require('../theme/asar.cjs');
const { marker } = require('../theme/patch.cjs');

const [source, output] = process.argv.slice(2);
if (process.platform !== 'win32' || !source || !output) {
  throw Error('Usage on Windows: node tests/verify-install.cjs <stock-client-directory> <new-test-directory>');
}
const root = path.resolve(output);
const client = path.join(root, 'client');
const original = path.resolve(source, 'resources', 'app.asar');
const archive = path.join(client, 'resources', 'app.asar');
const local = path.join(root, 'Local');
const state = path.join(local, 'Programs', 'AntigravityMakotoMotion');
const installer = path.resolve(__dirname, '../Install-Theme.ps1');
const read = (file, name) => AsarArchive.readFile(file, 'dist/' + name + '.js');
assert.ok(!read(original, 'preload').includes(marker), 'Supply an unthemed client');
fs.mkdirSync(root);
fs.mkdirSync(path.dirname(archive), { recursive: true });
fs.copyFileSync(path.resolve(source, 'Antigravity.exe'), path.join(client, 'Antigravity.exe'));
fs.copyFileSync(original, archive);

function install(...args) {
  return execFileSync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-File', installer, '-InstallDir', client, ...args
  ], { env: { ...process.env, LOCALAPPDATA: local }, windowsHide: true, encoding: 'utf8', stdio: 'pipe' });
}

function compareEntries(before, after) {
  const entries = file => {
    const { header, baseOffset } = AsarArchive.readHeader(file);
    const bytes = fs.readFileSync(file);
    const files = new Map();
    function visit(dir, prefix) {
      for (const [name, entry] of Object.entries(dir)) {
        const key = prefix + name;
        if (entry.files) visit(entry.files, key + '/');
        else if (entry.offset !== undefined) {
          const start = baseOffset + Number(entry.offset);
          files.set(key, bytes.subarray(start, start + entry.size));
        }
      }
    }
    visit(header.files, '');
    return files;
  };
  const a = entries(before), b = entries(after);
  assert.deepEqual([...a.keys()], [...b.keys()]);
  const changes = [...a.keys()].filter(name => !a.get(name).equals(b.get(name)));
  assert.deepEqual(changes.sort(), ['dist/main.js', 'dist/preload.js']);
  console.log('Compared ' + a.size + ' packed entries. Only main and preload changed.');
}

console.log(install().trim());
const patched = path.join(root, 'installed.asar');
fs.copyFileSync(archive, patched);
compareEntries(original, patched);
for (const name of ['main', 'preload', 'menu', 'updater', 'customScheme']) {
  new vm.Script(read(patched, name).toString(), { filename: name + '.js' });
}
const originalMain = read(original, 'main').toString();
const patchedMain = read(patched, 'main').toString();
const anchor = originalMain.search(/^electron_1\.app\.on\(\s*['"]second-instance['"]/m);
assert.ok(anchor >= 0);
assert.ok(patchedMain.startsWith(originalMain.slice(0, anchor)));
assert.ok(patchedMain.endsWith(originalMain.slice(anchor)), 'Native second-instance handling changed');
assert.equal(patchedMain.split('watchHubWindows(').length, 2);
assert.equal(read(patched, 'preload').toString().split(marker).length, 2);
const originalPreload = read(original, 'preload');
assert.ok(read(patched, 'preload').subarray(0, originalPreload.length).equals(originalPreload));
assert.ok(fs.existsSync(path.join(state, 'enabled')));
console.log(install().trim());
assert.ok(fs.readFileSync(archive).equals(fs.readFileSync(patched)), 'Reinstall stacked patches');
console.log(install('-Restore').trim());
assert.ok(fs.readFileSync(archive).equals(fs.readFileSync(original)), 'Restore changed the stock archive');
assert.ok(!fs.existsSync(path.join(state, 'enabled')));
assert.deepEqual(fs.readdirSync(path.join(state, 'installs')), []);
assert.ok(!fs.existsSync(path.join(state, 'transaction.json')));
assert.throws(() => install('-Restore'), /No Makoto theme detected/);
assert.ok(fs.readFileSync(archive).equals(fs.readFileSync(original)));
console.log('Reinstall and restore verified. Isolated files retained in ' + root);
