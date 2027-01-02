import { SetMetadata, type CustomDecorator } from '@nestjs/common';

/** Metadata key read by the authentication guard of each API. */
export const ALLOW_ANONYMOUS = Symbol('AllowAnonymous');

/**
 * Marks a controller or route that needs no session. Every other route of an API with an
 * authentication guard requires one, so forgetting a decorator never exposes a route.
 */
export const AllowAnonymous = (): CustomDecorator<symbol> => SetMetadata(ALLOW_ANONYMOUS, true);
