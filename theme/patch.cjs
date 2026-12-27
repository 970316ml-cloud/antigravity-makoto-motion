'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { AsarArchive } = require('./asar.cjs');
const marker = '__ANTIGRAVITY_MAKOTO_MOTION__';

function unique(source, anchor, replacement) {
  if (!source.includes(anchor) || source.indexOf(anchor) !== source.lastIndexOf(anchor)) {
    throw Error('Antigravity theme integration point has changed: ' + anchor);
  }
  return source.replace(anchor, () => replacement);
}

const windowHookBlock = `
;try {
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const fs = require('node:fs'), path = require('node:path');
    const dir = path.join(process.env.LOCALAPPDATA, 'Programs', 'AntigravityMakotoMotion');
    if (fs.existsSync(path.join(dir, 'enabled'))) {
      require(path.join(dir, 'window-events.cjs')).watchHubWindows(electron_1.app, require('electron'));
    }
  }
} catch (error) { console.warn('[Makoto] Window hook:', error.message); }
`;

function assertStockPreload(preload) {
  // Only append after the client's own final local-window setup.
  if (preload.includes(marker) || !preload.includes('require("electron")') ||
      !/if\s*\(\s*!isRemoteWindow\s*\)\s*\{(?:\s*\w+\(\);)+\s*\}\s*$/.test(preload)) {
    throw Error('Expected the original Antigravity preload. Repair the official installation before applying the theme.');
  }
}

function applyMakoto(archive, { livePath } = {}) {
  const defaultLive = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'antigravity', 'resources', 'app.asar');
  const guardLive = livePath || defaultLive;
  if (fs.existsSync(guardLive) && fs.realpathSync(archive).toLowerCase() === fs.realpathSync(guardLive).toLowerCase()) {
    throw Error('Expected a staged archive');
  }
  const main = AsarArchive.readFile(archive, 'dist/main.js').toString();
  const preload = AsarArchive.readFile(archive, 'dist/preload.js').toString();
  if (preload.includes(marker) && main.includes(windowHookBlock)) return;
  assertStockPreload(preload);
  if (main.includes(windowHookBlock)) throw Error('Expected an unmodified main process');
  const anchors = main.match(/^electron_1\.app\.on\(\s*['"]second-instance['"]\s*,/gm);
  if (anchors?.length !== 1) throw Error('Antigravity window integration point has changed');
  const updatedMain = unique(main, anchors[0], windowHookBlock + anchors[0]);
  const css = ['makoto.css', 'motion.css', 'pages.css'].map(name => fs.readFileSync(path.join(__dirname, name), 'utf8')).join('\n')
    .replace(/url\(makoto:([a-z-]+)\)/g, (_, name) => {
      const image = fs.readFileSync(path.join(__dirname, 'art', name + '.webp'));
      return 'url("data:image/webp;base64,' + image.toString('base64') + '")';
    });
  const clip = fs.readFileSync(path.join(__dirname, 'art', 'portrait-idle.webm')).toString('base64');
  const withClip = unique(fs.readFileSync(path.join(__dirname, 'renderer.js'), 'utf8'),
    "'makoto:portrait-idle'", JSON.stringify('data:video/webm;base64,' + clip));
  const renderer = unique(withClip, "'makoto:stylesheet'", JSON.stringify(css));
  const edits = { 'dist/main.js': updatedMain, 'dist/preload.js': preload + '\n;' + JSON.stringify(marker) + ';\n' + renderer };
  for (const [filename, source] of Object.entries(edits)) new vm.Script(source, { filename });
  const tmp = archive + '.makoto.tmp';
  try { AsarArchive.patchArchive(archive, tmp, edits); fs.renameSync(tmp, archive); }
  finally { fs.rmSync(tmp, { force: true }); }
}
module.exports = { applyMakoto, assertStockPreload, marker };
