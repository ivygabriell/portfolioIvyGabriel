// @vitest-environment jsdom
// A troca de projeto no letreiro (R-03): um aberto por vez, com o clique, o teclado e o mouse, sem
// trocar sozinho. O que depende de medida (o disco, a rolagem) está em tests/tela/projetos.spec.ts.
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { LugarDaIlha } from '../../ilhas/LugarDaIlha';
import { Letreiro, type ProjetoDoLetreiro, type PropriedadesDoLetreiro } from './Letreiro';

const projeto = (titulo: string): ProjetoDoLetreiro => ({
  id: titulo.toLowerCase(),
  titulo,
  estado: 'Concluído',
  resumo: `O resumo de ${titulo}.`,
  repositorio: `https://exemplo.test/${titulo.toLowerCase()}`,
  doProjeto: `de ${titulo}`,
  ilustracao: 'moedas',
  cores: { nome: 'builder', disco: 'builder' },
});
const LETREIRO: PropriedadesDoLetreiro = {
  projetos: ['Loja', 'Banco', 'Risco'].map(projeto),
  textos: {
    tecnologias: 'Tecnologias',
    planejada: 'planejada',
    codigo: 'Código',
    codigoEmBreve: 'Código em breve',
    demonstracao: 'Demonstração',
  },
};

// O jsdom não tem medida nem vigia de tela: o teste diz o que está à vista e o que está sob o mouse.
type Entrada = { target: Element; isIntersecting: boolean };
let vigias: { avisar: (entradas: Entrada[]) => void; alvos: Set<Element> }[];
let sobOMouse: Element | null;

function porNaTela(...aVista: Element[]): void {
  act(() => {
    for (const { avisar, alvos } of [...vigias])
      if (alvos.size > 0)
        avisar(
          [...alvos].map((target) => ({
            target,
            isIntersecting: aVista.some((um) => target.contains(um)),
          })),
        );
  });
}

beforeEach(() => {
  vigias = [];
  sobOMouse = null;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      alvos = new Set<Element>();
      constructor(avisar: (entradas: Entrada[]) => void) {
        vigias.push({ avisar, alvos: this.alvos });
      }
      observe(alvo: Element) {
        this.alvos.add(alvo);
      }
      disconnect() {
        this.alvos.clear();
      }
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: true }));
  vi.stubGlobal('CSS', { supports: () => true });
  document.elementFromPoint = () => sobOMouse;
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function abrir(): Promise<void> {
  porNaPagina(
    <LugarDaIlha secao="projetos" propriedades={LETREIRO}>
      <Letreiro projetos={LETREIRO.projetos} textos={LETREIRO.textos} />
    </LugarDaIlha>,
  );
  const { montar } = await import('./Projetos.ilha');
  const lugar = document.querySelector<HTMLElement>('[data-ilha]');
  if (!lugar) throw new Error('a página não tem o lugar da ilha');
  act(() => montar(lugar));
}

const nome = (titulo: string) => screen.getByRole('button', { name: titulo });
const abertos = () =>
  screen
    .getAllByRole('button')
    .filter((botao) => botao.getAttribute('aria-expanded') === 'true')
    .map((botao) => botao.textContent);
const TODOS = ['Loja', 'Banco', 'Risco'];

// O mouse anda até o elemento. O navegador diz o que está, agora, sob o lugar de onde ele veio.
let x = 0;
function andarAte(alvo: Element, deOnde: Element | null, tipo = 'mouse'): void {
  sobOMouse = deOnde;
  x += 1;
  fireEvent(
    alvo,
    Object.assign(new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: 0 }), {
      pointerType: tipo,
    }),
  );
}

it('assume o HTML do build sem avisos, e cada nome vira um botão que diz o que abre', async () => {
  const avisos = vi.spyOn(console, 'error');
  await abrir();

  expect(avisos).not.toHaveBeenCalled();
  for (const titulo of TODOS) {
    const detalhe = document.getElementById(nome(titulo).getAttribute('aria-controls') ?? '');
    expect(nome(titulo).closest('h3')).not.toBeNull();
    expect(detalhe?.textContent).toContain(`O resumo de ${titulo}.`);
  }
});

it('com os detalhes na tela, tudo continua aberto', async () => {
  await abrir();

  porNaTela(screen.getByText('O resumo de Banco.'));
  expect(abertos()).toEqual(TODOS);
  porNaTela(screen.getByText('O resumo de Risco.'));
  expect(abertos()).toEqual(TODOS);
});

it('com os outros detalhes fora da tela, fica só o primeiro aberto', async () => {
  await abrir();
  porNaTela(screen.getByText('O resumo de Banco.'));

  porNaTela(screen.getByText('O resumo de Loja.'));

  expect(abertos()).toEqual(['Loja']);
});

it('um só projeto fica aberto', () => {
  const [unico] = LETREIRO.projetos;
  if (!unico) throw new Error('falta o projeto');
  const lugar = document.createElement('div');
  document.body.append(lugar);
  act(() => createRoot(lugar).render(<Letreiro projetos={[unico]} textos={LETREIRO.textos} />));

  expect(abertos()).toEqual(['Loja']);
});

it('o clique abre um e fecha os outros, mesmo com todos abertos', async () => {
  await abrir();

  await userEvent.click(nome('Banco'));
  expect(abertos()).toEqual(['Banco']);
  await userEvent.click(nome('Risco'));
  expect(abertos()).toEqual(['Risco']);
});

it('o aberto não fecha: o botão dele diz que não há o que fazer', async () => {
  await abrir();
  await userEvent.click(nome('Banco'));

  await userEvent.click(nome('Banco'));

  expect(abertos()).toEqual(['Banco']);
  expect(nome('Banco').getAttribute('aria-disabled')).toBe('true');
  expect(nome('Loja').getAttribute('aria-disabled')).toBeNull();
});

it.each(['{Enter}', ' '])('com o teclado, "%s" abre o que tem o foco', async (tecla) => {
  await abrir();
  act(() => nome('Risco').focus());

  await userEvent.keyboard(tecla);

  expect(abertos()).toEqual(['Risco']);
});

it('as setas levam o foco entre os nomes, dão a volta e não abrem nada', async () => {
  await abrir();
  porNaTela();
  act(() => nome('Loja').focus());

  for (const [tecla, titulo] of [
    ['{ArrowUp}', 'Risco'],
    ['{ArrowDown}', 'Loja'],
    ['{ArrowDown}', 'Banco'],
  ] as const) {
    await userEvent.keyboard(tecla);
    expect(document.activeElement).toBe(nome(titulo));
  }
  expect(abertos()).toEqual(['Loja']);
});

it('o mouse que chega a um nome o abre', async () => {
  await abrir();
  porNaTela();

  andarAte(document.body, null);
  andarAte(nome('Banco'), document.body);

  expect(abertos()).toEqual(['Banco']);
});

it('o dedo que passa por um nome não o abre: só o toque', async () => {
  await abrir();
  porNaTela();

  andarAte(document.body, null, 'touch');
  andarAte(nome('Banco'), document.body, 'touch');

  expect(abertos()).toEqual(['Loja']);
});

it('a página que se move debaixo do mouse não troca o projeto', async () => {
  await abrir();
  porNaTela();
  andarAte(document.body, null);

  // O nome chegou ao mouse: ele também está, agora, no lugar de onde o mouse veio.
  andarAte(nome('Risco'), nome('Risco'));

  expect(abertos()).toEqual(['Loja']);
});

it('com todos abertos, o mouse não fecha o que se lê', async () => {
  await abrir();

  andarAte(document.body, null);
  andarAte(nome('Banco'), document.body);

  expect(abertos()).toEqual(TODOS);
});

it('com o foco do teclado num link, o mouse não troca o projeto', async () => {
  await abrir();
  porNaTela();
  const link = screen.getByRole('link', { name: 'Código de Loja' });
  act(() => link.focus());
  vi.spyOn(link, 'matches').mockReturnValue(true);

  andarAte(document.body, null);
  andarAte(nome('Banco'), document.body);

  expect(abertos()).toEqual(['Loja']);
});

it('há sempre um disco só, com a ilustração do projeto aberto', async () => {
  await abrir();
  expect(document.querySelectorAll('.projetos-disco')).toHaveLength(1);

  await userEvent.click(nome('Risco'));

  expect(document.querySelectorAll('.projetos-disco')).toHaveLength(1);
  expect(document.querySelector('article .projetos-disco')).toBeNull();
});
