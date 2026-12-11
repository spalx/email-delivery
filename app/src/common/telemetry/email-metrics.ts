import { metrics, type Counter, type Histogram } from '@opentelemetry/api';
import { logger } from '@spalx/common-loggers-pkg';

import { METER_NAME, SEND_DURATION_BUCKETS } from '@/common/constants/metrics.constants';
import { DeliveryOutcome } from '@/interfaces/delivery-metrics.interface';

// Without a telemetry SDK in the process, every instrument does nothing. Measuring never changes a send's result.
class EmailMetrics {
  private messages?: Counter;
  private duration?: Histogram;

  async measure<T>(provider: string, send: () => Promise<T>): Promise<T> {
    const startedAt = performance.now();
    try {
      const result = await send();
      this.record(provider, 'sent', startedAt);
      return result;
    } catch (err) {
      this.record(provider, 'failed', startedAt);
      throw err;
    }
  }

  private record(provider: string, outcome: DeliveryOutcome, startedAt: number): void {
    try {
      const meter = metrics.getMeter(METER_NAME);
      this.messages ??= meter.createCounter('email.messages', {
        description: 'Emails handed to the provider, by outcome',
      });
      this.duration ??= meter.createHistogram('email.send.duration', {
        description: 'Time the provider took to accept or refuse a send',
        unit: 's',
        advice: { explicitBucketBoundaries: SEND_DURATION_BUCKETS },
      });

      const labels = { provider, outcome };
      this.messages.add(1, labels);
      this.duration.record((performance.now() - startedAt) / 1000, labels);
    } catch (err) {
      logger.warn('Email metrics: could not record', { error: err instanceof Error ? err.message : String(err) });
    }
  }
}

export default new EmailMetrics();
