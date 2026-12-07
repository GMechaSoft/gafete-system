import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { checkApiHealth } from './api/check-api-health';
import { createPublicApiClient } from './api/public-api-client';
import { readAppConfig } from './config/app-config';
import { App } from './ui/app';

// Composition root: each VITE_* variable is read by name so Vite can inline it.
const config = readAppConfig({ VITE_API_URL: import.meta.env.VITE_API_URL });
const publicApi = createPublicApiClient(config.apiUrl);
const checkPublicApiHealth = () => checkApiHealth(publicApi);

const rootElement = document.getElementById('root');
if (rootElement === null) throw new Error('index.html has no #root element');

createRoot(rootElement).render(
  <StrictMode>
    <App checkApiHealth={checkPublicApiHealth} />
  </StrictMode>,
);
