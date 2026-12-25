// @vitest-environment jsdom
// O crachá com JavaScript (R-19), montado como o carregador o monta (src/ilhas/carregador.ts): as
// qualidades que acendem uma a uma, o balanço, o puxar e tudo parado com movimento reduzido. A conta
// do balanço está em pendulo.test.ts, e o crachá na tela, em tests/tela/sobre.spec.ts.
import { act, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carregarConteudo } from '../../conteudo/ler';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { Sobre } from './Sobre';
import { montar } from './Sobre.ilha';

type AoVer = (entradas: { isIntersecting: boolean }[]) => void;
let vigias: AoVer[];
/** A pessoa liga a preferência de menos movimento com a página aberta. */
let pedirMenosMovimento: () => void;
/** O pulinho do bot. */
const animar = vi.fn(() => ({}) as Animation);

// O jsdom não tem telas, animação nem captura do ponteiro: a preferência é a que o teste pede, e o
// ponteiro capturado manda os eventos para quem o capturou, que é onde o teste os dispara.
function simularONavegador({ larga = true, menosMovimento = false } = {}) {
  vigias = [];
  const preferencia = Object.assign(new EventTarget(), { matches: menosMovimento });
  pedirMenosMovimento = () => {
    preferencia.matches = true;
    preferencia.dispatchEvent(new Event('change'));
  };
  vi.stubGlobal('matchMedia', (consulta: string) =>
    consulta === '(width >= 1000px)' ? { matches: larga } : preferencia,
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(aoVer: AoVer) {
        vigias.push(aoVer);
      }
      observe() {}
      disconnect() {}
    },
  );
  animar.mockClear();
  Element.prototype.animate = animar;
  Element.prototype.setPointerCapture = () => {};
}

/** Avisa que o crachá entrou na tela ou saiu dela. */
const verNaTela = (isIntersecting: boolean) =>
  act(async () => vigias.forEach((aoVer) => aoVer([{ isIntersecting }])));
const passar = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

async function abrir(softSkills?: { pt: string; en: string }[]): Promise<void> {
  const lido = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!lido.ok) throw new Error(lido.erros.join('\n'));
  const { site } = lido.valor;
  const sobreMim = { ...site.sobreMim, softSkills: softSkills ?? site.sobreMim.softSkills };
  porNaPagina(<Sobre idioma="pt" conteudo={{ ...lido.valor, site: { ...site, sobreMim } }} />);
  const lugar = document.querySelector<HTMLElement>('[data-ilha="sobre"]');
  if (!lugar) throw new Error('a seção não tem o lugar da ilha');
  // Só o relógio e os quadros: o conteúdo acima é lido do disco, com o tempo de verdade.
  vi.useFakeTimers();
  await act(async () => montar(lugar));
}

const pendurado = () => {
  const elemento = document.querySelector<HTMLElement>('.sobre-pendurado');
  if (!elemento) throw new Error('a página não tem o crachá');
  return elemento;
};
const angulo = () => parseFloat(pendurado().style.getPropertyValue('--angulo') || '0');
const acesas = () =>
  [...document.querySelectorAll('[data-acesa]')].map((qualidade) => qualidade.textContent);
const corDoBot = () => document.querySelector('[data-bot]')?.getAttribute('class');
const qualidade = (indice: number) =>
  document.querySelectorAll('.sobre-qualidade')[indice] as Element;

beforeEach(() => simularONavegador());

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('as qualidades', () => {
  it('acendem uma a uma, a cada 2,3 s, e voltam à primeira', async () => {
    await abrir([
      { pt: 'Uma', en: 'One' },
      { pt: 'Duas', en: 'Two' },
    ]);
    await verNaTela(true);

    expect(acesas()).toEqual(['Uma']);
    await passar(2300);
    expect(acesas()).toEqual(['Duas']);
    await passar(2300);
    expect(acesas()).toEqual(['Uma']);
  });

  it('o bot veste a cor da qualidade acesa', async () => {
    await abrir();
    await verNaTela(true);
    expect(corDoBot()).toContain('bot-cor-topo');

    await passar(2300);

    expect(corDoBot()).toContain('bot-cor-builder');
    expect(qualidade(1).className).toContain('bot-cor-builder');
  });

  it('o bot pula a cada qualidade', async () => {
    await abrir();
    await verNaTela(true);
    animar.mockClear();

    await passar(2300);

    expect(animar).toHaveBeenCalledTimes(1);
  });

  it('da sexta em diante, as cores se repetem', async () => {
    await abrir(['A', 'B', 'C', 'D', 'E', 'F'].map((nome) => ({ pt: nome, en: nome })));

    expect(qualidade(5).className).toBe(qualidade(0).className);
    expect(qualidade(4).className).not.toBe(qualidade(0).className);
  });

  it('a que está embaixo do mouse acende na hora, e o passeio continua dela', async () => {
    await abrir();
    await verNaTela(true);
    await passar(2000);

    fireEvent.pointerEnter(qualidade(3));

    expect(acesas()).toEqual(['Qualidade D']);
    await passar(2200);
    expect(acesas()).toEqual(['Qualidade D']);
    await passar(100);
    expect(acesas()).toEqual(['Qualidade E']);
  });

  it('fora da tela, nenhuma acende', async () => {
    await abrir();
    await verNaTela(true);
    await verNaTela(false);

    await passar(10_000);

    expect(acesas()).toEqual(['Comunicação']);
  });

  it('sem qualidades, o crachá balança do mesmo jeito', async () => {
    await abrir([]);
    await verNaTela(true);

    await passar(400);

    expect(Math.abs(angulo())).toBeGreaterThan(5);
    expect(corDoBot()).toContain('bot-cor-topo');
  });
});

describe('o balanço', () => {
  it('começa quando o crachá entra na tela', async () => {
    await abrir();
    await passar(400);
    expect(angulo()).toBe(0);

    await verNaTela(true);
    await passar(400);

    expect(Math.abs(angulo())).toBeGreaterThan(5);
  });

  it('quieto, leva um toque leve quando a qualidade muda', async () => {
    await abrir();
    await verNaTela(true);
    await passar(16_000);
    const angulos: number[] = [];

    for (let i = 0; i < 100; i += 1) {
      await passar(100);
      angulos.push(Math.abs(angulo()));
    }

    expect(Math.max(...angulos)).toBeGreaterThan(0.8);
    expect(Math.max(...angulos)).toBeLessThan(2);
  });

  it('depois de um quadro atrasado, continua de onde estava, sem salto', async () => {
    await abrir();
    await verNaTela(true);
    await passar(100);
    const antes = angulo();
    const relogio = performance.now.bind(performance);
    const atrasado = vi.spyOn(performance, 'now').mockImplementation(() => relogio() + 2000);

    await passar(17);

    expect(angulo()).not.toBe(antes);
    expect(Math.abs(angulo() - antes)).toBeLessThan(4);
    atrasado.mockRestore();
  });

  it('na tela estreita, é mais curto, para o crachá não sair dela', async () => {
    simularONavegador({ larga: false });
    await abrir();
    await verNaTela(true);

    await passar(400);

    expect(Math.abs(angulo())).toBeGreaterThan(3);
    expect(Math.abs(angulo())).toBeLessThan(7);
  });

  it('fora da tela, para, e o crachá fica reto', async () => {
    await abrir();
    await verNaTela(true);
    await passar(400);

    await verNaTela(false);
    await passar(400);

    expect(pendurado().style.getPropertyValue('--angulo')).toBe('');
    expect(pendurado().style.getPropertyValue('--giro')).toBe('');
    expect(vi.getTimerCount(), 'nenhum quadro nem relógio pedido').toBe(0);
  });
});

describe('puxar', () => {
  const segurar = (x: number, outros = {}) =>
    fireEvent.pointerDown(pendurado(), { button: 0, clientX: x, pointerId: 1, ...outros });
  const levar = (x: number) => fireEvent.pointerMove(pendurado(), { clientX: x, pointerId: 1 });

  it('o crachá vai para o lado da mão e, solto, volta a balançar', async () => {
    await abrir();
    await verNaTela(true);
    await passar(16_000);

    segurar(500);
    levar(600);
    await passar(1000);
    // Para a direita: o topo está preso, e a parte de baixo sobe para esse lado.
    expect(angulo()).toBeCloseTo(-9, 0);

    fireEvent.lostPointerCapture(pendurado(), { pointerId: 1 });
    await passar(900);
    expect(angulo()).toBeGreaterThan(0);
  });

  it('outro ponteiro não leva o crachá', async () => {
    await abrir();
    await verNaTela(true);
    segurar(500);
    levar(600);

    fireEvent.pointerMove(pendurado(), { clientX: 300, pointerId: 2 });
    await passar(1000);

    expect(angulo()).toBeCloseTo(-9, 0);
  });

  it('outro dedo que encosta e sai não solta o crachá', async () => {
    await abrir();
    await verNaTela(true);
    segurar(500);
    levar(600);
    await passar(1000);

    fireEvent.lostPointerCapture(qualidade(2), { pointerId: 2 });
    await passar(900);

    expect(angulo()).toBeCloseTo(-9, 0);
  });

  it('por mais longe que a mão vá, não passa de 20 graus', async () => {
    await abrir();
    await verNaTela(true);

    segurar(500);
    levar(-5000);
    await passar(1000);

    expect(angulo()).toBeCloseTo(20, 0);
  });

  it('o botão da direita não puxa', async () => {
    await abrir();
    await verNaTela(true);
    await passar(16_000);

    segurar(500, { button: 2 });
    levar(600);
    await passar(1000);

    expect(Math.abs(angulo())).toBeLessThan(2);
  });
});

it('o bot acompanha o ponteiro com os olhos', async () => {
  const olho = () => document.querySelector('[data-olho]')?.getAttribute('d');
  await abrir();
  const deFrente = olho();
  await verNaTela(true);

  fireEvent.pointerMove(document.body, { clientX: 900, clientY: 0 });
  await passar(500);

  expect(olho()).not.toBe(deFrente);
});

describe('movimento reduzido', () => {
  it('nada se mexe, e o crachá não se deixa puxar', async () => {
    simularONavegador({ menosMovimento: true });
    await abrir();
    await verNaTela(true);

    fireEvent.pointerDown(pendurado(), { button: 0, clientX: 500, pointerId: 1 });
    fireEvent.pointerMove(pendurado(), { clientX: 600, pointerId: 1 });
    fireEvent.pointerEnter(qualidade(3));
    await passar(10_000);

    expect(pendurado().hasAttribute('data-puxavel')).toBe(false);
    expect(pendurado().getAttribute('style')).toBeNull();
    expect(animar, 'o pulinho do bot').not.toHaveBeenCalled();
    expect(acesas()).toEqual(['Comunicação']);
  });

  it('pedido no meio da visita, o crachá volta a ficar como no desenho parado', async () => {
    await abrir();
    await verNaTela(true);
    await passar(2300);
    expect(acesas()).toEqual(['Diagnóstico de problemas']);

    await act(async () => pedirMenosMovimento());

    expect(acesas()).toEqual(['Comunicação']);
    expect(corDoBot()).toContain('bot-cor-topo');
    expect(angulo()).toBe(0);
  });
});

describe('acessibilidade', () => {
  it('montado e puxável, nada no crachá recebe foco nem ganha papel', async () => {
    await abrir();
    await verNaTela(true);

    expect(pendurado().hasAttribute('data-puxavel')).toBe(true);
    expect(
      document.querySelectorAll(
        '.sobre-gancho :is(a, button, input, [tabindex], [role], [aria-live], [aria-current], [aria-label])',
      ),
    ).toHaveLength(0);
  });

  it('aproveita o HTML do build, sem refazer os elementos', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    await abrir();

    expect(erro).not.toHaveBeenCalled();
    erro.mockRestore();
  });
});
