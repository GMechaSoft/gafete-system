import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './app';

describe('App', () => {
  it('shows the API as available once the health check answers ok', async () => {
    render(<App checkApiHealth={() => Promise.resolve('ok')} />);

    expect(screen.getByText('API: comprobando…')).toBeTruthy();
    expect(await screen.findByText('API: disponible')).toBeTruthy();
  });

  it('shows the API as unreachable when the health check fails', async () => {
    render(<App checkApiHealth={() => Promise.resolve('unreachable')} />);

    expect(await screen.findByText('API: sin conexión')).toBeTruthy();
  });
});
