import 'reflect-metadata';
import { bootstrapHttpApplication } from '@adapters/http-common';
import { AppModule } from './app.module.js';

await bootstrapHttpApplication(AppModule);
