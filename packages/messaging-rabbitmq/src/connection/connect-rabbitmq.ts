import { type ChannelModel, connect } from 'amqplib';
import type { RabbitMqConfig } from './rabbitmq-config.js';

/**
 * Opens the connection to RabbitMQ. `connectionName` identifies the process in the
 * management console. Publishers open confirm channels on it (ADR-004).
 */
export function connectRabbitMq(
  config: RabbitMqConfig,
  connectionName: string,
): Promise<ChannelModel> {
  return connect(config.RABBITMQ_URL, {
    clientProperties: { connection_name: connectionName },
  });
}
