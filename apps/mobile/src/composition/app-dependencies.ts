import { checkApiHealth } from '../api/check-api-health';
import { createPublicApiClient } from '../api/public-api-client';
import { readAppConfig } from '../config/app-config';

// Composition root of the app: the only module that reads configuration and creates the
// API client and, later, the platform adapters (ADR-001 §5). Routes take what they need
// from here and pass it down to the screens.
const config = readAppConfig({ EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL });
const publicApi = createPublicApiClient(config.apiUrl);

export const checkPublicApiHealth = () => checkApiHealth(publicApi);
