import { KafkaTransportAdapterOptions } from '@spalx/kafka-transport-adapter';

// Kafka signs a service in as its client id, which also names its consumer group, so the two cannot drift apart.
export function kafkaAdapterOptions(clientId: string, password: string): KafkaTransportAdapterOptions {
  if (!password) {
    throw new Error('KAFKA_PASSWORD is not set');
  }
  return { sasl: { mechanism: 'scram-sha-512', username: clientId, password } };
}
