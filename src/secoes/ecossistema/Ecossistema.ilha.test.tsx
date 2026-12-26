// @vitest-environment jsdom
// A viagem do Ecossistema (R-37), montada como o carregador a monta. O jsdom não desenha: o teste
// diz as medidas da tela e quanto se rolou. O que se vê é conferido em tests/tela/ecossistema.spec.ts.
import { readFileSync } from 'node:fs';
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Conteudo } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import { porNaPagina } from '../../ilhas/apoio-dos-testes';
import { Ecossistema } from './Ecossistema';
import { montar } from './Ecossistema.ilha';

const TELA = 800;
const VIAGEM = 2720;

let rolou = 0;
let alturaDaFrase = 200;
let menosMovimento = false;
let consultas: Set<string>;
let avisarPreferencia: () => void;
let porNaTela: (naTela: boolean) => void;
const quadros = new Map<number, FrameRequestCallback>();
let pedidos = 0;

beforeEach(() => {
  rolou = 0;
  alturaDaFrase = 200;
  menosMovimento = false;
  consultas = new Set();
  quadros.clear();
  const preferencia = new EventTarget();
  avisarPreferencia = () => act(() => preferencia.dispatchEvent(new Event('change')));
  vi.stubGlobal('matchMedia', (consulta: string) => {
    consultas.add(consulta);
    return Object.assign(Object.create(preferencia) as EventTarget, {
      matches: consulta.includes('no-preference')
        ? !menosMovimento
        : consulta.includes('reduce')
          ? menosMovimento
          : true,
      addEventListener: preferencia.addEventListener.bind(preferencia),
      removeEventListener: preferencia.removeEventListener.bind(preferencia),
    });
  });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(avisar: (entradas: { isIntersecting: boolean }[]) => void) {
        porNaTela = (isIntersecting) => avisar([{ isIntersecting }]);
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('requestAnimationFrame', (quadro: FrameRequestCallback) => {
    pedidos += 1;
    quadros.set(pedidos, quadro);
    return pedidos;
  });
  vi.stubGlobal('cancelAnimationFrame', (pedido: number) => quadros.delete(pedido));

  const medida = (qual: string, valor: (elemento: HTMLElement) => number) =>
    vi.spyOn(HTMLElement.prototype, qual as 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return valor(this);
    });
  medida('offsetHeight', (e) =>
    e.matches('h2, .secao-frase') ? 40 : e.matches('.ecossistema-mapa') ? 500 : TELA,
  );
  medida('offsetWidth', (e) => (e.matches('.ecossistema-mapa') ? 1200 : 200));
  medida('offsetTop', (e) => (e.matches('.ecossistema-parada') ? TELA - alturaDaFrase : 40));
  medida('offsetLeft', (e) => (e.matches('.ecossistema-no-inicio') ? 240 : 960));
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ top: -rolou * VIAGEM, height: TELA + VIAGEM }) as DOMRect,
  );
  // O jsdom não mede curvas: aqui, cada linha é uma reta de ponta a ponta do mapa.
  Object.assign(SVGElement.prototype, {
    getTotalLength: () => 100,
    getPointAtLength: (x: number) => ({ x, y: 50 }),
  });
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Paradas = NonNullable<Conteudo['site']['ecossistema']>['paradas'];

/** A seção das fixtures: dois projetos no caminho e o do método, ou as paradas do teste. */
async function abrir(trocar = (paradas: Paradas) => paradas): Promise<HTMLElement> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  const { ecossistema } = conteudo.valor.site;
  if (!ecossistema) throw new Error('as fixtures não têm o ecossistema');
  ecossistema.paradas = trocar(ecossistema.paradas);
  porNaPagina(<Ecossistema idioma="pt" conteudo={conteudo.valor} />);
  const lugar = document.querySelector<HTMLElement>('[data-ilha="ecossistema"]');
  if (!lugar) throw new Error('a seção não tem o lugar da ilha');
  return lugar;
}

/** Um quadro do navegador, tantos ms depois do outro. */
let agora = performance.now();
const passar = (ms = 16) =>
  act(() => {
    agora += ms;
    const estes = [...quadros.values()];
    quadros.clear();
    for (const quadro of estes) quadro(agora);
  });
const rolarAte = (parte: number) => {
  rolou = parte;
  passar();
};
const cena = () => document.querySelector<HTMLElement>('.ecossistema-cena');
const naVez = () =>
  [...document.querySelectorAll('[data-na-vez] h3')].map((nome) => nome.textContent);
const aVista = (seletor: string) =>
  [...document.querySelectorAll(seletor)].filter((elemento) => !elemento.closest('[data-fora]'))
    .length;
const estilo = (seletor: string) =>
  document.querySelector<HTMLElement>(seletor)?.style.transform ?? '';

async function viajar(trocar?: (paradas: Paradas) => Paradas): Promise<void> {
  const lugar = await abrir(trocar);
  act(() => montar(lugar));
  act(() => porNaTela(true));
  passar();
}

describe('ilha da viagem (R-37)', () => {
  it('assume o HTML do build sem trocar nada, e o React não acusa diferença', async () => {
    const lugar = await abrir();
    const antes = [...lugar.querySelectorAll('*')];
    const acusado = vi.spyOn(console, 'error');

    act(() => montar(lugar));

    expect([...lugar.querySelectorAll('*')]).toEqual(antes);
    expect(acusado).not.toHaveBeenCalled();
    expect(cena()?.dataset.viagem).toBe('sim');
  });

  it('a frase da vez, os discos e o título seguem a rolagem, nos dois sentidos', async () => {
    await viajar();

    for (const [parte, nome, discos, titulo] of [
      [0, 'Projeto fictício', 2, undefined],
      [0.6, 'Projeto com planejada', 1, 'fora'],
      [1, 'Outro projeto fictício', 3, undefined],
      [0.6, 'Projeto com planejada', 1, 'fora'],
      [0, 'Projeto fictício', 2, undefined],
    ] as const) {
      rolarAte(parte);

      expect(naVez(), `em ${parte}`).toEqual([nome]);
      expect(aVista('.ecossistema-disco'), `em ${parte}`).toBe(discos);
      expect(cena()?.dataset.titulo, `em ${parte}`).toBe(titulo);
    }
  });

  it('com três no caminho e o método no meio da lista, a viagem segue o caminho e acaba no método', async () => {
    const minimo = { projeto: 'projeto-minimo', frase: { pt: 'fecha.', en: 'closes.' } };
    await viajar(([primeira, segunda, metodo]) =>
      [primeira, metodo, segunda, minimo].filter((parada) => parada !== undefined),
    );

    const vistos = [0, 0.4, 0.73, 1].map((parte) => {
      rolarAte(parte);
      return [...naVez(), aVista('.ecossistema-disco'), aVista('.ecossistema-bot')];
    });
    expect(vistos).toEqual([
      ['Projeto fictício', 2, 1],
      ['Projeto com planejada', 2, 1],
      ['Projeto mínimo', 1, 0],
      ['Outro projeto fictício', 4, 4],
    ]);
  });

  it('sem o método, a viagem acaba no mapa inteiro, sem frase', async () => {
    await viajar((paradas) => paradas.filter(({ metodo }) => !metodo));
    rolarAte(1);

    expect(naVez()).toEqual([]);
    expect(aVista('.ecossistema-disco')).toBe(2);
    expect(estilo('.ecossistema-mapa')).toContain('scale');
  });

  it('a lista continua inteira para o leitor de tela', async () => {
    await viajar();
    rolarAte(0.6);

    const itens = [...document.querySelectorAll('.ecossistema-parada')];
    expect(itens).toHaveLength(3);
    expect(itens.some((item) => item.closest('[hidden], [aria-hidden], [inert]'))).toBe(false);
  });

  it('o bot que viaja vai com a rolagem e troca de cor na metade do caminho', async () => {
    await viajar();
    const cor = () =>
      document.querySelector('.ecossistema-bot-inicio [data-bot]')?.getAttribute('class');
    const [lugar, comeco] = [estilo('.ecossistema-bot-inicio'), cor()];

    passar(500);
    expect(estilo('.ecossistema-bot-inicio'), 'o tempo não o move').toBe(lugar);
    rolarAte(0.35);

    expect(estilo('.ecossistema-bot-inicio')).not.toBe(lugar);
    expect(cor()).not.toBe(comeco);
  });

  it('na última parada, o bot some atrás do disco a que chegou, sem pular para a ronda', async () => {
    await viajar();
    rolarAte(0.49);
    const chegada = estilo('.ecossistema-bot-inicio');
    rolarAte(0.55);

    expect(estilo('.ecossistema-bot-inicio')).toBe(chegada);
    rolarAte(1);
    expect(estilo('.ecossistema-bot-inicio')).not.toBe(chegada);
  });

  it('o disco dá o salto quando a câmera chega, e só com a seção à vista', async () => {
    const lugar = await abrir();
    act(() => montar(lugar));
    const chegou = () =>
      [...document.querySelectorAll('[data-chegou] .ecossistema-rotulo')].map((b) => b.textContent);
    expect(chegou()).toEqual([]);

    act(() => porNaTela(true));
    expect(chegou()).toEqual(['Projeto fictício']);
    rolarAte(0.6);
    expect(chegou()).toEqual(['Projeto com planejada']);
    rolarAte(1);
    expect(chegou()).toEqual([]);
  });

  it('fora da tela, para de pedir quadros', async () => {
    await viajar();
    expect(quadros.size, 'controle: à vista, pede').toBeGreaterThan(0);

    act(() => porNaTela(false));

    expect(quadros.size).toBe(0);
  });

  it('se a frase não caberia inteira, vale o estado parado, até a janela mudar', async () => {
    alturaDaFrase = 700;
    await viajar();

    expect(cena()?.dataset.viagem).toBe('nao');
    expect(naVez()).toEqual([]);
    expect(estilo('.ecossistema-mapa')).toBe('');

    alturaDaFrase = 200;
    act(() => window.dispatchEvent(new Event('resize')));
    expect(cena()?.dataset.viagem).toBe('sim');
  });

  it('a janela que encolhe com a seção fora da tela também a leva ao estado parado', async () => {
    await viajar();
    act(() => porNaTela(false));
    expect(cena()?.dataset.viagem, 'controle: antes, há viagem').toBe('sim');

    alturaDaFrase = 700;
    act(() => window.dispatchEvent(new Event('resize')));

    expect(cena()?.dataset.viagem).toBe('nao');
  });

  it('com o pedido de menos movimento, tudo volta ao lugar do CSS', async () => {
    await viajar();
    rolarAte(0.6);
    expect(estilo('.ecossistema-mapa')).toContain('scale');

    menosMovimento = true;
    avisarPreferencia();

    expect(cena()?.dataset.viagem).toBe('nao');
    expect(document.querySelectorAll('[data-fora], [data-na-vez], [data-titulo]')).toHaveLength(0);
    expect(estilo('.ecossistema-mapa') + estilo('.ecossistema-bot-inicio')).toBe('');
  });

  it('a pergunta que decide a viagem é a mesma no CSS, que guarda a altura dela', async () => {
    await viajar();
    const css = readFileSync('src/secoes/ecossistema/Ecossistema.css', 'utf8');
    const [pergunta] = [...consultas].filter((consulta) => consulta.includes('scripting'));

    expect(pergunta).toBeDefined();
    expect(css).toContain(`@media ${pergunta} {`);
    expect(css.split('scripting:')).toHaveLength(css.split(pergunta ?? '?').length);
  });
});
