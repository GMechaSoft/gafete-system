import { IsUrl } from 'class-validator';

/** RabbitMQ connection settings, validated at startup with the process's own (ADR-019). */
export class RabbitMqConfig {
  /**
   * `amqp://user:password@host:port/vhost`, or `amqps://` for TLS. Reserved characters in
   * the user and password are percent-encoded; the default vhost `/` is written `%2F`.
   */
  @IsUrl({ protocols: ['amqp', 'amqps'], require_tld: false, require_protocol: true })
  RABBITMQ_URL!: string;
}
