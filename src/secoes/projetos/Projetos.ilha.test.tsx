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

const projeto = (
  titulo: string,
  ilustracao: ProjetoDoLetreiro['ilustracao'],
  cores: ProjetoDoLetreiro['cores'],
): ProjetoDoLetreiro => ({
  id: titulo.toLowerCase(),
  titulo,
  estado: 'Concluído',
  resumo: `O resumo de ${titulo}.`,
  repositorio: `https://exemplo.test/${titulo.toLowerCase()}`,
  doProjeto: `de ${titulo}`,
  ilustracao,
  cores,
});
const LETREIRO: PropriedadesDoLetreiro = {
  projetos: [
    projeto('Loja', 'moedas', { nome: 'builder', disco: 'builder' }),
    projeto('Banco', 'cartao', { nome: 'lead', disco: 'designer' }),
    projeto('Risco', 'cubos', { nome: 'topo', disco: 'lead' }),
  ],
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
          [...alvos].map((target) => {
            const isIntersecting = aVista.some((um) => target.contains(um));
            // A janela do jsdom tem 768 px de altura: o que não está à vista está abaixo dela.
            target.getBoundingClientRect = () => ({ top: isIntersecting ? 0 : 900 }) as DOMRect;
            return { target, isIntersecting };
          }),
        );
  });
}

/** A página para de rolar com a lista acima da tela. */
function porAcimaDaTela(): void {
  act(() => {
    for (const { avisar, alvos } of [...vigias])
      if (alvos.size > 0) avisar([...alvos].map((target) => ({ target, isIntersecting: false })));
    document.dispatchEvent(new Event('scrollend'));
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
  document.elementFromPoint = () => sobOMouse;
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function abrir(): Promise<void> {
  porNaPagina(
    <section>
      <LugarDaIlha secao="projetos" propriedades={LETREIRO}>
        <Letreiro projetos={LETREIRO.projetos} textos={LETREIRO.textos} />
      </LugarDaIlha>
    </section>,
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
});

it('com os outros detalhes abaixo da tela, fica só o primeiro aberto', async () => {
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

it('com Tab, o foco chega a cada nome', async () => {
  await abrir();
  porNaTela();

  // Cada projeto tem o nome e um link.
  const focados: (string | null | undefined)[] = [];
  for (let vez = 0; vez < 6; vez += 1) {
    await userEvent.tab();
    focados.push(document.activeElement?.textContent);
  }

  expect(focados).toEqual(expect.arrayContaining(['Loja', 'Banco', 'Risco']));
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

it.each([
  ['ArrowDown', {}, true],
  ['ArrowDown', { metaKey: true }, false],
  ['ArrowUp', { altKey: true }, false],
  ['a', {}, false],
] as const)('a tecla %s com %o é do letreiro: %s', async (key, comOutra, dele) => {
  await abrir();

  // A tecla que é dele não rola a página; as outras seguem para o navegador.
  expect(fireEvent.keyDown(nome('Loja'), { key, ...comOutra })).toBe(!dele);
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

it.each([
  ['do teclado', true, ['Loja']],
  ['do mouse', false, ['Banco']],
] as const)('com o foco %s num link, o mouse deixa abertos: %s', async (_, visivel, ficam) => {
  await abrir();
  porNaTela();
  const link = screen.getByRole('link', { name: 'Código de Loja' });
  act(() => link.focus());
  vi.spyOn(link, 'matches').mockReturnValue(visivel);

  andarAte(document.body, null);
  andarAte(nome('Banco'), document.body);

  expect(abertos()).toEqual(ficam);
});

// O nome que o mouse abre sobe, e um link do detalhe fica onde o nome estava: o clique que já vinha
// para o nome não pode sair do site.
it.each([
  [200, true],
  [900, false],
])('o clique num link, %i ms depois de o mouse abrir o projeto, é barrado: %s', async (...caso) => {
  const [depois, barrado] = caso;
  await abrir();
  porNaTela();
  andarAte(document.body, null);
  andarAte(nome('Banco'), document.body);
  let foiBarrado: boolean | undefined;
  window.addEventListener(
    'click',
    (evento) => {
      foiBarrado = evento.defaultPrevented;
      evento.preventDefault();
    },
    { once: true },
  );
  const clique = new MouseEvent('click', { bubbles: true, cancelable: true });
  Object.defineProperty(clique, 'timeStamp', { value: clique.timeStamp + depois });

  fireEvent(screen.getByRole('link', { name: 'Código de Banco' }), clique);

  expect(foiBarrado).toBe(barrado);
});

it('sem o mouse, o link responde logo depois de o projeto abrir', async () => {
  await abrir();
  await userEvent.click(nome('Banco'));

  const link = screen.getByRole('link', { name: 'Código de Banco' });
  link.addEventListener('click', (evento) => {
    expect(evento.defaultPrevented).toBe(false);
    evento.preventDefault();
  });
  expect.assertions(1);
  link.click();
});

// A janela do jsdom tem 768 px de altura. Aqui a página já rolou 2000 px, e cada detalhe mede 200.
function medirAPagina({
  topo,
  resto,
  peDaSecao = -10,
  compensa = true,
}: {
  topo: number;
  resto: number;
  peDaSecao?: number;
  compensa?: boolean;
}) {
  vi.stubGlobal('CSS', { supports: () => compensa });
  vi.stubGlobal('scrollY', 2000);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(2000 + 768 + resto);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top: topo,
    bottom: peDaSecao,
    height: 200,
  } as DOMRect);
}

it('o aviso que chega atrasado, com a página já adiante, não fecha nada', async () => {
  await abrir();
  const [vigia] = vigias;
  if (!vigia) throw new Error('falta o vigia');

  // No jsdom tudo mede zero: quando o aviso chega, os detalhes já não estão abaixo da tela.
  act(() => vigia.avisar([...vigia.alvos].map((target) => ({ target, isIntersecting: false }))));

  expect(abertos()).toEqual(TODOS);
});

// Banco e Risco somem: 400 px.
it.each([
  ['na tela alta, com página de sobra, fica só o primeiro', { topo: -1500, resto: 500 }, ['Loja']],
  ['na tela alta, perto do fim da página, nada fecha', { topo: -1500, resto: 300 }, TODOS],
  [
    'com o pé da seção ainda à vista, nada fecha',
    { topo: -1500, resto: 500, peDaSecao: 50 },
    TODOS,
  ],
  ['na tela comum, nada fecha', { topo: -700, resto: 5000 }, TODOS],
  [
    'no navegador que não compensa a rolagem, nada fecha',
    { topo: -1500, resto: 500, compensa: false },
    TODOS,
  ],
])('quando a rolagem para com a lista acima da tela: %s', async (_, medidas, ficam) => {
  medirAPagina(medidas);
  await abrir();

  porAcimaDaTela();

  expect(abertos()).toEqual(ficam);
});

it('quando a rolagem para com a lista acima da tela, não fecha o detalhe em que está o foco', async () => {
  medirAPagina({ topo: -1500, resto: 500 });
  await abrir();
  act(() => screen.getByRole('link', { name: 'Código de Risco' }).focus());

  porAcimaDaTela();

  expect(abertos()).toEqual(TODOS);
});

it('não fecha o detalhe em que está o foco', async () => {
  await abrir();
  porNaTela(screen.getByText('O resumo de Banco.'));
  act(() => screen.getByRole('link', { name: 'Código de Risco' }).focus());

  porNaTela();

  expect(abertos()).toEqual(TODOS);
});

it('com o foco no primeiro projeto, que continua aberto, os outros fecham', async () => {
  await abrir();
  porNaTela(screen.getByText('O resumo de Banco.'));
  act(() => screen.getByRole('link', { name: 'Código de Loja' }).focus());

  porNaTela();

  expect(abertos()).toEqual(['Loja']);
});

it('há sempre um disco só, com a ilustração e as cores do projeto aberto', async () => {
  const cores = () =>
    ['.projetos-disco', '.projetos-disco [data-bot]', 'article[data-aberto]'].map(
      (seletor) =>
        [...document.querySelectorAll(seletor)].map(
          ({ classList }) => [...classList].filter((uma) => uma.startsWith('bot-cor-'))[0],
        )[0],
    );
  const desenho = () =>
    [...document.querySelectorAll('.projetos-disco .projetos-cheia path')].map((traco) =>
      traco.getAttribute('d'),
    );
  await abrir();
  porNaTela();
  expect(document.querySelectorAll('.projetos-disco')).toHaveLength(1);
  expect(cores()).toEqual(['bot-cor-builder', 'bot-cor-builder', 'bot-cor-builder']);
  const doPrimeiro = desenho();

  await userEvent.click(nome('Risco'));

  expect(document.querySelectorAll('.projetos-disco')).toHaveLength(1);
  expect(document.querySelector('article .projetos-disco')).toBeNull();
  expect(cores()).toEqual(['bot-cor-lead', 'bot-cor-topo', 'bot-cor-topo']);
  expect(desenho()).not.toEqual(doPrimeiro);
});

// Os olhos se movem por script, e o CSS de menos movimento não os alcança.
it.each([
  [true, false],
  [false, true],
])('com menos movimento: %s, os olhos do bot seguem o mouse: %s', async (menos, seguem) => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: menos }));
  await abrir();
  porNaTela(screen.getByText('O resumo de Loja.'));
  const olho = () => document.querySelector('.projetos-disco [data-olho="1"]')?.getAttribute('d');
  const deFrente = olho();
  expect(deFrente).toBeTruthy();

  const movimento = new MouseEvent('pointermove', { bubbles: true, clientX: 900, clientY: 300 });
  fireEvent(document.body, Object.assign(movimento, { pointerType: 'mouse' }));
  for (let quadro = 0; quadro < 10; quadro += 1) await new Promise(requestAnimationFrame);

  expect(olho() !== deFrente).toBe(seguem);
});
