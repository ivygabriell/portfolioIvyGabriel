// A seção de experiência no HTML do build (R-05), sem rodar script: todas as portas abertas, e o que
// vale aqui vale também sem JavaScript. A troca de porta é conferida em Experiencia.ilha.test.tsx; o
// desenho, em tests/tela/experiencia.spec.ts; e a ordem, em src/conteudo/validar.test.ts.
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Experiencia as Registro } from '../../conteudo/esquemas';
import { carregarConteudo } from '../../conteudo/ler';
import type { Idioma } from '../../idiomas/tipos';
import { Experiencia } from './Experiencia';

/** O registro mais curto que o conteúdo aceita: sem período, vínculo nem empresa. */
const MINIMO: Registro = {
  id: 'minimo',
  papel: { pt: 'Pessoa de suporte', en: 'Support person' },
  area: 'suporte',
  itens: [{ pt: 'Atendi chamados.', en: 'I handled tickets.' }],
};
const EMPRESA = {
  nome: 'Empresa Fictícia',
  autorizacao: { data: '2026-01-15', forma: 'por e-mail' },
};

async function abrir(idioma: Idioma, experiencias?: readonly Registro[]): Promise<Document> {
  const lido = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!lido.ok) throw new Error(lido.erros.join('\n'));
  const conteudo = experiencias ? { ...lido.valor, experiencias } : lido.valor;
  const { prelude } = await prerenderToNodeStream(
    <Experiencia idioma={idioma} conteudo={conteudo} />,
  );
  return lerHtml(`<body>${await text(prelude)}</body>`);
}

const textos = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

describe('o que cada porta mostra (R-05)', () => {
  it.each([
    [
      'pt',
      ['Freelance', 'CLT'],
      ['Desenvolvedora fictícia desde janeiro de 2024', 'Suporte fictício 2021 a 2023'],
      'Exemplo de entrega 1',
    ],
    [
      'en',
      ['Freelance', 'Employee'],
      ['Sample developer since January 2024', 'Sample support role 2021 to 2023'],
      'Sample delivery 1',
    ],
  ] as const)(
    'em %s, o vínculo, o papel, o período e os itens aparecem na ordem do conteúdo',
    async (idioma, nomes, cargos, primeiroItem) => {
      const pagina = await abrir(idioma);

      expect(textos(pagina, 'article > div > h3')).toEqual(nomes);
      expect(textos(pagina, '.experiencia-cargo')).toEqual(cargos);
      expect(textos(pagina, 'article li')).toHaveLength(7);
      expect(textos(pagina, 'article li')[0]).toBe(primeiroItem);
    },
  );

  it('sem script, nenhum botão: todas as portas já estão abertas', async () => {
    const pagina = await abrir('pt');

    expect(pagina.querySelectorAll('article')).toHaveLength(2);
    expect(pagina.querySelectorAll('button, [aria-expanded], [hidden]')).toHaveLength(0);
  });

  it('com a empresa, ela é o nome da porta, e o vínculo passa para a linha do papel', async () => {
    const pagina = await abrir('pt', [{ ...MINIMO, empresa: EMPRESA, vinculo: 'clt' }]);

    expect(textos(pagina, 'h3')).toEqual(['Empresa Fictícia']);
    expect(textos(pagina, '.experiencia-cargo')).toEqual(['Pessoa de suporte · CLT']);
  });

  it('com a empresa e sem o vínculo, só ele some', async () => {
    const pagina = await abrir('pt', [{ ...MINIMO, empresa: EMPRESA, inicio: '2024-01' }]);

    expect(textos(pagina, '.experiencia-cargo')).toEqual([
      'Pessoa de suporte desde janeiro de 2024',
    ]);
  });

  it('sem empresa e sem vínculo, o papel é o nome da porta e não se repete', async () => {
    const pagina = await abrir('pt', [{ ...MINIMO, inicio: '2021-02', fim: '2023-12' }]);

    expect(textos(pagina, 'h3')).toEqual(['Pessoa de suporte']);
    expect(textos(pagina, '.experiencia-cargo')).toEqual(['2021 a 2023']);
  });

  it('só com o papel e os itens, a linha de baixo do nome não deixa buraco', async () => {
    const pagina = await abrir('pt', [MINIMO]);

    expect(textos(pagina, '.experiencia-cargo')).toEqual([]);
    expect(textos(pagina, 'li')).toEqual(['Atendi chamados.']);
  });

  it('o papel igual nos dois idiomas é lido em inglês; o traduzido, no idioma da página', async () => {
    const igual = { pt: 'Sample Developer', en: 'Sample Developer' };
    const pagina = await abrir('pt', [
      { ...MINIMO, id: 'igual', papel: igual, vinculo: 'freelance' },
      { ...MINIMO, id: 'traduzido', vinculo: 'clt' },
      { ...MINIMO, id: 'no-nome', papel: igual },
    ]);

    expect(textos(pagina, '[lang="en"]')).toEqual(['Sample Developer', 'Sample Developer']);
  });

  it('mostra como texto um conteúdo que parece HTML', async () => {
    const hostil = '<img src=x onerror=alert(1)>';
    const pagina = await abrir('pt', [
      {
        ...MINIMO,
        papel: { pt: hostil, en: 'x' },
        empresa: { ...EMPRESA, nome: hostil },
        itens: [{ pt: hostil, en: 'x' }],
      },
    ]);

    expect(textos(pagina, 'h3, .experiencia-cargo, li')).toEqual([hostil, hostil, hostil]);
    expect(pagina.querySelector('img')).toBeNull();
  });

  it('a autorização do nome da empresa não vai para a página', async () => {
    const pagina = await abrir('pt', [{ ...MINIMO, empresa: EMPRESA }]);

    const naPagina = [...pagina.querySelectorAll('*')].flatMap((elemento) =>
      [...elemento.attributes].map(({ value }) => value),
    );
    expect(textos(pagina, 'h3')).toEqual(['Empresa Fictícia']);
    expect(naPagina.join() + pagina.body.textContent).not.toMatch(/2026-01-15|por e-mail/);
  });
});

describe('período (R-05)', () => {
  const periodo = async (idioma: Idioma, datas: Partial<Registro>) =>
    textos(await abrir(idioma, [{ ...MINIMO, vinculo: 'clt', ...datas }]), '.experiencia-periodo');

  it('no mesmo ano, o ano aparece uma vez só', async () => {
    expect(await periodo('pt', { inicio: '2023-02', fim: '2023-11' })).toEqual(['2023']);
  });

  it.each([
    ['pt', 'atual'],
    ['en', 'current'],
  ] as const)('em %s, o trabalho atual sem data diz só "%s"', async (idioma, palavra) => {
    expect(await periodo(idioma, { atual: true })).toEqual([palavra]);
  });

  it('sem a data de início, o período some, mesmo com o fim', async () => {
    expect(await periodo('pt', { fim: '2023-12' })).toEqual([]);
  });
});

describe('frase da seção', () => {
  const frase = async (idioma: Idioma, experiencias: readonly Registro[]) =>
    textos(await abrir(idioma, experiencias), '.secao-frase');
  const ATUAL: Registro = { ...MINIMO, id: 'atual', atual: true };
  const DESDE: Registro = { ...MINIMO, id: 'desde', inicio: '2024-01' };

  it('uma experiência fica no singular', async () => {
    expect(await frase('pt', [ATUAL])).toEqual(['Um trabalho.']);
    expect(await frase('en', [ATUAL])).toEqual(['One job.']);
  });

  it('com todas atuais, diz que são ao mesmo tempo', async () => {
    expect(await frase('pt', [ATUAL, DESDE])).toEqual(['Dois trabalhos, ao mesmo tempo.']);
    expect(await frase('en', [ATUAL, DESDE])).toEqual(['Two jobs, at the same time.']);
  });

  it('com uma terminada ou sem data, diz só quantas são', async () => {
    expect(await frase('pt', [ATUAL, DESDE, MINIMO])).toEqual(['Três trabalhos.']);
    expect(await frase('en', [ATUAL, DESDE, MINIMO])).toEqual(['Three jobs.']);
  });
});

// O tamanho, o lugar e a cor vêm destas classes. Em tests/tela/experiencia.spec.ts elas são refeitas no
// HTML das fixtures, que só têm duas: aqui se confere que o componente dá as mesmas.
describe('arranjo e cor de cada porta', () => {
  const classes = async (quantas: number) => {
    const registros = Array.from({ length: quantas }, (_, i) => ({ ...MINIMO, id: `porta-${i}` }));
    const pagina = await abrir('pt', registros);
    return {
      arranjo: pagina.querySelector('.experiencia-portas')?.className,
      cores: [...pagina.querySelectorAll('article')].map(({ className }) => className),
    };
  };
  const [LARANJA, AZUL, VERDE] = ['topo', 'builder', 'revisao'].map(
    (cor) => `experiencia-porta experiencia-porta-${cor}`,
  );

  it('uma, duas e três ficam lado a lado no desktop, cada uma de uma cor', async () => {
    const lado = 'experiencia-portas experiencia-lado-a-lado experiencia-lado-a-lado';

    expect(await classes(1)).toEqual({ arranjo: `${lado}-1`, cores: [LARANJA] });
    expect(await classes(2)).toEqual({ arranjo: `${lado}-2`, cores: [LARANJA, AZUL] });
    expect(await classes(3)).toEqual({ arranjo: `${lado}-3`, cores: [LARANJA, AZUL, VERDE] });
  });

  it('quatro ficam uma sobre a outra, e as cores recomeçam', async () => {
    expect(await classes(4)).toEqual({
      arranjo: 'experiencia-portas',
      cores: [LARANJA, AZUL, VERDE, LARANJA],
    });
  });

  it.each([
    ['com 9 letras fica no tamanho cheio', 'NoveLetra', 'experiencia-nome'],
    ['com 10 fica com metade', 'DezLetrass', 'experiencia-nome experiencia-nome-comprido'],
  ])('o nome %s', async (_caso, nome, classe) => {
    const pagina = await abrir('pt', [{ ...MINIMO, empresa: { ...EMPRESA, nome } }]);

    expect(pagina.querySelector('h3')?.className).toBe(classe);
  });
});

describe('bot', () => {
  it('há um bot só, que o leitor de tela não anuncia', async () => {
    const pagina = await abrir('pt');

    expect(pagina.querySelectorAll('[data-bot]')).toHaveLength(1);
    expect(pagina.querySelectorAll('[aria-hidden="true"] [data-bot]')).toHaveLength(1);
  });
});
