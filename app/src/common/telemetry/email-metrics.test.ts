import { logger } from '@spalx/common-loggers-pkg';

const counters = new Map<string, { add: jest.Mock }>();
const histograms = new Map<string, { record: jest.Mock }>();
let getMeterFails = false;

// The same instrument for the same name, as a real meter gives.
function instrument<T>(store: Map<string, T>, name: string, create: () => T): T {
  const existing = store.get(name);
  if (existing) {
    return existing;
  }
  const created = create();
  store.set(name, created);
  return created;
}

jest.mock('@opentelemetry/api', () => ({
  metrics: {
    getMeter: () => {
      if (getMeterFails) {
        throw new Error('meter unavailable');
      }
      return {
        createCounter: (name: string) => instrument(counters, name, () => ({ add: jest.fn() })),
        createHistogram: (name: string) => instrument(histograms, name, () => ({ record: jest.fn() })),
      };
    },
  },
}));
jest.mock('@spalx/common-loggers-pkg', () => ({ logger: { warn: jest.fn() } }));

// A fresh module per test, so its instruments are created again.
function got<T>(store: Map<string, T>, name: string): T {
  const found = store.get(name);
  if (!found) {
    throw new Error(`no instrument named ${name}`);
  }
  return found;
}

function loadMetrics(): typeof import('@/common/telemetry/email-metrics').default {
  let loaded: typeof import('@/common/telemetry/email-metrics').default | undefined;
  jest.isolateModules(() => {
    loaded = jest.requireActual('@/common/telemetry/email-metrics').default;
  });
  if (!loaded) {
    throw new Error('metrics module did not load');
  }
  return loaded;
}

describe('EmailMetrics - measure', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    counters.clear();
    histograms.clear();
    getMeterFails = false;
  });

  it('counts a sent email and records how long the provider took, returning its result', async () => {
    const emailMetrics = loadMetrics();

    const result = await emailMetrics.measure('provider-a', async () => 'accepted');

    expect(result).toBe('accepted');
    expect(got(counters, 'email.messages').add).toHaveBeenCalledWith(1, { provider: 'provider-a', outcome: 'sent' });
    expect(got(histograms, 'email.send.duration').record).toHaveBeenCalledWith(expect.any(Number), {
      provider: 'provider-a',
      outcome: 'sent',
    });
  });

  it('counts a refused email as failed and rethrows the same error', async () => {
    const emailMetrics = loadMetrics();
    const refusal = new Error('provider refused');

    await expect(
      emailMetrics.measure('provider-a', async () => {
        throw refusal;
      })
    ).rejects.toBe(refusal);

    expect(got(counters, 'email.messages').add).toHaveBeenCalledWith(1, { provider: 'provider-a', outcome: 'failed' });
  });

  it('returns the result and logs when the meter fails', async () => {
    getMeterFails = true;
    const emailMetrics = loadMetrics();

    const result = await emailMetrics.measure('provider-a', async () => 7);

    expect(result).toBe(7);
    expect(logger.warn).toHaveBeenCalledWith('Email metrics: could not record', { error: 'meter unavailable' });
  });

  it('logs a non-error thrown by the meter as text', async () => {
    const emailMetrics = loadMetrics();
    counters.set('email.messages', {
      add: jest.fn(() => {
        throw 'broken';
      }),
    });

    await emailMetrics.measure('provider-a', async () => undefined);

    expect(logger.warn).toHaveBeenCalledWith('Email metrics: could not record', { error: 'broken' });
  });
});
