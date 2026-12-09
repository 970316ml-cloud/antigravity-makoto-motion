'use strict';
const vm = require('node:vm');

const OLD_TRAY_ANCHOR = "/countItem\\.label\\s*=\\s*\\([\\s\\S]*?' running';/g";
const NEW_TRAY_ANCHOR = "/(?:countItem\\.label\\s*=\\s*|return\\s+)\\(?\\s*\\(count\\s*>\\s*0\\s*\\?[^;]*?' running'\\)?;/g";
const NEW_ENGINE_MARKER = "const countRegex = /(countItem\\.label\\s*=\\s*|return\\s+)\\(?\\s*\\(count\\s*>\\s*0\\s*\\?[^;]*?' running'\\)?;/g;";

function patchCompatibilityCjs(source) {
  if (source.includes(NEW_TRAY_ANCHOR)) {
    new vm.Script(source, { filename: 'compatibility.cjs' });
    return { content: source, changed: false };
  }
  const first = source.indexOf(OLD_TRAY_ANCHOR);
  if (first !== -1 && first === source.lastIndexOf(OLD_TRAY_ANCHOR)) {
    const updated = source.replace(OLD_TRAY_ANCHOR, () => NEW_TRAY_ANCHOR);
    new vm.Script(updated, { filename: 'compatibility.cjs' });
    return { content: updated, changed: true };
  }
  return { content: source, changed: false };
}

function patchLocalizationEngine(source) {
  if (source.includes(NEW_ENGINE_MARKER)) {
    new vm.Script(source, { filename: 'localization_engine.js' });
    return { content: source, changed: false };
  }
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const oldBlock = [
    "        const countRegex = /countItem\\.label\\s*=\\s*\\([\\s\\S]*?' running';/g;",
    '        const replacementCount = "countItem.label = count > 0 ? `${count} 个智能体运行中` : \'无运行中的智能体\';";',
    '        trayPatched = trayPatched.replace(countRegex, replacementCount);'
  ].join(eol);
  const newBlock = [
    `        ${NEW_ENGINE_MARKER}`,
    '        trayPatched = trayPatched.replace(countRegex, (_, prefix) => {',
    "            const head = prefix.trim().startsWith('return') ? 'return ' : 'countItem.label = ';",
    '            return head + "count > 0 ? `${count} 个智能体运行中` : \'无运行中的智能体\';";',
    '        });'
  ].join(eol);
  const first = source.indexOf(oldBlock);
  if (first !== -1 && first === source.lastIndexOf(oldBlock)) {
    const updated = source.replace(oldBlock, () => newBlock);
    new vm.Script(updated, { filename: 'localization_engine.js' });
    return { content: updated, changed: true };
  }
  return { content: source, changed: false };
}

function isChineseAutoCompatible(compatSource, archive, AsarArchive) {
  try {
    const wrapped = `(function(exports, require, module) {\n${compatSource}\n})`;
    const fn = new vm.Script(wrapped, { filename: 'compatibility.cjs' }).runInThisContext();
    const mod = { exports: {} };
    const customRequire = id => {
      if (id === 'node:vm' || id === 'vm') return vm;
      if (id === './engine/localization_engine.js') return { AsarArchive };
      throw new Error(`Unexpected module in compatibility.cjs: ${id}`);
    };
    fn(mod.exports, customRequire, mod);
    const result = mod.exports.checkAnchors(archive);
    return Boolean(result && result.compatible);
  } catch {
    return false;
  }
}

module.exports = { patchCompatibilityCjs, patchLocalizationEngine, isChineseAutoCompatible };
