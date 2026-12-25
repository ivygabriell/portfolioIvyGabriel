// O topo do início (R-01 e R-12), no HTML gerado: o nome no h1, o título com a frase, o nível, o
// prompt e os atalhos que somem quando faltam. O que se mexe está em Topo.ilha.test.tsx, e o
// desenho e a dobra, em tests/tela/topo.spec.ts.
import { text } from 'node:stream/consumers';
import type { ReactNode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Site } from '../../conteudo/esquemas';
import { Topo } from './Topo';

const NOS_DOIS = (texto: string) => ({ pt: texto, en: texto });

const TOPO: Site['topo'] = {
  nome: 'Pessoa Fictícia',
  titulo: NOS_DOIS('Full Stack Developer'),
  nivel: { pt: 'júnior', en: 'junior' },
  modalidade: { pt: 'remoto ou híbrido', en: 'remote or hybrid' },
  frase: { pt: 'com foco em sistemas financeiros.', en: 'focused on financial systems.' },
  foco: { pt: 'sistemas financeiros', en: 'financial systems' },
  tecnologias: ['Linguagem A', 'Biblioteca B'],
  prompt: { pt: 'construo com A e B', en: 'building with A and B' },
};

const CONTATO: Site['contato'] = {
  email: 'contato@exemplo.test',
  linkedin: 'https://exemplo.test/linkedin',
  github: 'https://exemplo.test/github',
};

async function abrir(pagina: ReactNode): Promise<Document> {
  const { prelude } = await prerenderToNodeStream(pagina);
  return lerHtml(`<body>${await text(prelude)}</body>`);
}

const textosDe = (pagina: Document, seletor: string) =>
  [...pagina.querySelectorAll(seletor)].map((elemento) => elemento.textContent);

/** O texto que o leitor de tela recebe: sem o que é aria-hidden. */
function textoLido(elemento: Element | null): string | undefined {
  const copia = elemento?.cloneNode(true) as Element | undefined;
  for (const enfeite of copia?.querySelectorAll('[aria-hidden="true"]') ?? []) enfeite.remove();
  return copia?.textContent.replace(/\s+/g, ' ').trim();
}

describe('nome', () => {
  it('é o h1, com a âncora #topo, e aceita o foco sem entrar na ordem do Tab', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const h1 = pagina.querySelector('h1');
    expect(h1?.id).toBe('topo');
    expect(h1?.getAttribute('tabindex')).toBe('-1');
  });

  it('é lido inteiro, uma vez só: as letras soltas são desenho', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    expect(pagina.querySelector('h1')?.textContent).toBe('Pessoa Fictícia');
    expect(textoLido(pagina.querySelector('.topo-nome'))).toBe('Pessoa Fictícia');
    expect(pagina.querySelectorAll('.topo-nome .topo-letra').length).toBeGreaterThan(0);
  });

  it('o primeiro nome vai na primeira linha e o resto na segunda, letra por letra', async () => {
    const topo = { ...TOPO, nome: 'Ana de Exemplo' };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    const linhas = [...pagina.querySelectorAll('.topo-cheio .topo-linha')];
    expect(linhas.map((linha) => linha.textContent)).toEqual(['Ana', 'de\u00a0Exemplo']);
    expect(linhas[0]?.children).toHaveLength(3);
    expect(pagina.querySelector('h1')?.textContent).toBe('Ana de Exemplo');
  });

  // O CSS escolhe a letra que cabe pela quantidade delas: a menor das faixas que serve.
  it.each([
    ['Ivo', '3'],
    ['Davi', '5'],
    ['Maria', '5'],
    ['Helena', '7'],
    ['Guilhermina', '12'],
    ['Maximilianaaa', '15'],
    ['Wolfeschlegelsteinha', '20'],
    ['Wolfeschlegelsteinhau', '30'],
  ])('a linha %s cabe na faixa de %s letras', async (nome, faixa) => {
    const pagina = await abrir(<Topo idioma="pt" topo={{ ...TOPO, nome }} contato={CONTATO} />);

    expect(pagina.querySelector('.topo-cheio .topo-linha')?.getAttribute('data-cabem')).toBe(faixa);
  });

  it('a letra com o acento separado continua uma letra só', async () => {
    const topo = { ...TOPO, nome: 'Jose\u0301 Teste' };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    expect(textosDe(pagina, '.topo-cheio .topo-linha-1 .topo-letra')).toEqual(['J', 'o', 's', 'é']);
  });

  it('um nome de uma palavra só não deixa uma linha vazia', async () => {
    const topo = { ...TOPO, nome: 'Fictícia' };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    expect(textosDe(pagina, '.topo-cheio .topo-linha')).toEqual(['Fictícia']);
  });

  it('mostra como texto um nome que parece HTML', async () => {
    const topo = { ...TOPO, nome: '<img src=x onerror=alert(1)>' };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    expect(pagina.querySelector('h1')?.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(pagina.querySelector('img')).toBeNull();
  });
});

describe('nível e tecnologias', () => {
  it.each([
    ['pt', 'júnior Linguagem A Biblioteca B'],
    ['en', 'junior Linguagem A Biblioteca B'],
  ] as const)('em %s, numa linha só, com as barras fora da leitura', async (idioma, linha) => {
    const pagina = await abrir(<Topo idioma={idioma} topo={TOPO} contato={CONTATO} />);

    const nivel = pagina.querySelector('.topo-nivel');
    expect(textoLido(nivel)).toBe(linha);
    expect(nivel?.textContent.match(/\//g)).toHaveLength(2);
  });

  it('sem tecnologias no conteúdo, fica só o nível, sem barra', async () => {
    const topo = { ...TOPO, tecnologias: undefined };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    expect(textosDe(pagina, '.topo-nivel')).toEqual(['júnior']);
  });

  it('a modalidade fica no cabeçalho, e não no topo', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    expect(pagina.body.textContent).not.toContain('remoto ou híbrido');
  });
});

describe('título e frase', () => {
  it.each([
    ['pt', 'Full Stack Developer com foco em sistemas financeiros.'],
    ['en', 'Full Stack Developer focused on financial systems.'],
  ] as const)('em %s, a frase continua o título, no mesmo parágrafo', async (idioma, texto) => {
    const pagina = await abrir(<Topo idioma={idioma} topo={TOPO} contato={CONTATO} />);

    expect(textosDe(pagina, '.topo-frase')).toEqual([texto]);
    expect(pagina.querySelector('.topo-foco')).toBeNull();
  });

  it('o título igual nos dois idiomas é inglês também em /pt/ (WCAG 3.1.2)', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const titulo = pagina.querySelector('.topo-titulo');
    expect(titulo?.textContent).toBe('Full Stack Developer');
    expect(titulo?.getAttribute('lang')).toBe('en');
  });

  it('o título diferente nos dois idiomas fica no idioma da página', async () => {
    const topo = { ...TOPO, titulo: { pt: 'Pessoa dev', en: 'Developer' } };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    const titulo = pagina.querySelector('.topo-titulo');
    expect(titulo?.textContent).toBe('Pessoa dev');
    expect(titulo?.hasAttribute('lang')).toBe(false);
  });

  it.each([
    ['pt', 'foco em sistemas financeiros'],
    ['en', 'focused on financial systems'],
  ] as const)('em %s, o foco que falta na frase vai numa linha curta', async (idioma, linha) => {
    const topo = { ...TOPO, frase: { pt: 'e uma frase sem ele.', en: 'and one without it.' } };

    const pagina = await abrir(<Topo idioma={idioma} topo={topo} contato={CONTATO} />);

    expect(textosDe(pagina, '.topo-foco')).toEqual([linha]);
  });
});

describe('prompt', () => {
  it.each([
    ['pt', 'construo com A e B'],
    ['en', 'building with A and B'],
  ] as const)('em %s, é lido inteiro, sem o sinal nem o cursor', async (idioma, texto) => {
    const pagina = await abrir(<Topo idioma={idioma} topo={TOPO} contato={CONTATO} />);

    expect(textoLido(pagina.querySelector('.topo-prompt'))).toBe(texto);
    // Parado, o desenho também mostra o texto todo.
    expect(textosDe(pagina, '.topo-digitado')).toEqual([texto]);
  });

  it('sem o prompt no conteúdo, a linha some', async () => {
    const topo = { ...TOPO, prompt: undefined };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    expect(pagina.querySelector('.topo-prompt')).toBeNull();
  });
});

describe('desenho', () => {
  it('três bots em volta do retrato e um no nome, todos fora da leitura e do foco', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const bots = [...pagina.querySelectorAll('[data-bot]')];
    expect(bots).toHaveLength(4);
    expect(bots.every((bot) => bot.closest('[aria-hidden="true"]'))).toBe(true);
    expect(pagina.querySelectorAll('button, [role="button"]')).toHaveLength(0);
  });

  it.each([
    ['pt', 'avatar a\u00a0definir'],
    ['en', 'avatar to\u00a0be\u00a0defined'],
  ] as const)('em %s, o lugar do retrato diz que falta, sem ser lido', async (idioma, texto) => {
    const pagina = await abrir(<Topo idioma={idioma} topo={TOPO} contato={CONTATO} />);

    const retrato = pagina.querySelector('.topo-retrato');
    expect(retrato?.textContent).toBe(texto);
    expect(textoLido(pagina.querySelector('.topo'))).not.toContain(texto);
  });

  it.each([
    ['pt', 'Foto de Pessoa Fictícia'],
    ['en', 'Photo of Pessoa Fictícia'],
  ] as const)('em %s, com a foto, ela é lida e o marcador some', async (idioma, alt) => {
    const pagina = await abrir(
      <Topo idioma={idioma} topo={TOPO} contato={CONTATO} retrato="/midia/retrato.webp" />,
    );

    const foto = pagina.querySelector('.topo-retrato img');
    expect(foto?.getAttribute('alt')).toBe(alt);
    expect(foto?.closest('[aria-hidden="true"]')).toBeNull();
    expect(pagina.querySelector('.topo-retrato')?.textContent).toBe('');
  });

  it('a foto vem com as medidas e com pressa, e não espera a rolagem', async () => {
    const pagina = await abrir(
      <Topo idioma="pt" topo={TOPO} contato={CONTATO} retrato="/midia/retrato.webp" />,
    );

    const foto = pagina.querySelector('.topo-retrato img');
    expect(foto?.getAttribute('src')).toBe('/midia/retrato.webp');
    expect(foto?.getAttribute('width')).toBe('800');
    expect(foto?.getAttribute('height')).toBe('800');
    expect(foto?.getAttribute('fetchpriority')).toBe('high');
    expect(foto?.hasAttribute('loading')).toBe(false);
  });

  it('a ilha recebe a foto que o build escreveu', async () => {
    const pagina = await abrir(
      <Topo idioma="pt" topo={TOPO} contato={CONTATO} retrato="/midia/retrato.webp" />,
    );

    const lugar = pagina.querySelector<HTMLElement>('[data-ilha="topo"]');
    expect(JSON.parse(lugar?.dataset.propriedades ?? '')).toMatchObject({
      foto: { endereco: '/midia/retrato.webp', alt: 'Foto de Pessoa Fictícia' },
    });
  });

  it('no celular, a ordem é nome, retrato, prompt e apresentação', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const partes = pagina.querySelectorAll(
      '.topo-nome, .topo-volta, .topo-prompt, .topo-apresentacao',
    );
    expect([...partes].map((parte) => parte.className)).toEqual([
      'topo-nome',
      'topo-volta',
      'topo-prompt',
      'topo-apresentacao',
    ]);
  });

  it('o que vai para a ilha é só o do desenho: nem e-mail, nem links', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const lugar = pagina.querySelector<HTMLElement>('[data-ilha="topo"]');
    expect(JSON.parse(lugar?.dataset.propriedades ?? '')).toEqual({
      nome: 'Pessoa Fictícia',
      titulo: 'Full Stack Developer',
      prompt: 'construo com A e B',
      avatar: 'avatar a\u00a0definir',
    });
  });
});

describe('atalhos (R-01 e R-12)', () => {
  it.each([
    ['pt', '/curriculo/pt.pdf', 'Currículo (PDF)'],
    ['en', '/curriculo/en.pdf', 'Résumé (PDF)'],
  ] as const)('em %s, com o PDF, o currículo é o único botão', async (idioma, pdf, texto) => {
    const pagina = await abrir(
      <Topo
        idioma={idioma}
        topo={TOPO}
        contato={CONTATO}
        curriculo={{ endereco: pdf, arquivo: 'nome-legivel' }}
      />,
    );

    const curriculo = pagina.querySelector('.botao');
    expect(textosDe(pagina, '.botao')).toEqual([texto]);
    expect(curriculo?.getAttribute('href')).toBe(pdf);
    expect(curriculo?.getAttribute('download')).toBe('nome-legivel');
    expect(curriculo?.className).toBe('botao botao-principal topo-curriculo');
  });

  it('sem o PDF, o botão some, e nada entra no lugar', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    expect(textosDe(pagina, 'a')).toEqual(['LinkedIn', 'GitHub']);
  });

  it('LinkedIn e GitHub, nesta ordem, abrem na mesma aba e sem a seta, como na captura', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const links = [...pagina.querySelectorAll('.topo-links a')];
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['LinkedIn', 'https://exemplo.test/linkedin'],
      ['GitHub', 'https://exemplo.test/github'],
    ]);
    expect(links.every((link) => link.matches(':not([target], .link-externo)'))).toBe(true);
  });

  it.each([
    ['github', ['LinkedIn']],
    ['linkedin', ['GitHub']],
  ])('sem o %s, só aquele atalho some', async (campo, links) => {
    const contato = { ...CONTATO, [campo]: undefined };

    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={contato} />);

    expect(textosDe(pagina, '.topo-links a')).toEqual(links);
  });

  it('sem os dois, a lista some, e não fica vazia', async () => {
    const contato = { email: CONTATO.email };

    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={contato} />);

    expect(pagina.querySelector('.topo-links')).toBeNull();
  });
});
