// A seção de contato no HTML do build (R-06 e R-12), sem rodar script: o que vale aqui vale
// também sem JavaScript. A ilha é conferida em Contato.ilha.test.tsx, e a seção no navegador, em
// tests/tela/contato.spec.ts.
import { readFile } from 'node:fs/promises';
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Curriculo } from '../../conteudo/curriculo';
import type { Conteudo } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Contato } from './Contato';

let conteudo: Conteudo;
beforeAll(async () => {
  const lido = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!lido.ok) throw new Error(lido.erros.join('\n'));
  conteudo = lido.valor;
});

const comContato = (contato: Partial<Conteudo['site']['contato']>): Conteudo => ({
  ...conteudo,
  site: { ...conteudo.site, contato: { ...conteudo.site.contato, ...contato } },
});

const abrir = (idioma: Idioma, dados: Conteudo, curriculo?: Curriculo) =>
  lerHtml(renderToString(<Contato idioma={idioma} conteudo={dados} curriculo={curriculo} />));

const links = (pagina: Document) =>
  [...pagina.querySelectorAll('a')].map((link) => [link.textContent, link.getAttribute('href')]);

describe('destinos (R-06)', () => {
  it('o e-mail em texto abre o mailto:, e LinkedIn e GitHub levam aos endereços do conteúdo', () => {
    expect(links(abrir('pt', conteudo))).toEqual([
      ['contato@exemplo.test', 'mailto:contato@exemplo.test'],
      ['LinkedIn', 'https://exemplo.test/linkedin'],
      ['GitHub', 'https://exemplo.test/github'],
    ]);
  });

  it.each([
    ['linkedin', ['contato@exemplo.test', 'GitHub']],
    ['github', ['contato@exemplo.test', 'LinkedIn']],
  ])('sem o %s, só aquele link some', (campo, restantes) => {
    const pagina = abrir('pt', comContato({ [campo]: undefined }));

    expect(links(pagina).map(([texto]) => texto)).toEqual(restantes);
  });

  it('sem os perfis e sem o currículo, sobra só o e-mail', () => {
    const pagina = abrir('pt', comContato({ linkedin: undefined, github: undefined }));

    expect(links(pagina).map(([texto]) => texto)).toEqual(['contato@exemplo.test']);
  });
});

describe('o rosto parado', () => {
  it.each([
    ['pt', 'Contato', 'Vamos conversar sobre uma vaga?'],
    ['en', 'Contact', 'Shall we talk about a role?'],
  ] as const)('em %s, o título vem antes da frase', (idioma, titulo, frase) => {
    const secao = abrir(idioma, conteudo).querySelector('section');

    expect(secao?.querySelector('h2')?.textContent).toBe(titulo);
    expect(secao?.querySelector('h2 + p')?.textContent).toBe(frase);
  });

  it('os olhos são enfeite: o leitor de tela não os anuncia', () => {
    const olhos = abrir('pt', conteudo).querySelector('[data-bot]');

    expect(olhos?.getAttribute('aria-hidden')).toBe('true');
  });

  it('o copiar, que só funciona com JavaScript, não está no HTML', () => {
    const pagina = abrir('pt', conteudo);

    expect(pagina.querySelector('button')).toBeNull();
    expect(pagina.body.textContent).not.toContain('Copiar');
  });
});

// O tamanho do e-mail sai do número de letras (design-system.md, "Conteúdo de outro tamanho"): o
// build o escreve em dois algarismos, e o Contato.css faz a conta.
describe('o número de letras do e-mail', () => {
  it.each([
    ['a@b.test', '0', '8'],
    ['contato@exemplo.test', '2', '0'],
    ['uma.pessoa.de.nome.comprido@exemplo.test', '4', '0'],
  ])('%s tem %s dezenas e %s unidades', (email, dezenas, unidades) => {
    const link = abrir('pt', comContato({ email })).querySelector<HTMLElement>('#contato-email');

    expect(link?.dataset.dezenas).toBe(dezenas);
    expect(link?.dataset.unidades).toBe(unidades);
  });

  it('com mais de 99 letras, vale a menor letra que a conta dá', () => {
    const email = `${'a'.repeat(100)}@exemplo.test`;
    const link = abrir('pt', comContato({ email })).querySelector<HTMLElement>('#contato-email');

    expect(link?.dataset.dezenas).toBe('9');
    expect(link?.dataset.unidades).toBe('9');
  });

  it('o CSS sabe ler cada um dos dez algarismos, nos dois lugares', async () => {
    const css = await readFile('src/secoes/contato/Contato.css', 'utf8');

    for (const lugar of ['dezenas', 'unidades'])
      for (let algarismo = 0; algarismo <= 9; algarismo += 1)
        expect(css).toMatch(
          new RegExp(`\\[data-${lugar}='${algarismo}'\\] \\{\\s*--${lugar}: ${algarismo};`),
        );
  });
});

describe('currículo (R-12)', () => {
  it.each([
    ['pt', 'Currículo (PDF)'],
    ['en', 'Résumé (PDF)'],
  ] as const)('em %s, com o PDF, o botão baixa o arquivo', (idioma, texto) => {
    const curriculo = { endereco: `/curriculo/${idioma}.pdf`, arquivo: 'nome-legivel' };

    const botao = abrir(idioma, conteudo, curriculo).querySelector('a[download]');

    expect(botao?.textContent).toBe(texto);
    expect(botao?.getAttribute('href')).toBe(curriculo.endereco);
    expect(botao?.getAttribute('download')).toBe('nome-legivel');
  });

  it('sem o PDF, a opção some', () => {
    expect(abrir('pt', conteudo).querySelector('a[download]')).toBeNull();
  });
});
