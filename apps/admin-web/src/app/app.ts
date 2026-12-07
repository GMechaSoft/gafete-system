import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { type ApiHealth, ApiHealthService } from './core/api/api-health.service';

type ApiHealthState = ApiHealth | 'checking';

const API_HEALTH_LABELS: Readonly<Record<ApiHealthState, string>> = {
  checking: 'comprobando…',
  ok: 'disponible',
  unreachable: 'sin conexión',
};

/** Shell of the admin web app; features render in the router outlet (ADR-011). */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly #apiHealth = toSignal<ApiHealthState, 'checking'>(inject(ApiHealthService).check(), {
    initialValue: 'checking',
  });

  protected readonly apiHealthLabel = computed(() => API_HEALTH_LABELS[this.#apiHealth()]);
}
