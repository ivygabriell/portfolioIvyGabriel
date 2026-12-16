// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  document.body.replaceChildren();
});

it('mostra a página provisória dentro do #raiz', async () => {
  const raiz = document.createElement('div');
  raiz.id = 'raiz';
  document.body.append(raiz);

  await import('./entrada');

  const titulo = await screen.findByRole('heading', { level: 1, name: 'Página provisória' });
  expect(raiz.contains(titulo)).toBe(true);
});

it('falha com o motivo quando o HTML não tem o #raiz', async () => {
  await expect(import('./entrada')).rejects.toThrow('#raiz');
});
