import type { ApiHealth } from '../api/check-api-health';
import { type ApiHealthState, useApiHealth } from '../hooks/use-api-health';

const API_HEALTH_LABELS: Readonly<Record<ApiHealthState, string>> = {
  checking: 'comprobando…',
  ok: 'disponible',
  unreachable: 'sin conexión',
};

export interface AppProps {
  readonly checkApiHealth: () => Promise<ApiHealth>;
}

/** Placeholder of the single verification screen (ADR-016 §1): scan or type the code. */
export function App({ checkApiHealth }: AppProps) {
  const apiHealth = useApiHealth(checkApiHealth);

  return (
    <main>
      <h1>Verificación de colaboradores</h1>
      <p>API: {API_HEALTH_LABELS[apiHealth]}</p>
    </main>
  );
}
