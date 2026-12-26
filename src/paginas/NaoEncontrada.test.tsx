// A página não encontrada no HTML do build (R-30): o 404 desenhado, com o bot no lugar do zero, e o
// que se lê no lugar dele. Os links com e sem projetos estão em Inicio.test.tsx; o desenho no
// navegador, em tests/tela/nao-encontrada.spec.ts.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { caminhoDoOlho } from '../bots/olhos';
import { NaoEncontrada } from './NaoEncontrada';

const abrir = () =>
  lerHtml(
    renderToStaticMarkup(<NaoEncontrada idioma="pt" nome="Pessoa Fictícia" temProjetos={true} />),
  );

describe('página não encontrada (R-30)', () => {
  it('o 404 é um desenho: dois quatros com o bot laranja no meio, fora do leitor de tela', () => {
    const desenho = abrir().querySelector('main > [aria-hidden="true"]');

    expect(desenho?.textContent).toBe('44');
    expect(
      [...(desenho?.children ?? [])].map((parte) => parte.querySelectorAll('svg').length),
    ).toEqual([0, 1, 0]);
    expect(desenho?.querySelector('svg')?.classList).toContain('bot-cor-topo');
  });

  it('o bot sai do build olhando para o texto, que fica embaixo e à esquerda', () => {
    const olhos = [...abrir().querySelectorAll('main svg path')];
    const paraOTexto = { giro: -0.16, inclinacao: -0.34 };

    expect(olhos.map((olho) => olho.getAttribute('d'))).toEqual([
      caminhoDoOlho(-1, paraOTexto),
      caminhoDoOlho(1, paraOTexto),
    ]);
  });

  it('o único título é a frase', () => {
    const titulos = [...abrir().querySelectorAll('h1, h2, h3')];

    expect(titulos.map(({ tagName, textContent }) => [tagName, textContent])).toEqual([
      ['H1', 'Esta página não existe.'],
    ]);
  });

  it('em cima, só a marca, que leva ao início, e o idioma: não há menu', () => {
    const cabecalho = abrir().querySelector('header');

    expect(
      [...(cabecalho?.querySelectorAll('a') ?? [])].map((a) => a.getAttribute('href')),
    ).toEqual(['/pt/', '/pt/', '/en/']);
    expect(
      [...(cabecalho?.querySelectorAll('nav') ?? [])].map((nav) => nav.getAttribute('aria-label')),
    ).toEqual(['Idioma']);
  });
});
