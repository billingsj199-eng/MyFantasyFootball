// The repo's own Playwright config, moved to a private port. Started by check.cjs, not by hand.
const path = require('path');
const { VERIFY_ROOT: root, VERIFY_PORT: port, VERIFY_MODULES: modules } = process.env;
const base = require(path.join(root, 'tests', 'playwright.config.js'));
const site = process.env.MFF_SPLIT === '1' ? path.join(root, '.split-preview') : root;
const url = 'http://127.0.0.1:' + port;

module.exports = {
  ...base,
  testDir: path.join(root, 'tests'),
  outputDir: path.join(root, 'tests', 'test-results', 'verify-' + port),   // own folder: Playwright empties it at the start
  workers: 4,
  use: { ...base.use, baseURL: url },
  webServer: {
    command: `"${process.execPath}" "${path.join(modules, 'http-server', 'bin', 'http-server')}" "${site}" -a 127.0.0.1 -p ${port} -c-1 --silent`,
    url,
    reuseExistingServer: false,
    timeout: 30_000,
  },
};
