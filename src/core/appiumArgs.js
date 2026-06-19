const FLAGS = [
  ['allowCors', '--allow-cors'],
  ['relaxedSecurity', '--relaxed-security'],
  ['sessionOverride', '--session-override'],
  ['allowInsecure', '--allow-insecure'],
];

const ADDRESS_RE = /^[a-zA-Z0-9.-]{1,253}$|^\[[0-9a-fA-F:]+\]$/;

function validateConfig(config) {
  if (config == null || typeof config !== 'object') {
    throw new Error('Invalid config');
  }
  if (config.address != null && config.address !== '' && !ADDRESS_RE.test(String(config.address))) {
    throw new Error('Invalid address');
  }
  if (config.port != null && config.port !== '') {
    const port = Number(config.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('Invalid port');
    }
  }
}

function buildArgs(config) {
  const args = [];
  if (config.address != null && config.address !== '') args.push('--address', String(config.address));
  if (config.port != null && config.port !== '') args.push('--port', String(config.port));
  FLAGS.forEach(([key, flag]) => { if (config[key]) args.push(flag); });
  return args;
}

module.exports = { buildArgs, validateConfig, FLAGS };
