import { writeFile } from 'node:fs/promises';
import type { INestApplication, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export interface OpenApiDocumentInfo {
  readonly title: string;
  readonly description: string;
  readonly version: string;
}

/** Builds the OpenAPI document of an API from its controllers and transport DTOs. */
export function createOpenApiDocument(
  app: INestApplication,
  { title, description, version }: OpenApiDocumentInfo,
): OpenAPIObject {
  const documentConfig = new DocumentBuilder()
    .setTitle(title)
    .setDescription(description)
    .setVersion(version)
    .build();
  return SwaggerModule.createDocument(app, documentConfig);
}

/**
 * Writes the OpenAPI document of an API to `outputFile` (ADR-017 §5). Nest's preview mode
 * reads the module graph without instantiating providers, so the API neither listens on a
 * port, loads its configuration nor connects to infrastructure.
 */
export async function emitOpenApiDocument(
  rootModule: Type<unknown>,
  documentInfo: OpenApiDocumentInfo,
  outputFile: string,
): Promise<void> {
  const app = await NestFactory.create(rootModule, {
    preview: true,
    logger: false,
    abortOnError: false,
  });
  try {
    const document = createOpenApiDocument(app, documentInfo);
    await writeFile(outputFile, `${JSON.stringify(document, null, 2)}\n`);
  } finally {
    await app.close();
  }
}
