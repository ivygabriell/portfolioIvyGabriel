// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Como no HTML gerado: o lugar da ilha vem vazio (src/gerar.test.tsx confere).
function lugarDaIlha(): HTMLElement {
  const lugar = document.createElement('div');
  lugar.dataset.ilha = 'prova';
  document.body.append(lugar);
  return lugar;
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  document.body.replaceChildren();
});

it('mostra a ilha no lugar dela só depois de carregar', async () => {
  const lugar = lugarDaIlha();
  expect(lugar.childNodes).toHaveLength(0);

  await import('./ilhas');

  expect(lugar.contains(await screen.findByRole('button', { name: 'Ilha de prova' }))).toBe(true);
});

it('responde ao clique', async () => {
  lugarDaIlha();
  await import('./ilhas');

  await userEvent.click(await screen.findByRole('button', { name: 'Ilha de prova' }));

  expect(screen.getByRole('status').textContent).toBe('Cliques: 1');
});

it('não faz nada numa página sem ilha', async () => {
  await import('./ilhas');
  expect(document.body.childNodes).toHaveLength(0);
});
