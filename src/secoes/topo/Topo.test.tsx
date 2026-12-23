// O topo do início (R-01 e R-12), no HTML gerado: o nome no h1, o título, o nível e a
// modalidade, a frase com o foco, os atalhos que somem quando faltam e os desenhos, que são
// enfeite, menos a peça Tela, que tem nome (R4). A tela, a dobra e o movimento estão em
// tests/tela/topo.spec.ts.
import { text } from 'node:stream/consumers';
import type { ReactNode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../../scripts/ler-html.mjs';
import type { Site } from '../../conteudo/esquemas';
import { escalaDoNome } from './escala';
import { Topo } from './Topo';

const NOS_DOIS = (texto: string) => ({ pt: texto, en: texto });

const TOPO: Site['topo'] = {
  nome: 'Pessoa Fictícia',
  titulo: NOS_DOIS('Full Stack Developer'),
  nivel: { pt: 'júnior', en: 'junior' },
  modalidade: { pt: 'remoto ou híbrido', en: 'remote or hybrid' },
  frase: {
    pt: 'Foco em sistemas financeiros: pagamentos, risco e banco.',
    en: 'Focused on financial systems: payments, risk and banking.',
  },
  foco: { pt: 'sistemas financeiros', en: 'financial systems' },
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

describe('nome', () => {
  it('é o h1, com a âncora #topo, e aceita o foco sem entrar na ordem do Tab', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const h1 = pagina.querySelector('h1');
    expect(h1?.id).toBe('topo');
    expect(h1?.getAttribute('tabindex')).toBe('-1');
  });

  it('tem o nome inteiro como texto e como nome para o leitor de tela, com as letras separadas', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const h1 = pagina.querySelector('h1');
    expect(h1?.textContent).toBe('Pessoa Fictícia');
    expect(h1?.getAttribute('aria-label')).toBe('Pessoa Fictícia');
    expect(h1?.querySelectorAll('.topo-letra')).toHaveLength(14);
  });

  it('guarda os espaços de um nome com mais de duas palavras', async () => {
    const topo = { ...TOPO, nome: 'Nome de Exemplo' };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    expect(pagina.querySelector('h1')?.textContent).toBe('Nome de Exemplo');
  });

  it('um nome de uma palavra só fica numa linha, com o mesmo texto e o mesmo nome', async () => {
    const topo = { ...TOPO, nome: 'Ana' };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    const h1 = pagina.querySelector('h1');
    expect(h1?.textContent).toBe('Ana');
    expect(h1?.getAttribute('aria-label')).toBe('Ana');
    expect(h1?.querySelectorAll('.topo-linha')).toHaveLength(1);
  });

  it('um acento separado da letra fica na mesma caixa que ela', async () => {
    const topo = { ...TOPO, nome: 'Zoé Lía'.normalize('NFD') };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    const letras = [...pagina.querySelectorAll('.topo-letra')].map((letra) => letra.textContent);
    expect(letras).toEqual([...'ZoéLía']);
  });

  it('mostra como texto um nome que parece HTML', async () => {
    const topo = { ...TOPO, nome: '<img src=x onerror=alert(1)>' };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    expect(pagina.querySelector('h1')?.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(pagina.querySelector('img')).toBeNull();
  });
});

describe('escala do nome', () => {
  // As mesmas escalas estão no tests/tela/topo.spec.ts, que confere na tela que o nome cabe.
  it('um nome do tamanho do real fica na regra do desenho', () => {
    expect(escalaDoNome('Ivo Gabriel')).toEqual({ celular: 100, desktop: 100 });
  });

  it('o nome das fixtures cabe inteiro no celular e diminui numa linha só', () => {
    expect(escalaDoNome('Pessoa Fictícia')).toEqual({ celular: 100, desktop: 70 });
  });

  // Um pouco acima do que cabe em 100%: 3467 de 3420 milésimos no celular, 4995 de 4978 numa linha.
  it('um nome logo acima do que cabe já diminui', () => {
    expect(escalaDoNome('Ruy Chaves').celular).toBe(85);
    expect(escalaDoNome('Davi Lopez')).toEqual({ celular: 100, desktop: 85 });
  });

  it('um nome de letras largas diminui mais que um de letras estreitas', () => {
    expect(escalaDoNome('Nome de Exemplo')).toEqual({ celular: 55, desktop: 55 });
    expect(escalaDoNome('Pilili de Filiti')).toEqual({ celular: 100, desktop: 85 });
  });

  it('no celular, conta a linha mais larga, seja a primeira palavra ou o resto', () => {
    expect(escalaDoNome('Mamma Ivo').celular).toBe(85);
    expect(escalaDoNome('Ivo Mamma').celular).toBe(85);
  });

  it('o acento não muda a escala, escrito junto ou separado da letra', () => {
    expect(escalaDoNome('Ívó Gábríêl')).toEqual({ celular: 100, desktop: 100 });
    expect(escalaDoNome('Ívó Gábríêl'.normalize('NFD'))).toEqual({ celular: 100, desktop: 100 });
  });

  it('espaços a mais ou inseparáveis não mudam a escala', () => {
    expect(escalaDoNome(' Ivo  Gabriel ')).toEqual({ celular: 100, desktop: 100 });
    expect(escalaDoNome('Ivo\u00a0Gabriel')).toEqual({ celular: 100, desktop: 100 });
  });

  it('o apóstrofo curvo conta como estreito', () => {
    expect(escalaDoNome('Ivo D’Ávila')).toEqual({ celular: 100, desktop: 100 });
  });

  it('uma letra fora da tabela conta como a mais larga', () => {
    expect(escalaDoNome('ЖЖЖЖ')).toEqual(escalaDoNome('WWWW'));
  });

  it('um nome curto não cresce além da regra', () => {
    expect(escalaDoNome('Ana')).toEqual({ celular: 100, desktop: 100 });
  });

  it('um nome muito longo para no menor passo', () => {
    expect(escalaDoNome('Maria Aparecida dos Santos Albuquerque Ferreira')).toEqual({
      celular: 25,
      desktop: 25,
    });
  });

  it('o topo leva as classes da escala, que valem para o nome e para o avatar', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    expect(pagina.querySelector('h1')?.closest('.topo')?.className).toBe(
      'topo topo-escala-celular-100 topo-escala-desktop-70',
    );
  });
});

describe('título, nível e modalidade', () => {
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
    ['pt', 'júnior · remoto ou híbrido'],
    ['en', 'junior · remote or hybrid'],
  ] as const)('em %s, nível e modalidade numa linha, com ponto médio', async (idioma, linha) => {
    const pagina = await abrir(<Topo idioma={idioma} topo={TOPO} contato={CONTATO} />);

    expect(pagina.querySelector('.topo-nivel')?.textContent).toBe(linha);
  });
});

describe('frase e foco', () => {
  it.each([
    ['pt', 'sistemas financeiros', 'Foco em sistemas financeiros: pagamentos, risco e banco.'],
    ['en', 'financial systems', 'Focused on financial systems: payments, risk and banking.'],
  ] as const)(
    'em %s, o foco que aparece na frase ganha o destaque dentro dela',
    async (idioma, foco, frase) => {
      const pagina = await abrir(<Topo idioma={idioma} topo={TOPO} contato={CONTATO} />);

      expect(textosDe(pagina, '.topo-frase')).toEqual([frase]);
      expect(textosDe(pagina, '.topo-frase strong')).toEqual([foco]);
      expect(pagina.querySelector('.topo-foco-em')).toBeNull();
    },
  );

  it.each([
    ['pt', 'foco em sistemas financeiros'],
    ['en', 'focused on financial systems'],
  ] as const)(
    'em %s, o foco que não aparece na frase vai numa linha curta, com o destaque',
    async (idioma, linha) => {
      const topo = { ...TOPO, frase: { pt: 'Uma frase sem ele.', en: 'A sentence without it.' } };

      const pagina = await abrir(<Topo idioma={idioma} topo={topo} contato={CONTATO} />);

      expect(textosDe(pagina, '.topo-frase')).toEqual([topo.frase[idioma]]);
      expect(textosDe(pagina, '.topo-foco-em')).toEqual([linha]);
      expect(textosDe(pagina, '.topo-foco-em strong')).toEqual([TOPO.foco[idioma]]);
    },
  );

  it('o foco repetido na frase ganha o destaque só da primeira vez', async () => {
    const topo = {
      ...TOPO,
      frase: NOS_DOIS('Banco: banco e mais banco.'),
      foco: NOS_DOIS('banco'),
    };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    // Pelos pedaços, e não só pelo texto: o destaque na última vez daria o mesmo texto.
    const pedacos = [...(pagina.querySelector('.topo-frase')?.childNodes ?? [])].map(
      (no) => `${no.nodeName}:${no.textContent}`,
    );
    expect(pedacos).toEqual(['#text:Banco: ', 'STRONG:banco', '#text: e mais banco.']);
  });

  it('o foco no começo da frase ganha o destaque nela, sem a linha curta', async () => {
    const topo = {
      ...TOPO,
      frase: NOS_DOIS('sistemas financeiros e pagamentos.'),
      foco: NOS_DOIS('sistemas financeiros'),
    };

    const pagina = await abrir(<Topo idioma="pt" topo={topo} contato={CONTATO} />);

    expect(textosDe(pagina, '.topo-frase strong')).toEqual(['sistemas financeiros']);
    expect(pagina.querySelector('.topo-foco-em')).toBeNull();
  });
});

describe('atalhos (R-01 e R-12)', () => {
  it('sem o PDF, o botão do currículo some, e Contato vira o botão principal', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    expect(textosDe(pagina, '.topo-acoes a')).toEqual(['Contato']);
    expect(pagina.querySelector('.topo-acoes a')?.className).toBe(
      'botao botao-principal topo-contato',
    );
  });

  it.each([
    ['pt', '/curriculo/pt.pdf', ['Currículo (PDF)', 'Contato']],
    ['en', '/curriculo/en.pdf', ['Résumé (PDF)', 'Contact']],
  ] as const)('em %s, com o PDF, o currículo é o botão principal', async (idioma, pdf, botoes) => {
    const pagina = await abrir(
      <Topo
        idioma={idioma}
        topo={TOPO}
        contato={CONTATO}
        curriculo={{ endereco: pdf, arquivo: 'nome-legivel' }}
      />,
    );

    const [curriculo, contato] = pagina.querySelectorAll('.topo-acoes a');
    expect(textosDe(pagina, '.topo-acoes a')).toEqual(botoes);
    expect(curriculo?.getAttribute('href')).toBe(pdf);
    expect(curriculo?.getAttribute('download')).toBe('nome-legivel');
    expect(curriculo?.className).toBe('botao botao-principal topo-curriculo');
    expect(contato?.className).toBe('botao topo-contato');
  });

  it('Contato leva à seção de contato', async () => {
    const pagina = await abrir(<Topo idioma="en" topo={TOPO} contato={CONTATO} />);

    expect(pagina.querySelector('.topo-contato')?.getAttribute('href')).toBe('#contato');
  });

  it('com os dois endereços, os dois atalhos aparecem, com a seta de quem sai do site', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const links = [...pagina.querySelectorAll('.topo-links a')];
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['GitHub', 'https://exemplo.test/github'],
      ['LinkedIn', 'https://exemplo.test/linkedin'],
    ]);
    expect(links.every((link) => link.matches('.link.link-externo:not([target])'))).toBe(true);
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

describe('desenhos', () => {
  it.each([
    ['pt', 'Tela em React: formulário do pagamento fictício'],
    ['en', 'Screen in React: the form of the sample payment'],
  ] as const)('em %s, a peça Tela tem nome (R4)', async (idioma, nome) => {
    const pagina = await abrir(<Topo idioma={idioma} topo={TOPO} contato={CONTATO} />);

    const peca = pagina.querySelector('svg[role="img"]');
    const titulo = peca?.querySelector('title');
    expect(titulo?.textContent).toBe(nome);
    expect(peca?.getAttribute('aria-labelledby')).toBe(titulo?.id);
    expect(peca?.closest('[aria-hidden="true"]')).toBeNull();
  });

  it('o avatar, o Lead e as ligações são enfeite, e nada neles recebe o foco', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const enfeites = [...pagina.querySelectorAll('[aria-hidden="true"]')];
    expect(enfeites.some((enfeite) => enfeite.textContent?.includes('avatar a definir'))).toBe(
      true,
    );
    expect(enfeites.some((enfeite) => enfeite.querySelector('[data-bot="lead"]'))).toBe(true);
    expect(
      enfeites.flatMap((enfeite) => [...enfeite.querySelectorAll('a, button, [tabindex]')]),
    ).toEqual([]);
  });

  it('só a peça Tela fica fora dos enfeites', async () => {
    const pagina = await abrir(<Topo idioma="pt" topo={TOPO} contato={CONTATO} />);

    const desenhos = [...pagina.querySelectorAll('svg')].filter(
      (desenho) => !desenho.closest('[aria-hidden="true"]'),
    );
    expect(desenhos.map((desenho) => desenho.getAttribute('role'))).toEqual(['img']);
  });
});
