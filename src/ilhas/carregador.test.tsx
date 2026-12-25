// @vitest-environment jsdom
// O carregador (T24): o código de uma seção só é pedido quando ela chega perto. No navegador, com
// a rede de verdade, em tests/tela/carregador.spec.ts.
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { porNaPagina } from './apoio-dos-testes';
import { carregarDePerto, type ArquivoDaIlha } from './carregador';
import { useMovimento } from './movimento';

// Uma seção como as do site: responde à escolha, e só anima quando pode.
function Exemplo() {
  const lugar = useRef<HTMLDivElement>(null);
  const [escolha, setEscolha] = useState('nenhuma');
  const anima = useMovimento(lugar);
  return (
    <div ref={lugar} data-animando={anima}>
      <button type="button" onClick={() => setEscolha('segunda')}>
        Escolher
      </button>
      <p>Escolha: {escolha}</p>
    </div>
  );
}
const montar = (lugar: HTMLElement) => void hydrateRoot(lugar, <Exemplo />);

type Vigia = { alvos: Element[]; margem: string | undefined; avisar: (perto: boolean) => void };
let vigias: Vigia[];
/** Põe perto da tela, ou longe dela, quem o carregador vigia. */
const chegarPerto = (perto: boolean) =>
  act(async () => {
    for (const vigia of vigias.filter(({ margem }) => margem !== undefined)) vigia.avisar(perto);
  });

function simularONavegador({ menosMovimento = false } = {}) {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: menosMovimento }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private readonly vigia: Vigia;
      constructor(
        avisar: (entradas: { target: Element; isIntersecting: boolean }[]) => void,
        opcoes?: { rootMargin?: string },
      ) {
        this.vigia = {
          alvos: [],
          margem: opcoes?.rootMargin,
          avisar: (isIntersecting) => {
            const entradas = this.vigia.alvos.map((target) => ({ target, isIntersecting }));
            if (entradas.length > 0) avisar(entradas);
          },
        };
        vigias.push(this.vigia);
      }
      observe(alvo: Element) {
        this.vigia.alvos.push(alvo);
      }
      unobserve(alvo: Element) {
        this.vigia.alvos = this.vigia.alvos.filter((outro) => outro !== alvo);
      }
      disconnect() {
        this.vigia.alvos = [];
      }
    },
  );
}

function porASecao(secao: string): HTMLElement {
  const lugar = document.createElement('div');
  lugar.dataset.ilha = secao;
  porNaPagina(<Exemplo />, lugar);
  document.body.append(lugar);
  return lugar;
}

beforeEach(() => {
  vigias = [];
  simularONavegador();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it('não pede o código longe da seção; perto, pede uma vez só e monta', async () => {
  const lugar = porASecao('exemplo');
  const pedir = vi.fn(async (): Promise<ArquivoDaIlha> => ({ montar }));
  carregarDePerto({ '../secoes/exemplo/Exemplo.ilha.tsx': pedir });

  await chegarPerto(false);
  expect(pedir).not.toHaveBeenCalled();
  expect(lugar.hasAttribute('data-montada')).toBe(false);

  await chegarPerto(true);
  await chegarPerto(true);
  expect(pedir).toHaveBeenCalledOnce();
  expect(lugar.hasAttribute('data-montada')).toBe(true);
  await userEvent.click(screen.getByRole('button', { name: 'Escolher' }));
  expect(screen.getByText('Escolha: segunda')).toBeDefined();
});

it('perto é uma tela de distância, para cima e para baixo', () => {
  porASecao('exemplo');
  carregarDePerto({ '../secoes/exemplo/Exemplo.ilha.tsx': async () => ({ montar }) });

  expect(vigias.map(({ margem }) => margem)).toEqual(['100% 0px']);
});

it('com movimento reduzido, a seção carrega e responde à escolha, sem animar', async () => {
  simularONavegador({ menosMovimento: true });
  const lugar = porASecao('exemplo');
  carregarDePerto({ '../secoes/exemplo/Exemplo.ilha.tsx': async () => ({ montar }) });
  await chegarPerto(true);
  // Também na tela, e não só perto: é a preferência que a segura.
  await act(async () => vigias.forEach((vigia) => vigia.avisar(true)));

  await userEvent.click(screen.getByRole('button', { name: 'Escolher' }));

  expect(screen.getByText('Escolha: segunda')).toBeDefined();
  expect(lugar.firstElementChild?.getAttribute('data-animando')).toBe('false');
});

it('controle: sem o pedido de menos movimento, a mesma seção anima na tela', async () => {
  const lugar = porASecao('exemplo');
  carregarDePerto({ '../secoes/exemplo/Exemplo.ilha.tsx': async () => ({ montar }) });
  await chegarPerto(true);
  await act(async () => vigias.forEach((vigia) => vigia.avisar(true)));

  expect(lugar.firstElementChild?.getAttribute('data-animando')).toBe('true');
});

it('se o arquivo não chega, a seção fica como estava no HTML', async () => {
  const lugar = porASecao('exemplo');
  const antes = lugar.cloneNode(true);
  carregarDePerto({
    '../secoes/exemplo/Exemplo.ilha.tsx': () => Promise.reject(new TypeError('sem rede')),
  });

  await chegarPerto(true);

  expect(lugar.isEqualNode(antes)).toBe(true);
});

it('cada seção pede só o próprio arquivo, e a que não está na página não pede nada', async () => {
  porASecao('exemplo');
  const outro = vi.fn(async (): Promise<ArquivoDaIlha> => ({ montar }));
  const pedir = vi.fn(async (): Promise<ArquivoDaIlha> => ({ montar }));
  carregarDePerto({
    '../secoes/outra/Outra.ilha.tsx': outro,
    '../secoes/exemplo/Exemplo.ilha.tsx': pedir,
  });

  await chegarPerto(true);

  expect(pedir).toHaveBeenCalledOnce();
  expect(outro).not.toHaveBeenCalled();
});
