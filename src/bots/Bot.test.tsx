import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { Bot, CORES, Olhos, TAMANHOS } from './Bot';
import { caminhoDoOlho } from './olhos';

const css = readFileSync('src/bots/Bot.css', 'utf8');
const abrir = (elemento: React.JSX.Element) =>
  lerHtml(renderToStaticMarkup(elemento)).querySelector('svg');

describe('bot (R-38)', () => {
  it('é um enfeite: sem nome, sem foco e fora do leitor de tela', () => {
    const bot = abrir(<Bot cor="lead" tamanho="topo" />);

    expect(bot?.getAttribute('aria-hidden')).toBe('true');
    expect(bot?.querySelectorAll('title, text, a, button, [tabindex]')).toHaveLength(0);
  });

  it('no HTML do build, está parado, com os dois olhos para a frente', () => {
    const olhos = [...(abrir(<Bot cor="lead" tamanho="topo" />)?.querySelectorAll('path') ?? [])];

    expect(olhos.map((olho) => olho.getAttribute('d'))).toEqual([
      caminhoDoOlho(-1),
      caminhoDoOlho(1),
    ]);
  });

  it('a cor e o tamanho são classes, sem estilo em linha', () => {
    const bot = abrir(<Bot cor="builder" tamanho="rodape" />);

    expect(bot?.getAttribute('class')).toBe('bot bot-cor-builder bot-tamanho-rodape');
    expect(bot?.parentElement?.querySelectorAll('[style]')).toHaveLength(0);
  });

  // A página não encontrada e a imagem de prévia não têm quem mova os olhos: já saem do build virados.
  it('com um olhar, já sai do build virado para lá', () => {
    const olhar = { giro: -0.3, inclinacao: -0.1 };
    const bot = abrir(<Bot cor="topo" tamanho="topo" olhar={olhar} />);
    const olhos = [...(bot?.querySelectorAll('path') ?? [])];

    expect(olhos.map((olho) => olho.getAttribute('d'))).toEqual([
      caminhoDoOlho(-1, olhar),
      caminhoDoOlho(1, olhar),
    ]);
    expect(caminhoDoOlho(1, olhar)).not.toBe(caminhoDoOlho(1));
  });

  it('sem tamanho, ocupa a largura de quem o contém, como só os olhos', () => {
    const bot = abrir(<Bot cor="topo" />);

    expect(bot?.getAttribute('class')).toBe('bot bot-cor-topo');
    expect(css).toMatch(/\.bot \{[^}]*width: var\(--lado, 100%\)/);
  });

  it('só os olhos: o rosto do contato não tem corpo', () => {
    const olhos = abrir(<Olhos cor="designer" />);

    expect(olhos?.querySelector('circle')).toBeNull();
    expect(olhos?.querySelectorAll('path')).toHaveLength(2);
    expect(olhos?.getAttribute('class')).toBe('bot bot-cor-designer');
  });

  // Uma cor ou um tamanho sem regra passaria calado: o bot ficaria preto, ou do tamanho da tela.
  it.each(CORES)('a cor %s tem a regra dela, com a do olho', (cor) => {
    expect(css).toMatch(new RegExp(`\\.bot-cor-${cor}[\\s,{][^}]*--corpo:[^}]*--olho:`));
  });

  it.each(TAMANHOS)('o tamanho %s tem a medida do celular e a do desktop', (tamanho) => {
    const medidas = [...css.matchAll(new RegExp(`\\.bot-tamanho-${tamanho} \\{[^}]*--lado:`, 'g'))];

    expect(medidas).toHaveLength(2);
    const [celular, desktop] = medidas.map(({ index }) => index);
    const quebra = css.indexOf('@media (width >= 1000px)');
    expect(celular).toBeLessThan(quebra);
    expect(desktop).toBeGreaterThan(quebra);
  });
});
