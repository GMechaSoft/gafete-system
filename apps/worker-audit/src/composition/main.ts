import 'reflect-metadata';
import { bootstrapStandaloneApplication } from '@adapters/runtime-common';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';

const app = await bootstrapStandaloneApplication(AppModule);
// Until the audit consumer is registered nothing keeps the process alive, so it exits.
app.get(Logger).log('Audit worker started');
