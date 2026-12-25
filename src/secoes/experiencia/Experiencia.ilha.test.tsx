// @vitest-environment jsdom
// As portas com JavaScript (R-05), montadas como o carregador as monta (src/ilhas/carregador.ts): uma
// aberta por vez no desktop, e o bot com a que se lê no celular. O tamanho das portas, o salto do bot
// e o que fica à vista são do CSS, conferidos em tests/tela/experiencia.spec.ts.
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Experiencia as Registro } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { Experiencia } from './Experiencia';
import { montar } from './Experiencia.ilha';

const registro = (nome: string): Registro => ({
  id: nome.toLowerCase(),
  papel: { pt: 'Papel fictício', en: 'Sample role' },
  area: 'suporte',
  empresa: { nome },
  itens: [{ pt: 'Um item', en: 'An item' }],
});
const [UMA, DUAS, TRES, QUATRO] = ['Uma', 'Duas', 'Três', 'Quatro'].map(registro) as [
  Registro,
  Registro,
  Registro,
  Registro,
];

type AoVer = (entradas: { target: Element; isIntersecting: boolean }[]) => void;
let vigias: { aoVer: AoVer; alvos: Element[] }[];

// O jsdom não tem telas, rolagem nem animação: a largura e a preferência são as que o teste pede.
function simularONavegador({ larga = true, menosMovimento = false } = {}) {
  vi.stubGlobal('matchMedia', (consulta: string) =>
    Object.assign(new EventTarget(), {
      matches: consulta === '(width >= 1000px)' ? larga : menosMovimento,
    }),
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private readonly vigia: (typeof vigias)[number];
      constructor(aoVer: AoVer) {
        this.vigia = { aoVer, alvos: [] };
        vigias.push(this.vigia);
      }
      observe(alvo: Element) {
        this.vigia.alvos.push(alvo);
      }
      disconnect() {
        this.vigia.alvos = [];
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
  Element.prototype.animate = () => ({}) as Animation;
  Element.prototype.getAnimations = () => [];
}

/** Quem vigia o elemento avisa que ele entrou na faixa da tela que interessa, ou que saiu dela. */
const avisar = (elemento: Element | null, isIntersecting: boolean) =>
  act(async () => {
    for (const { aoVer, alvos } of vigias)
      if (elemento && alvos.includes(elemento)) aoVer([{ target: elemento, isIntersecting }]);
  });
const entrarNaTela = (elemento: Element | null) => avisar(elemento, true);
const sairDaTela = (elemento: Element | null) => avisar(elemento, false);

/** Monta a ilha e a põe na tela. Devolve as portas do HTML do build. */
async function abrir(experiencias: readonly Registro[]): Promise<Element[]> {
  const lido = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!lido.ok) throw new Error(lido.erros.join('\n'));
  porNaPagina(<Experiencia idioma="pt" conteudo={{ ...lido.valor, experiencias }} />);
  const lugar = document.querySelector<HTMLElement>('[data-ilha="experiencia"]');
  if (!lugar) throw new Error('a seção não tem o lugar da ilha');
  const doBuild = portas();
  await act(async () => montar(lugar));
  await entrarNaTela(document.querySelector('.experiencia-portas'));
  return doBuild;
}

const portas = () => [...document.querySelectorAll('article')];
const botoes = () => screen.queryAllByRole('button');
const abertas = () =>
  botoes()
    .filter((botao) => botao.getAttribute('aria-expanded') === 'true')
    .map((botao) => botao.textContent);
/** A porta em que o bot está. */
const daVez = () => document.querySelector('[data-porta] h3')?.textContent;
const passarOPonteiro = (porta: Element | undefined, x: number, pointerType = 'mouse') =>
  fireEvent.pointerMove(porta as Element, { pointerType, clientX: x, clientY: 10 });

beforeEach(() => {
  vigias = [];
  simularONavegador();
});

afterEach(async () => {
  // A ilha continua montada: fora da tela, ela para, e não pede quadros durante o teste seguinte.
  await sairDaTela(document.querySelector('.experiencia-portas'));
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('no desktop, uma porta aberta por vez', () => {
  // O React que não reconhece o HTML do build joga fora os elementos e faz outros.
  it('aproveita o HTML do build, com a primeira aberta e o botão dentro do h3', async () => {
    const doBuild = await abrir([UMA, DUAS]);

    expect(doBuild).toHaveLength(2);
    expect(portas().every((porta, i) => porta === doBuild[i])).toBe(true);
    expect(abertas()).toEqual(['Uma']);
    expect(botoes().map((botao) => botao.parentElement?.tagName)).toEqual(['H3', 'H3']);
  });

  it('cada botão diz qual lista abre', async () => {
    await abrir([UMA, DUAS]);

    expect(
      botoes().map(
        (botao) => document.getElementById(botao.getAttribute('aria-controls') ?? '')?.tagName,
      ),
    ).toEqual(['UL', 'UL']);
  });

  it('o clique abre a porta, fecha a outra e leva o bot', async () => {
    await abrir([UMA, DUAS]);

    await userEvent.click(screen.getByRole('button', { name: 'Duas' }));

    expect(abertas()).toEqual(['Duas']);
    expect(daVez()).toBe('Duas');
  });

  it.each(['{Enter}', ' '])('a tecla "%s" abre a porta com o foco', async (tecla) => {
    await abrir([UMA, DUAS]);

    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard(tecla);

    expect(abertas()).toEqual(['Duas']);
    expect(document.activeElement?.textContent).toBe('Duas');
  });

  it('o mouse que passa por cima abre a porta', async () => {
    await abrir([UMA, DUAS, TRES]);

    passarOPonteiro(portas()[2], 900);
    passarOPonteiro(portas()[2], 910);

    expect(abertas()).toEqual(['Três']);
  });

  it('o dedo que arrasta a página não abre porta', async () => {
    await abrir([UMA, DUAS]);

    fireEvent.pointerDown(portas()[1] as Element, { pointerType: 'touch' });
    passarOPonteiro(portas()[1], 900, 'touch');
    passarOPonteiro(portas()[1], 910, 'touch');
    fireEvent.pointerCancel(portas()[1] as Element, { pointerType: 'touch' });

    expect(abertas()).toEqual(['Uma']);
  });

  it('quem rola para longe e volta encontra a porta que escolheu', async () => {
    await abrir([UMA, DUAS]);
    await userEvent.click(screen.getByRole('button', { name: 'Duas' }));

    await entrarNaTela(portas()[0] ?? null);

    expect(abertas()).toEqual(['Duas']);
  });

  // Quem rola a página com a roda leva a porta até o mouse: o primeiro aviso só diz onde ele está.
  it('o mouse parado em que a porta chega com a rolagem não a abre', async () => {
    await abrir([UMA, DUAS]);

    passarOPonteiro(portas()[1], 900);

    expect(abertas()).toEqual(['Uma']);
    expect(document.querySelector('[data-porta="escolhida"]')).toBeNull();
  });

  it('o mouse que saiu da seção e voltou com a rolagem também não abre', async () => {
    await abrir([UMA, DUAS]);
    passarOPonteiro(portas()[0], 300);
    fireEvent.pointerLeave(document.querySelector('.experiencia-portas') as Element);

    passarOPonteiro(portas()[1], 900);

    expect(abertas()).toEqual(['Uma']);
  });

  it('o mouse parado na faixa do bot, em que a porta chega com a rolagem, também não abre', async () => {
    await abrir([UMA, DUAS]);
    passarOPonteiro(portas()[0], 300);
    passarOPonteiro(document.querySelector('.experiencia-portas') as Element, 900);

    passarOPonteiro(portas()[1], 900);

    expect(abertas()).toEqual(['Uma']);
  });

  // A porta que anda por baixo do mouse parado também avisa: não é a pessoa que se mexeu.
  it('o mouse parado não desfaz a escolha do teclado', async () => {
    await abrir([UMA, DUAS, TRES]);
    passarOPonteiro(portas()[0], 300);
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');

    passarOPonteiro(portas()[1], 300);

    expect(abertas()).toEqual(['Três']);
  });

  it('o toque no bot o leva para a porta seguinte, e da última para a primeira', async () => {
    await abrir([UMA, DUAS]);
    const bot = document.querySelector('[data-bot]') as Element;

    fireEvent.pointerUp(bot);
    expect(abertas()).toEqual(['Duas']);

    fireEvent.pointerUp(bot);
    expect(abertas()).toEqual(['Uma']);
  });
});

describe('com movimento reduzido', () => {
  beforeEach(() => simularONavegador({ menosMovimento: true }));

  it('todas chegam abertas, e o mouse que passa não fecha nenhuma', async () => {
    await abrir([UMA, DUAS]);

    passarOPonteiro(portas()[1], 900);
    passarOPonteiro(portas()[1], 910);

    expect(abertas()).toEqual(['Uma', 'Duas']);
  });

  it('a escolha continua funcionando: abre uma e fecha a outra', async () => {
    await abrir([UMA, DUAS]);

    await userEvent.click(screen.getByRole('button', { name: 'Uma' }));

    expect(abertas()).toEqual(['Uma']);
  });

  it('depois da escolha, o mouse que passa continua sem trocar', async () => {
    await abrir([UMA, DUAS]);
    await userEvent.click(screen.getByRole('button', { name: 'Uma' }));

    passarOPonteiro(portas()[1], 900);
    passarOPonteiro(portas()[1], 910);

    expect(abertas()).toEqual(['Uma']);
  });
});

describe('uma sobre a outra, todas abertas', () => {
  it('no celular não há botão, e o bot vai para a porta que está sendo lida', async () => {
    simularONavegador({ larga: false });
    await abrir([UMA, DUAS]);
    expect(botoes()).toEqual([]);
    expect(daVez()).toBe('Uma');

    await entrarNaTela(portas()[1] ?? null);

    expect(daVez()).toBe('Duas');
  });

  it('no celular, o toque numa porta chama o bot', async () => {
    simularONavegador({ larga: false });
    await abrir([UMA, DUAS]);

    fireEvent.pointerUp(portas()[1] as Element);

    expect(daVez()).toBe('Duas');
  });

  it('numa janela estreita, o mouse que passa não chama o bot', async () => {
    simularONavegador({ larga: false });
    await abrir([UMA, DUAS]);

    passarOPonteiro(portas()[1], 100);
    passarOPonteiro(portas()[1], 110);

    expect(daVez()).toBe('Uma');
  });

  // Quando o dedo começa a rolar a página, o navegador troca o pointerup por um pointercancel.
  it('no celular, o dedo que rola a página a partir de uma porta não chama o bot', async () => {
    simularONavegador({ larga: false });
    await abrir([UMA, DUAS]);

    fireEvent.pointerDown(portas()[1] as Element);
    fireEvent.pointerCancel(portas()[1] as Element);

    expect(daVez()).toBe('Uma');
  });

  it('com movimento reduzido, o bot do celular não anda com a leitura', async () => {
    simularONavegador({ larga: false, menosMovimento: true });
    await abrir([UMA, DUAS]);

    await entrarNaTela(portas()[1] ?? null);

    expect(daVez(), 'fica onde o build o pôs').toBeUndefined();
  });

  it.each([
    ['uma experiência', [UMA]],
    ['quatro experiências', [UMA, DUAS, TRES, QUATRO]],
  ])('no desktop, com %s, também não há botão', async (_quantas, experiencias) => {
    await abrir(experiencias);

    expect(portas()).toHaveLength(experiencias.length);
    expect(botoes()).toEqual([]);
  });
});

// Os olhos do bot andam a cada quadro (src/bots/olhos.ts).
it('fora da tela, nada continua rodando (R-36)', async () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  await abrir([UMA, DUAS]);
  expect(vi.getTimerCount(), 'controle: na tela, os olhos pedem quadros').toBe(1);

  await sairDaTela(document.querySelector('.experiencia-portas'));

  expect(vi.getTimerCount()).toBe(0);
});
