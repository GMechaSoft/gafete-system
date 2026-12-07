import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type Observable, catchError, map, of } from 'rxjs';
import { ADMIN_API_BASE_PATH, type AdminApiSchemas } from './admin-api';

export type ApiHealth = 'ok' | 'unreachable';

@Injectable({ providedIn: 'root' })
export class ApiHealthService {
  readonly #http = inject(HttpClient);

  /**
   * Whether the admin API answers `/health`: a successful response can only be `ok` by
   * contract; any failure, network included, is `unreachable`.
   */
  check(): Observable<ApiHealth> {
    return this.#http.get<AdminApiSchemas['HealthResponse']>(`${ADMIN_API_BASE_PATH}/health`).pipe(
      map((response): ApiHealth => response.status),
      catchError(() => of<ApiHealth>('unreachable')),
    );
  }
}
