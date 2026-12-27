'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { AsarArchive } = require('./theme/asar.cjs');
const { applyMakoto, assertStockPreload, marker } = require('./theme/patch.cjs');

function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

const [operation, stage, installDirArg, storageDirArg] = process.argv.slice(2);
if (!['install', 'restore'].includes(operation) || !stage || !fs.statSync(stage).isDirectory()) {
  throw Error('Expected install/restore and a staging directory');
}

const programs = path.join(process.env.LOCALAPPDATA || '', 'Programs');
const installDir = path.resolve(installDirArg || path.join(programs, 'antigravity'));
const state = path.resolve(storageDirArg || path.join(programs, 'AntigravityMakotoMotion'));
const live = path.join(installDir, 'resources', 'app.asar');
const installKey = crypto.createHash('sha256').update(installDir.toLowerCase()).digest('hex').slice(0, 12);
const records = path.join(state, 'installs');
const record = installKey + '.json';
const read = (file, entry) => AsarArchive.readFile(file, entry).toString();
const version = file => JSON.parse(read(file, 'package.json')).version;
const ver = version(live);
assert.match(ver, /^\d+\.\d+\.\d+$/);

const sourceSha256 = sha256File(live);
const themed = read(live, 'dist/preload.js').includes(marker);
const installing = operation === 'install';
if (!installing && !themed) {
  throw Error('No Makoto theme detected. The client may already have been updated or restored.');
}

// An official update replaces the archive. Start a new backup from that version,
// even if a record from the previous installation still exists.
let base = live;
let baseSha256 = sourceSha256;
const backupName = hash => path.posix.join('backups', installKey, ver, hash.slice(0, 16), 'app.asar');
if (themed) {
  const manifestFile = path.join(records, record);
  if (!fs.existsSync(manifestFile)) throw Error('Missing installation record. Repair the official installation first.');
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  if (manifest.mode !== 'standalone' || manifest.installKey !== installKey ||
      manifest.installDir?.toLowerCase() !== installDir.toLowerCase() || manifest.version !== ver) {
    throw Error('The installation record belongs to a different directory, installer or version.');
  }
  if (manifest.themedSha256 !== sourceSha256) {
    throw Error('The installed app.asar has changed. Refusing to overwrite later modifications.');
  }
  baseSha256 = manifest.baseSha256;
  if (!/^[a-f0-9]{64}$/.test(baseSha256) || manifest.baseBackupRel !== backupName(baseSha256)) {
    throw Error('Invalid backup record.');
  }
  base = path.join(state, manifest.baseBackupRel);
}

const baseBackupRel = backupName(baseSha256);
const backup = path.join(state, baseBackupRel);
if (themed || fs.existsSync(backup)) {
  if (!fs.existsSync(backup) || sha256File(backup) !== baseSha256) {
    throw Error('Missing or modified backup. Repair the official installation first.');
  }
}
assert.equal(version(base), ver);
assertStockPreload(read(base, 'dist/preload.js'));

const candidate = path.join(stage, 'app.asar');
fs.copyFileSync(base, candidate, fs.constants.COPYFILE_EXCL);
if (installing) applyMakoto(candidate, { livePath: live });
const candidateSha256 = sha256File(candidate);
assert.equal(version(candidate), ver);
assert.equal(read(candidate, 'dist/preload.js').includes(marker), installing);
if (!installing) assert.equal(candidateSha256, baseSha256);
for (const entry of ['dist/menu.js', 'dist/updater.js', 'dist/customScheme.js']) {
  assert.ok(AsarArchive.readFile(candidate, entry).equals(AsarArchive.readFile(base, entry)), entry);
}

const moduleDir = path.join(stage, 'makoto-motion');
const helpers = ['window-events.cjs', 'WindowTransitions.exe', 'WindowTransitions.sha256'];
const otherInstalls = fs.existsSync(records) &&
  fs.readdirSync(records).some(name => name.endsWith('.json') && name !== record);
if (installing) {
  fs.mkdirSync(path.join(moduleDir, 'installs'), { recursive: true });
  for (const name of helpers) {
    const source = path.join(__dirname, 'theme', name);
    if (name === 'window-events.cjs' || fs.existsSync(source)) {
      fs.copyFileSync(source, path.join(moduleDir, name));
    }
  }
  fs.writeFileSync(path.join(moduleDir, 'enabled'), '1\n');
  fs.writeFileSync(path.join(moduleDir, 'installs', record), JSON.stringify({
    installDir, installKey, version: ver, mode: 'standalone',
    baseSha256, baseBackupRel, themedSha256: candidateSha256,
    updatedAt: new Date().toISOString()
  }, null, 2) + '\n');
}

console.log(JSON.stringify({
  version: ver, mode: 'standalone', installKey, sourceSha256, baseSha256, baseBackupRel, candidateSha256,
  runtimeFiles: installing || !otherInstalls ? [...helpers, 'enabled'] : []
}));
