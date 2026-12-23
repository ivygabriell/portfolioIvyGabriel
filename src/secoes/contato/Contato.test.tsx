// A seção de contato no HTML do build (R-06 e R-12), sem rodar script: o que vale aqui vale
// também sem JavaScript. A ilha é conferida em src/ilhas/ilhas.test.tsx, e o desenho no navegador,
// em tests/tela/contato.spec.ts.
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Curriculo } from '../../conteudo/curriculo';
import type { Conteudo } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Contato, PecaDeContato } from './Contato';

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

  it('sem os dois perfis, não sobra uma lista vazia', () => {
    const pagina = abrir('pt', comContato({ linkedin: undefined, github: undefined }));

    expect(pagina.querySelector('ul')).toBeNull();
  });
});

describe('currículo (R-12)', () => {
  it.each([
    ['pt', 'Currículo (PDF)'],
    ['en', 'Résumé (PDF)'],
  ] as const)('em %s, com o PDF, o botão baixa o arquivo', (idioma, texto) => {
    const curriculo = { endereco: `/curriculo/${idioma}.pdf`, arquivo: 'nome-legivel' };

    const botao = abrir(idioma, conteudo, curriculo).querySelector('.botao-principal');

    expect(botao?.textContent).toBe(texto);
    expect(botao?.getAttribute('href')).toBe(curriculo.endereco);
    expect(botao?.getAttribute('download')).toBe('nome-legivel');
  });

  it('sem o PDF, não há botão', () => {
    expect(abrir('pt', conteudo).querySelector('.botao')).toBeNull();
  });
});

describe('peça da seção (R-36)', () => {
  it.each([
    ['pt', 'Requisição HTTP: o pagamento viaja e volta com o status', 'Sistema completo'],
    ['en', 'HTTP request: the payment travels and comes back with the status', 'System complete'],
  ] as const)('em %s, a peça sai ligada, com o nome do idioma', (idioma, nome, completo) => {
    const pagina = lerHtml(renderToString(<PecaDeContato idioma={idioma} />));
    const peca = pagina.querySelector('svg[role="img"]');

    expect(pagina.getElementById(peca?.getAttribute('aria-labelledby') ?? '')?.textContent).toBe(
      nome,
    );
    expect(peca?.getAttribute('data-estado')).toBe('ligada');
    expect(pagina.querySelector('p')?.textContent).toBe(completo);
  });
});
