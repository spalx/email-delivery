import { generateKeyPairSync } from 'crypto';

// A key pair made for each run: a test that starts the app needs a valid key, and none is ever committed.
const transportKey = generateKeyPairSync('ed25519');
const transportPublicKey = transportKey.publicKey
  .export({ format: 'der', type: 'spki' })
  .subarray(12)
  .toString('base64');

// Runs before any module loads, because the config files read process.env on import. Values already
// set are kept.
const TEST_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  PORT: '3040',
  HOST: 'email-delivery',
  BULL_DB_HOST: 'bull-db.invalid',
  BULL_DB_PORT: '6379',
  TRANSPORT_FOR_BROADCAST: 'Kafka',
  MAILGUN_API_KEY: 'test-api-key',
  MAILGUN_USERNAME: 'api',
  KAFKA_PASSWORD: 'test-kafka-password',
  TRANSPORT_PRIVATE_KEY: transportKey.privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64'),
  // One test key for every caller, so a test can sign as an allowed service and as one that is not
  TRANSPORT_TRUSTED_KEYS: ['api-gateway', 'cdr', 'some-service']
    .map((name) => `${name}:${transportPublicKey}`)
    .join(','),
};

for (const [name, value] of Object.entries(TEST_ENV)) {
  process.env[name] ??= value;
}

// Always overridden, even when the shell sets it: a .invalid host never resolves, so no test can reach Mailgun.
process.env.MAILGUN_URL = 'https://mailgun.invalid/v3/example.test';
