const { test } = require('node:test');
const assert = require('node:assert');
const system = require('../src/core/system');
const detector = require('../src/core/appium/detector');

// detector calls system.getProcessList() at invocation time, so overriding the
// property on the shared module export is enough to stub it deterministically.
function withProcessList(list, fn) {
  const orig = system.getProcessList;
  system.getProcessList = async () => list;
  return Promise.resolve()
    .then(fn)
    .finally(() => { system.getProcessList = orig; });
}

test('matches appium, ignores unrelated and "Pumpium", excludes given pids', () => {
  return withProcessList([
    { pid: 100, commandLine: 'node /usr/local/bin/npx appium --port 4723' },
    { pid: 101, commandLine: '/Applications/Pumpium.app/Contents/MacOS/Pumpium' },
    { pid: 102, commandLine: '/usr/bin/some-other-process' },
    { pid: 103, commandLine: 'node /path/to/appium/build/lib/main.js' },
  ], async () => {
    const res = await detector.getRunningAppiumProcesses([103]);
    assert.equal(res.found, true);
    assert.deepEqual(res.processes.map((p) => p.pid), [100]);
  });
});

test('returns found:false when nothing matches', () => {
  return withProcessList([{ pid: 1, commandLine: 'launchd' }], async () => {
    const res = await detector.getRunningAppiumProcesses([]);
    assert.equal(res.found, false);
    assert.deepEqual(res.processes, []);
  });
});
