// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useMovimento } from './movimento';

function Secao() {
  const lugar = useRef<HTMLParagraphElement>(null);
  return <p ref={lugar}>{useMovimento(lugar) ? 'anima' : 'parada'}</p>;
}

// O jsdom não tem nenhum dos dois. O teste diz quando a seção está na tela e o que a pessoa pediu.
let porNaTela: (naTela: boolean) => void;
let pedirMenos: (menos: boolean) => void;
const desligar = vi.fn();

beforeEach(() => {
  const preferencia = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', (consulta: string) => {
    if (consulta !== '(prefers-reduced-motion: reduce)') throw new Error(`consulta: ${consulta}`);
    return preferencia;
  });
  pedirMenos = (menos) => {
    preferencia.matches = menos;
    act(() => preferencia.dispatchEvent(new Event('change')));
  };
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(avisar: (entradas: { isIntersecting: boolean }[]) => void) {
        porNaTela = (isIntersecting) => act(() => avisar([{ isIntersecting }]));
      }
      observe() {}
      disconnect = desligar;
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  desligar.mockReset();
});

it('só anima com a seção na tela', () => {
  render(<Secao />);
  expect(screen.getByText('parada')).toBeDefined();

  porNaTela(true);
  expect(screen.getByText('anima')).toBeDefined();

  porNaTela(false);
  expect(screen.getByText('parada')).toBeDefined();
});

it('para com a aba escondida e volta com ela à vista', () => {
  render(<Secao />);
  porNaTela(true);
  const escondida = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);

  act(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(screen.getByText('parada')).toBeDefined();

  escondida.mockReturnValue(false);
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(screen.getByText('anima')).toBeDefined();
});

it('com movimento reduzido, não anima, e a escolha vale na hora', () => {
  render(<Secao />);
  porNaTela(true);

  pedirMenos(true);
  expect(screen.getByText('parada')).toBeDefined();

  pedirMenos(false);
  expect(screen.getByText('anima')).toBeDefined();
});

it('no HTML do build, está parada', () => {
  expect(renderToString(<Secao />)).toContain('parada');
});

it('quando a seção sai da página, para de vigiar', () => {
  const { unmount } = render(<Secao />);

  unmount();

  expect(desligar).toHaveBeenCalledOnce();
});
