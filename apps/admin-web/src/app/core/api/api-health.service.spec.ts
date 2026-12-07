import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiHealthService } from './api-health.service';

describe('ApiHealthService', () => {
  let service: ApiHealthService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ApiHealthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('reports ok when the admin API answers ok through the /api prefix', async () => {
    const health = firstValueFrom(service.check());

    httpTesting.expectOne({ method: 'GET', url: '/api/health' }).flush({ status: 'ok' });

    await expect(health).resolves.toBe('ok');
  });

  it('reports unreachable on an error status', async () => {
    const health = firstValueFrom(service.check());

    httpTesting
      .expectOne('/api/health')
      .flush(null, { status: 503, statusText: 'Service Unavailable' });

    await expect(health).resolves.toBe('unreachable');
  });
});
