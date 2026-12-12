'use strict';
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { watchHubWindows } = require('../theme/window-events.cjs');

// Exercise the real preload gate before DOMContentLoaded, without decoding any art.
const renderer = new vm.Script(fs.readFileSync(path.join(__dirname, '../theme/renderer.js'), 'utf8')
  .replace('/* MAKOTO_PORTRAIT */', '""')
  .replace('/* MAKOTO_CSS */', '""'));

function mounts(url, remote = false, frame = false) {
  let count = 0;
  const window = {};
  window.top = frame ? {} : window;
  renderer.runInNewContext({
    window, location: new URL(url), isRemoteWindow: remote,
    require(name) { assert.equal(name, 'electron'); return {}; },
    document: {
      readyState: 'loading',
      addEventListener(name, fn) {
        assert.equal(name, 'DOMContentLoaded');
        assert.equal(typeof fn, 'function');
        count++;
      }
    }
  });
  return count;
}

test('the renderer and window transitions agree on local hub URLs', () => {
  const app = new EventEmitter();
  app.whenReady = () => Promise.resolve();
  let lookups = 0;
  watchHubWindows(app, {
    BaseWindow: { getAllWindows() { lookups++; return []; } },
    webContents: { getAllWebContents: () => [] }
  });

  for (const [url, expected] of [
    ['https://127.0.0.1:60782/', 1],
    ['http://127.0.0.1:54530/', 1],
    ['http://127.0.0.1:54530/c/example', 1],
    ['https://example.org/', 0],
    ['http://127.0.0.1.example.org:54530/', 0],
    ['ftp://127.0.0.1:54530/', 0],
    ['file:///index.html', 0]
  ]) {
    assert.equal(mounts(url), expected, url);
    lookups = 0;
    const contents = Object.assign(new EventEmitter(), { isDestroyed: () => false, getURL: () => url });
    app.emit('web-contents-created', {}, contents);
    assert.equal(lookups, expected, url);
  }
});

test('remote workspaces and nested frames never mount the renderer', () => {
  for (const protocol of ['http:', 'https:']) {
    const url = protocol + '//127.0.0.1:54530/';
    assert.equal(mounts(url, true), 0);
    assert.equal(mounts(url, false, true), 0);
  }
});
