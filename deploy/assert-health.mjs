/**
 * Assert a health payload matches the environment and commit we just deployed.
 * Reads JSON from stdin; configuration from env:
 *   EXPECTED_ENV   dev | staging | production
 *   EXPECTED_SHA   short git sha the deployment must report
 */
const expectedEnv = process.env.EXPECTED_ENV;
const expectedSha = process.env.EXPECTED_SHA;

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);

let health;
try {
  health = JSON.parse(Buffer.concat(chunks).toString('utf8'));
} catch {
  console.error('FAIL health response is not JSON');
  process.exit(1);
}

const fail = (msg) => {
  console.error(`FAIL ${msg}`);
  process.exit(1);
};

if (!expectedEnv || !expectedSha) fail('EXPECTED_ENV and EXPECTED_SHA are required');
if (health.status !== 'ok') fail(`status is ${health.status}`);
if (health.environment !== expectedEnv) fail(`environment ${health.environment} != ${expectedEnv}`);
if (!String(health.commit).startsWith(expectedSha)) fail(`commit ${health.commit} != ${expectedSha}`);

console.log(`OK ${expectedEnv} serves ${health.commit} (v${health.version})`);
