import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { App } from './app';
import { type ApiHealth, ApiHealthService } from './core/api/api-health.service';

async function renderAppWithApiHealth(apiHealth: ApiHealth): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideRouter([]),
      { provide: ApiHealthService, useValue: { check: () => of(apiHealth) } },
    ],
  });
  const fixture = TestBed.createComponent(App);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('App', () => {
  it('shows the admin API as available', async () => {
    const page = await renderAppWithApiHealth('ok');

    expect(page.querySelector('header p')?.textContent).toBe('API: disponible');
  });

  it('shows the admin API as unreachable', async () => {
    const page = await renderAppWithApiHealth('unreachable');

    expect(page.querySelector('header p')?.textContent).toBe('API: sin conexión');
  });
});
