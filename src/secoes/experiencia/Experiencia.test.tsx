// A seção de experiência no HTML do build (R-05, 3A), sem rodar script: o que vale aqui vale
// também sem JavaScript. O desenho é conferido no navegador, em tests/tela/experiencia.spec.ts, e a
// ordem dos registros, em src/conteudo/validar.test.ts.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it, vi } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Conteudo, Experiencia as Registro } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Experiencia } from './Experiencia';

/** O registro mais curto que o conteúdo aceita: sem período, vínculo nem empresa. */
const MINIMO: Registro = {
  id: 'minimo',
  papel: { pt: 'Pessoa de suporte', en: 'Support person' },
  area: 'suporte',
  descricao: { pt: 'Atendi chamados.', en: 'I handled tickets.' },
};

async function abrir(idioma: Idioma, experiencias: readonly Registro[]): Promise<Document> {
  const lido = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!lido.ok) throw new Error(lido.erros.join('\n'));
  const conteudo: Conteudo = { ...lido.valor, experiencias };
  const { prelude } = await prerenderToNodeStream(
    <Experiencia idioma={idioma} conteudo={conteudo} />,
  );
  return lerHtml(`<body>${await text(prelude)}</body>`);
}

const textos = (pagina: Document | Element, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

describe('registros (R-05)', () => {
  it('os registros são uma lista ordenada de artigos, com o cargo no h3, na ordem do conteúdo', async () => {
    const pagina = await abrir('pt', [
      { ...MINIMO, id: 'um', papel: { pt: 'Primeiro', en: 'First' } },
      { ...MINIMO, id: 'dois', papel: { pt: 'Segundo', en: 'Second' } },
    ]);

    expect(textos(pagina, 'ol > li > article h3')).toEqual(['Primeiro', 'Segundo']);
    expect(pagina.querySelectorAll('ol, ul')).toHaveLength(1);
  });

  it('cada artigo leva o nome do próprio cargo, para o leitor de tela', async () => {
    const pagina = await abrir('pt', [
      { ...MINIMO, id: 'um', papel: { pt: 'Primeiro', en: 'First' } },
      { ...MINIMO, id: 'dois', papel: { pt: 'Segundo', en: 'Second' } },
    ]);
    const nomes = [...pagina.querySelectorAll('article')].map(
      (artigo) => pagina.getElementById(artigo.getAttribute('aria-labelledby') ?? '')?.textContent,
    );

    expect(nomes).toEqual(['Primeiro', 'Segundo']);
  });

  it('o cargo igual nos dois idiomas é lido em inglês; o traduzido, no idioma da página', async () => {
    const pagina = await abrir('pt', [
      { ...MINIMO, id: 'um', papel: { pt: 'Sample Developer', en: 'Sample Developer' } },
      { ...MINIMO, id: 'dois' },
    ]);

    expect([...pagina.querySelectorAll('h3')].map((h3) => h3.getAttribute('lang'))).toEqual([
      'en',
      null,
    ]);
  });

  it.each([
    ['pt', ['Desenvolvimento', 'Suporte'], 'Atendi chamados.'],
    ['en', ['Development', 'Support'], 'I handled tickets.'],
  ] as const)(
    'em %s, o nível aparece em palavra (%j), com a descrição do idioma',
    async (idioma, niveis, descricao) => {
      const pagina = await abrir(idioma, [
        { ...MINIMO, id: 'dev', area: 'desenvolvimento' },
        MINIMO,
      ]);

      expect(textos(pagina, '[data-nivel]')).toEqual(niveis);
      expect(textos(pagina, 'article p').filter((texto) => texto === descricao)).toHaveLength(2);
    },
  );

  it('a forma do nível muda com a área, e é enfeite', async () => {
    const pagina = await abrir('pt', [{ ...MINIMO, id: 'dev', area: 'desenvolvimento' }, MINIMO]);
    const niveis = [...pagina.querySelectorAll('[data-nivel]')];

    expect(niveis.map((nivel) => nivel.getAttribute('data-nivel'))).toEqual([
      'desenvolvimento',
      'suporte',
    ]);
    expect(niveis.every((nivel) => nivel.querySelector('[aria-hidden="true"]'))).toBe(true);
  });

  it.each([
    ['pt', 'freelance', 'Freelance'],
    ['pt', 'clt', 'CLT'],
    ['en', 'freelance', 'Freelance'],
    ['en', 'clt', 'Employee'],
  ] as const)('em %s, o vínculo %s aparece como "%s"', async (idioma, vinculo, palavra) => {
    const pagina = await abrir(idioma, [{ ...MINIMO, vinculo }]);

    expect(textos(pagina, '.experiencia-vinculo')).toEqual([palavra]);
  });

  it('a empresa aparece quando o conteúdo traz', async () => {
    const pagina = await abrir('pt', [{ ...MINIMO, empresa: { nome: 'Empresa Fictícia' } }]);

    expect(textos(pagina, '.experiencia-empresa')).toEqual(['Empresa Fictícia']);
  });

  it('mostra como texto um conteúdo que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const pagina = await abrir('pt', [
      {
        ...MINIMO,
        papel: { pt: hostil, en: hostil },
        empresa: { nome: hostil },
        descricao: { pt: hostil, en: hostil },
      },
    ]);

    expect(textos(pagina, 'h3, .experiencia-empresa, .experiencia-descricao')).toEqual([
      hostil,
      hostil,
      hostil,
    ]);
    expect(pagina.querySelector('img')).toBeNull();
  });
});

describe('período (R-05)', () => {
  const periodo = async (idioma: Idioma, datas: Partial<Registro>) =>
    textos(await abrir(idioma, [{ ...MINIMO, ...datas }]), '.experiencia-periodo');

  it.each([
    ['pt', 'fevereiro de 2021 a dezembro de 2023'],
    ['en', 'February 2021 to December 2023'],
  ] as const)('em %s, com início e fim: "%s"', async (idioma, texto) => {
    expect(await periodo(idioma, { inicio: '2021-02', fim: '2023-12' })).toEqual([texto]);
  });

  it.each([
    ['pt', 'janeiro de 2024 – atual'],
    ['en', 'January 2024 to present'],
  ] as const)('em %s, sem o fim: "%s"', async (idioma, texto) => {
    expect(await periodo(idioma, { inicio: '2024-01' })).toEqual([texto]);
  });

  it.each([
    ['pt', 'atual'],
    ['en', 'present'],
  ] as const)('em %s, atual e sem data nenhuma: só "%s"', async (idioma, texto) => {
    expect(await periodo(idioma, { atual: true })).toEqual([texto]);
  });

  it('sem o início, o período some, mesmo com o fim', async () => {
    expect(await periodo('pt', { fim: '2023-12' })).toEqual([]);
    expect(await periodo('pt', {})).toEqual([]);
  });

  // O mês vem sem dia nem fuso: a leste ou a oeste de Greenwich, ele não pode voltar nem avançar.
  it.each(['America/Sao_Paulo', 'Asia/Tokyo'])(
    'com o build em %s, o mês é o mesmo',
    async (fuso) => {
      vi.stubEnv('TZ', fuso);
      try {
        expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(fuso);
        const pagina = await abrir('pt', [{ ...MINIMO, inicio: '2021-02', fim: '2023-12' }]);

        expect(textos(pagina, 'time')).toEqual(['fevereiro de 2021', 'dezembro de 2023']);
      } finally {
        vi.unstubAllEnvs();
      }
    },
  );

  it('cada mês fica num time, com a data que a máquina lê', async () => {
    const pagina = await abrir('pt', [{ ...MINIMO, inicio: '2021-02', fim: '2023-12' }]);
    const meses = [...pagina.querySelectorAll('time')].map((mes) => [
      mes.getAttribute('datetime'),
      mes.textContent,
    ]);

    expect(meses).toEqual([
      ['2021-02', 'fevereiro de 2021'],
      ['2023-12', 'dezembro de 2023'],
    ]);
  });
});

describe('o que falta não deixa buraco (R-05)', () => {
  // Os elementos do registro sem texto nenhum, fora o que é desenho.
  const vazios = (pagina: Document) =>
    [...pagina.querySelectorAll('article, article *')]
      .filter((parte) => !parte.closest('[aria-hidden="true"]') && !parte.textContent?.trim())
      .map((parte) => parte.className);

  it('sem período, vínculo e empresa, sobram o cargo, o nível e a descrição, sem caixa vazia', async () => {
    const pagina = await abrir('pt', [MINIMO]);

    expect(vazios(pagina)).toEqual([]);
    expect(textos(pagina, 'article h3, article p')).toEqual([
      'Pessoa de suporte',
      'Suporte',
      'Atendi chamados.',
    ]);
    expect(
      pagina.querySelector('.experiencia-periodo, .experiencia-vinculo, .experiencia-empresa'),
    ).toBeNull();
    // A caixa da empresa e do vínculo também some.
    expect(pagina.querySelector('.experiencia-dados')).toBeNull();
  });

  it.each([
    ['o período', { vinculo: 'clt', empresa: { nome: 'Empresa' } }, ['Empresa', 'CLT']],
    ['o vínculo', { inicio: '2024-01', empresa: { nome: 'Empresa' } }, ['Empresa']],
    ['a empresa', { inicio: '2024-01', vinculo: 'clt' }, ['CLT']],
  ] as const)('sem %s, só ele some', async (_caso, campos, dados) => {
    const pagina = await abrir('pt', [{ ...MINIMO, ...campos }]);

    expect(vazios(pagina)).toEqual([]);
    expect(textos(pagina, '.experiencia-dados > p')).toEqual(dados);
    expect(pagina.querySelectorAll('.experiencia-periodo')).toHaveLength(
      'inicio' in campos ? 1 : 0,
    );
  });

  it.each([1, 5])(
    'com %i registros, a lista tem todos e um selo só, no último',
    async (quantos) => {
      const registros = Array.from({ length: quantos }, (_, i) => ({ ...MINIMO, id: `item-${i}` }));

      const pagina = await abrir('pt', registros);

      expect(pagina.querySelectorAll('ol > li')).toHaveLength(quantos);
      expect(pagina.querySelectorAll('.experiencia-selo')).toHaveLength(1);
      // O círculo e o ✓ dentro dele.
      expect(pagina.querySelectorAll('li:last-child .experiencia-selo > *')).toHaveLength(2);
    },
  );
});

describe('impressora e papel (3A)', () => {
  it('a impressora, o eixo, o bot, o picote e o selo são enfeite, fora do leitor de tela', async () => {
    const pagina = await abrir('pt', [MINIMO]);
    const desenhos = [
      ...pagina.querySelectorAll(
        'svg, .experiencia-impressora, .experiencia-eixo, .experiencia-picote, .experiencia-selo',
      ),
    ];

    expect(desenhos.length).toBeGreaterThan(5);
    expect(desenhos.filter((desenho) => !desenho.closest('[aria-hidden="true"]'))).toEqual([]);
  });

  // Quem cria o contador e a barra é o JavaScript (design-system.md, 3A). O LED é desenho fixo.
  it('sem JavaScript, não há contador nem barra: o único texto da impressora é o rótulo da peça', async () => {
    const pagina = await abrir('pt', [MINIMO]);

    expect(textos(pagina, '.experiencia-impressora')).toEqual(['Logs']);
    expect(pagina.querySelectorAll('.experiencia-impressora > .experiencia-led')).toHaveLength(1);
    expect(pagina.body.textContent).not.toMatch(/\d+ de \d+/);
  });

  it('a impressora já sai ligada, com a peça Logs desenhada (R-36)', async () => {
    const pagina = await abrir('pt', [MINIMO]);

    expect(pagina.querySelector('.experiencia-impressora')?.getAttribute('data-estado')).toBe(
      'ligada',
    );
    expect(pagina.querySelectorAll('.experiencia-impressora svg.rolo')).toHaveLength(1);
  });

  it('nada na seção recebe o foco', async () => {
    const pagina = await abrir('pt', [MINIMO]);

    expect(pagina.querySelectorAll('a, button, input, summary, [tabindex]')).toHaveLength(0);
  });
});
