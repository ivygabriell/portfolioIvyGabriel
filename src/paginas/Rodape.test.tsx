// O rodapé no HTML do build (R-06), sem rodar script: o que vale aqui vale também sem JavaScript.
// A decolagem está em src/secoes/rodape/Rodape.ilha.test.tsx, e o rodapé no navegador, em
// tests/tela/rodape.spec.ts.
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import type { Site } from '../conteudo/esquemas';
import { carregarConteudo } from '../conteudo/ler';
import type { Idioma } from '../idiomas/tipos';
import { Rodape } from './Rodape';

let site: Site;
beforeAll(async () => {
  const lido = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!lido.ok) throw new Error(lido.erros.join('\n'));
  site = lido.valor.site;
});

const abrir = (idioma: Idioma, contato: Partial<Site['contato']> = {}) =>
  lerHtml(
    renderToString(
      <Rodape idioma={idioma} topo={site.topo} contato={{ ...site.contato, ...contato }} />,
    ),
  );
const textos = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

describe('de quem é o site', () => {
  it('mostra só o nome e o título, sem o foco nem como o site foi feito', () => {
    expect(textos(abrir('pt'), 'footer p')).toEqual(['Pessoa Fictícia', 'Full Stack Developer']);
  });
});

describe('contato rápido', () => {
  it('e-mail, LinkedIn e GitHub levam aos endereços do conteúdo', () => {
    const links = [...abrir('pt').querySelectorAll('.rodape-contato a')];

    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['E-mail', 'mailto:contato@exemplo.test'],
      ['LinkedIn', 'https://exemplo.test/linkedin'],
      ['GitHub', 'https://exemplo.test/github'],
    ]);
  });

  it('sem os dois perfis, fica só o e-mail', () => {
    const pagina = abrir('pt', { linkedin: undefined, github: undefined });

    expect(textos(pagina, '.rodape-contato li')).toEqual(['E-mail']);
  });

  it.each([
    ['LinkedIn', { linkedin: undefined }, ['E-mail', 'GitHub']],
    ['GitHub', { github: undefined }, ['E-mail', 'LinkedIn']],
  ])('sem o %s, os outros continuam', (_perfil, contato, esperados) => {
    expect(textos(abrir('pt', contato), '.rodape-contato li')).toEqual(esperados);
  });

  // O desenho não tem rótulo à vista: o nome das listas é só para quem ouve.
  it('as duas listas dizem o que são ao leitor de tela', () => {
    const nomes = [...abrir('pt').querySelectorAll('ul')].map((lista) =>
      lista.getAttribute('aria-label'),
    );

    expect(nomes).toEqual(['Contato', 'Idioma']);
  });
});

describe('voltar ao topo', () => {
  it.each([
    ['pt', 'Voltar ao topo'],
    ['en', 'Back to top'],
  ] as const)('em %s, é uma âncora comum até o topo, com o texto como nome', (idioma, nome) => {
    const link = abrir(idioma).querySelector('a[href="#topo"]');

    expect(link?.textContent).toBe(nome);
    expect(link?.hasAttribute('aria-label')).toBe(false);
  });

  it('o bot fica dentro do link, laranja e parado, e o leitor de tela não o anuncia', () => {
    const link = abrir('pt').querySelector('a[href="#topo"]');
    const bots = [...(link?.querySelectorAll('[data-bot]') ?? [])];

    expect(bots.map((bot) => bot.getAttribute('aria-hidden'))).toEqual(['true']);
    expect(bots[0]?.classList.contains('bot-cor-topo')).toBe(true);
    expect(link?.getAttribute('data-pulando')).toBe('false');
  });
});
