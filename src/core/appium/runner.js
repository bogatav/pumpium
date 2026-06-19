const system = require('../system');
const { buildArgs, validateConfig } = require('../appiumArgs');

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function pipeStreamToLog(stream, isStderr, sendLog) {
  stream.setEncoding('utf8');
  let buf = '';
  stream.on('data', (chunk) => {
    buf += chunk;
    const lastNl = buf.lastIndexOf('\n');
    if (lastNl === -1) return;
    const complete = buf.slice(0, lastNl);
    buf = buf.slice(lastNl + 1);
    complete.split('\n').forEach((line) => { if (line) sendLog(line, isStderr); });
  });
  stream.on('end', () => {
    if (buf) sendLog(buf, isStderr);
    buf = '';
  });
  stream.on('error', (err) => { if (err) sendLog('Log stream error: ' + err.message, true); });
}

function attachProcessHandlers(proc, callbacks) {
  proc.on('error', (err) => callbacks.onError(err));
  proc.on('exit', (code) => callbacks.onExit(code));
}

function stopProcess(proc, notifyStopped) {
  if (!proc) return;
  system.killProcess(proc.pid, 'SIGTERM', notifyStopped);
}

function start(config, sendLog, callbacks) {
  try {
    validateConfig(config);
    const args = buildArgs(config);
    sendLog('Running: npx appium ' + args.join(' '), false);
    const proc = system.spawnProcess(NPX, ['appium', ...args], {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    pipeStreamToLog(proc.stdout, false, sendLog);
    pipeStreamToLog(proc.stderr, true, sendLog);
    attachProcessHandlers(proc, callbacks);
    return { ok: true, process: proc };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

module.exports = { start, stopProcess };
