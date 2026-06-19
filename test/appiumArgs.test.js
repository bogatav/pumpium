const { test } = require('node:test');
const assert = require('node:assert');
const { buildArgs, validateConfig } = require('../src/core/appiumArgs');

test('buildArgs: address and port', () => {
  assert.deepEqual(
    buildArgs({ address: '127.0.0.1', port: '4723' }),
    ['--address', '127.0.0.1', '--port', '4723']
  );
});

test('buildArgs: omits empty address/port', () => {
  assert.deepEqual(buildArgs({ address: '', port: '' }), []);
});

test('buildArgs: boolean flags in fixed order', () => {
  assert.deepEqual(
    buildArgs({ allowCors: true, relaxedSecurity: true, sessionOverride: false, allowInsecure: true }),
    ['--allow-cors', '--relaxed-security', '--allow-insecure']
  );
});

test('validateConfig: accepts valid configs', () => {
  assert.doesNotThrow(() => validateConfig({ address: '0.0.0.0', port: '4723' }));
  assert.doesNotThrow(() => validateConfig({ address: 'localhost', port: 1 }));
  assert.doesNotThrow(() => validateConfig({ address: '[::1]', port: 65535 }));
  assert.doesNotThrow(() => validateConfig({}));
});

test('validateConfig: rejects non-object config', () => {
  assert.throws(() => validateConfig(null));
  assert.throws(() => validateConfig('nope'));
});

test('validateConfig: rejects malformed address', () => {
  assert.throws(() => validateConfig({ address: 'has space' }));
  assert.throws(() => validateConfig({ address: 'a;rm -rf /' }));
});

test('validateConfig: rejects out-of-range or non-integer port', () => {
  assert.throws(() => validateConfig({ port: '0' }));
  assert.throws(() => validateConfig({ port: '70000' }));
  assert.throws(() => validateConfig({ port: 'abc' }));
  assert.throws(() => validateConfig({ port: '12.5' }));
});
