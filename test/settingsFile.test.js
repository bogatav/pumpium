const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const settingsFile = require('../src/core/settingsFile');
const defaults = require('../src/core/defaults');

let counter = 0;
function tmpFile() {
  counter += 1;
  return path.join(os.tmpdir(), `pumpium-test-${process.pid}-${counter}.json`);
}

test('save then load round-trips', () => {
  const f = tmpFile();
  const data = { lang: 'ru', theme: 'macosDark', tabs: [{ type: 'local', port: '4723' }] };
  settingsFile.saveSettings(f, data);
  try {
    const loaded = settingsFile.loadSettings(f);
    assert.equal(loaded.lang, 'ru');
    assert.equal(loaded.theme, 'macosDark');
    assert.equal(loaded.tabs.length, 1);
  } finally {
    fs.unlinkSync(f);
  }
});

test('missing file returns defaults', () => {
  const loaded = settingsFile.loadSettings(tmpFile());
  assert.deepEqual(loaded, defaults.getDefaultSettings());
});

test('corrupt JSON returns defaults', () => {
  const f = tmpFile();
  fs.writeFileSync(f, '{ not valid json', 'utf8');
  try {
    assert.deepEqual(settingsFile.loadSettings(f), defaults.getDefaultSettings());
  } finally {
    fs.unlinkSync(f);
  }
});

test('partial settings get missing fields filled from defaults', () => {
  const f = tmpFile();
  fs.writeFileSync(f, JSON.stringify({ lang: 'en' }), 'utf8');
  try {
    const loaded = settingsFile.loadSettings(f);
    assert.equal(loaded.lang, 'en');
    assert.ok(Array.isArray(loaded.tabs));
    assert.equal(typeof loaded.theme, 'string');
  } finally {
    fs.unlinkSync(f);
  }
});
