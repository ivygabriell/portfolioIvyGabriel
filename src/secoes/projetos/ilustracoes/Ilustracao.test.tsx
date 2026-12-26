// Os quatro desenhos dos projetos, no HTML do build.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../../scripts/ler-html.mjs';
import { ILUSTRACOES } from '../../../conteudo/esquemas';
import { Ilustracao } from './Ilustracao';

const desenhar = (nome: (typeof ILUSTRACOES)[number]) =>
  lerHtml(renderToStaticMarkup(<Ilustracao nome={nome} />)).body;

describe('ilustrações dos projetos', () => {
  it.each(ILUSTRACOES)('%s é enfeite: o leitor de tela não a anuncia', (nome) => {
    const [raiz, ...outros] = desenhar(nome).children;

    expect(outros).toEqual([]);
    expect(raiz?.getAttribute('aria-hidden')).toBe('true');
    expect(raiz?.textContent).toBe('');
  });

  it('cada nome tem o próprio desenho', () => {
    const desenhos = ILUSTRACOES.map((nome) =>
      [...desenhar(nome).querySelectorAll('path')].map((traco) => traco.getAttribute('d')).join(),
    );

    expect(new Set(desenhos).size).toBe(4);
  });

  it.each(ILUSTRACOES)('%s não usa id, que se repetiria nas duas seções', (nome) => {
    expect(desenhar(nome).querySelectorAll('[id]')).toHaveLength(0);
  });
});
