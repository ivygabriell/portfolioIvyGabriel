// Cada regra de validação do R-04, com o conteúdo escrito no próprio teste. Os casos
// partem de um conteúdo válido e mudam um campo só; a mensagem cita o arquivo e o campo.
import { describe, expect, it } from 'vitest';
import { semExemplos, validarConteudo, type ArquivoLido } from './validar';

const PASTA = 'conteudo';

const SITE = {
  topo: {
    nome: 'Pessoa Fictícia',
    titulo: { pt: 'Desenvolvedora Full Stack', en: 'Full Stack Developer' },
    nivel: { pt: 'júnior', en: 'junior' },
    modalidade: { pt: 'remoto ou híbrido', en: 'remote or hybrid' },
    frase: { pt: 'Uma frase curta.', en: 'A short sentence.' },
    foco: { pt: 'sistemas financeiros', en: 'financial systems' },
  },
  sobreMim: {
    texto: [{ pt: 'Um texto curto.', en: 'A short text.' }],
    softSkills: [{ pt: 'Comunicação', en: 'Communication' }],
  },
  contato: {
    email: 'contato@exemplo.test',
    linkedin: 'https://exemplo.test/linkedin',
    github: 'https://exemplo.test/github',
  },
  habilidades: {
    categorias: [{ id: 'back-end', nome: { pt: 'Back-end', en: 'Back-end' } }],
  },
  quemConstroi: {
    mensagem: { pt: 'Uma mensagem com IA.', en: 'A message with AI.' },
    quemDecide: { pt: 'Quem decide sou eu.', en: 'I make the decisions.' },
    bots: {
      lead: { nome: { pt: 'Lead', en: 'Lead' }, funcao: { pt: 'planeja', en: 'plans' } },
      designer: {
        nome: { pt: 'Designer', en: 'Designer' },
        funcao: { pt: 'desenha', en: 'designs' },
      },
      builder: { nome: { pt: 'Builder', en: 'Builder' }, funcao: { pt: 'constrói', en: 'builds' } },
      revisao: { nome: { pt: 'Revisão', en: 'Review' }, funcao: { pt: 'confere', en: 'checks' } },
    },
  },
};

const PROJETO = {
  titulo: { pt: 'Loja fictícia', en: 'Fictional store' },
  resumo: { pt: 'Um resumo.', en: 'A summary.' },
  tecnologias: ['Java'],
  estado: 'concluido',
  inicio: '2025-03',
  repositorio: 'https://exemplo.test/loja',
};

const EXPERIENCIA = {
  papel: { pt: 'Suporte', en: 'Support' },
  area: 'suporte',
  vinculo: 'clt',
  inicio: '2022-01',
  fim: '2024-06',
  itens: [{ pt: 'O que fiz.', en: 'What I did.' }],
};

const HABILIDADE = { nome: 'Java', categoria: 'back-end', ordem: 1 };

const CERTIFICACAO = {
  nome: { pt: 'Curso fictício', en: 'Fictional course' },
  emissor: 'Escola Fictícia',
  horas: 40,
  grupos: [{ nome: { pt: 'Qualidade', en: 'Quality' }, temas: [{ pt: 'Testes', en: 'Testing' }] }],
  concluidaEm: '2024-11',
};

/** O conteúdo válido inteiro, com as trocas de cada caso. */
function arquivos(trocas: Record<string, unknown> = {}): ArquivoLido[] {
  const padrao: Record<string, unknown> = {
    'site.ts': SITE,
    'projetos/loja.ts': PROJETO,
    'experiencias/suporte.ts': EXPERIENCIA,
    'habilidades/java.ts': HABILIDADE,
    'certificacoes/curso.ts': CERTIFICACAO,
  };
  return Object.entries({ ...padrao, ...trocas }).map(([caminho, dados]) => ({ caminho, dados }));
}

function erros(lidos: ArquivoLido[]): readonly string[] {
  const resultado = validarConteudo(PASTA, lidos);
  return resultado.ok ? [] : resultado.erros;
}

describe('conteúdo válido', () => {
  it('passa e dá a cada item o id do nome do arquivo', () => {
    const resultado = validarConteudo(PASTA, arquivos());

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor.projetos.map((projeto) => projeto.id)).toEqual(['loja']);
    expect(resultado.valor.experiencias.map((item) => item.id)).toEqual(['suporte']);
    expect(resultado.valor.habilidades.map((item) => item.id)).toEqual(['java']);
    expect(resultado.valor.certificacoes.map((item) => item.id)).toEqual(['curso']);
    expect(resultado.valor.site.contato.email).toBe('contato@exemplo.test');
  });

  it('um item novo entra com um arquivo novo', () => {
    const resultado = validarConteudo(
      PASTA,
      arquivos({ 'projetos/blog.ts': { ...PROJETO, titulo: { pt: 'Blog', en: 'Blog' } } }),
    );

    expect(resultado.ok && resultado.valor.projetos.map((projeto) => projeto.id)).toEqual([
      'blog',
      'loja',
    ]);
  });

  it('sem o arquivo, o item sai', () => {
    const lidos = arquivos().filter(({ caminho }) => caminho !== 'projetos/loja.ts');

    const resultado = validarConteudo(PASTA, lidos);

    expect(resultado.ok && resultado.valor.projetos).toEqual([]);
  });
});

describe('campo obrigatório faltando', () => {
  it('acusa o campo do item', () => {
    const semTitulo: Record<string, unknown> = { ...PROJETO };
    delete semTitulo.titulo;

    expect(erros(arquivos({ 'projetos/loja.ts': semTitulo }))).toEqual([
      'conteudo/projetos/loja.ts: titulo: obrigatório, e está faltando',
    ]);
  });

  it('acusa a tradução que falta, com o idioma', () => {
    const projeto = { ...PROJETO, titulo: { pt: 'Loja fictícia' } };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: titulo.en: obrigatório, e está faltando',
    ]);
  });

  it('acusa a tradução em português que falta', () => {
    const site = { ...SITE, topo: { ...SITE.topo, foco: { en: 'financial systems' } } };

    expect(erros(arquivos({ 'site.ts': site }))).toEqual([
      'conteudo/site.ts: topo.foco.pt: obrigatório, e está faltando',
    ]);
  });

  it('acusa um terceiro idioma, que não existe', () => {
    const certificacao = { ...CERTIFICACAO, nome: { pt: 'Curso', en: 'Course', es: 'Curso' } };

    expect(erros(arquivos({ 'certificacoes/curso.ts': certificacao }))).toEqual([
      'conteudo/certificacoes/curso.ts: nome: campo que não existe: "es"',
    ]);
  });

  it('acusa o campo que não existe no site.ts', () => {
    const site = { ...SITE, rodape: {} };

    expect(erros(arquivos({ 'site.ts': site }))).toEqual([
      'conteudo/site.ts: campo que não existe: "rodape"',
    ]);
  });

  it('acusa o campo que não existe na experiência', () => {
    const experiencia = { ...EXPERIENCIA, cargo: 'Analista' };

    expect(erros(arquivos({ 'experiencias/suporte.ts': experiencia }))).toEqual([
      'conteudo/experiencias/suporte.ts: campo que não existe: "cargo"',
    ]);
  });

  it('acusa o texto só com espaços', () => {
    const experiencia = { ...EXPERIENCIA, papel: { pt: '   ', en: 'Support' } };

    expect(erros(arquivos({ 'experiencias/suporte.ts': experiencia }))).toEqual([
      'conteudo/experiencias/suporte.ts: papel.pt: está vazio',
    ]);
  });

  // Os textos curtos, os parágrafos e a mensagem têm um validador próprio.
  const VAZIO = { pt: '  ', en: 'A' };
  const { topo, quemConstroi } = SITE;
  it.each([
    ['projetos/loja.ts', 'resumo.pt', { ...PROJETO, resumo: VAZIO }],
    ['experiencias/suporte.ts', 'itens[0].pt', { ...EXPERIENCIA, itens: [VAZIO] }],
    ['site.ts', 'topo.frase.pt', { ...SITE, topo: { ...topo, frase: VAZIO } }],
    ['site.ts', 'topo.tecnologias[1]', { ...SITE, topo: { ...topo, tecnologias: ['Java', ' '] } }],
    ['site.ts', 'sobreMim.texto[0].pt', { ...SITE, sobreMim: { softSkills: [], texto: [VAZIO] } }],
    [
      'site.ts',
      'quemConstroi.mensagem.pt',
      {
        ...SITE,
        quemConstroi: { ...quemConstroi, mensagem: VAZIO, destaque: { pt: 'com IA', en: 'A' } },
      },
    ],
    [
      'site.ts',
      'quemConstroi.destaque.pt',
      { ...SITE, quemConstroi: { ...quemConstroi, destaque: { pt: '  ', en: 'with AI' } } },
    ],
    [
      'site.ts',
      'quemConstroi.quemDecide.pt',
      { ...SITE, quemConstroi: { ...quemConstroi, quemDecide: VAZIO } },
    ],
    [
      'site.ts',
      'quemConstroi.bots.lead.nome.pt',
      {
        ...SITE,
        quemConstroi: {
          ...quemConstroi,
          bots: { ...quemConstroi.bots, lead: { nome: VAZIO, funcao: { pt: 'x', en: 'x' } } },
        },
      },
    ],
    [
      'site.ts',
      'ecossistema.paradas[0].frase.pt',
      {
        ...SITE,
        ecossistema: { ligacao: 'pronta', paradas: [{ projeto: 'loja', frase: VAZIO }] },
      },
    ],
    [
      'certificacoes/curso.ts',
      'grupos[0].nome.pt',
      { ...CERTIFICACAO, grupos: [{ nome: VAZIO, temas: [{ pt: 'x', en: 'x' }] }] },
    ],
  ])('acusa o texto só com espaços em %s, no campo %s, e nada mais', (arquivo, campo, dados) => {
    expect(erros(arquivos({ [arquivo]: dados }))).toEqual([
      `conteudo/${arquivo}: ${campo}: está vazio`,
    ]);
  });

  it('acusa a lista vazia', () => {
    const projeto = { ...PROJETO, tecnologias: [] };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: tecnologias: precisa de pelo menos um item',
    ]);
  });

  it('acusa o campo dentro de uma lista, com a posição', () => {
    const site = {
      ...SITE,
      sobreMim: { softSkills: [{ pt: 'Comunicação', en: 'Communication' }, { pt: 'x' }] },
    };

    expect(erros(arquivos({ 'site.ts': site }))).toEqual([
      'conteudo/site.ts: sobreMim.softSkills[1].en: obrigatório, e está faltando',
    ]);
  });

  it('acusa o arquivo que não tem nada', () => {
    expect(erros(arquivos({ 'habilidades/java.ts': undefined }))).toEqual([
      'conteudo/habilidades/java.ts: o arquivo precisa ter um export default com o item',
    ]);
  });

  it('acusa o site.ts que falta', () => {
    const lidos = arquivos().filter(({ caminho }) => caminho !== 'site.ts');

    expect(erros(lidos)).toEqual(['conteudo/site.ts: o arquivo está faltando']);
  });
});

describe('valor do tipo errado', () => {
  it('acusa um texto no lugar da lista', () => {
    const projeto = { ...PROJETO, tecnologias: 'Java' };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: tecnologias: precisa ser uma lista, entre [ ]',
    ]);
  });

  it('acusa um número no lugar do texto', () => {
    const habilidade = { ...HABILIDADE, nome: 42 };

    expect(erros(arquivos({ 'habilidades/java.ts': habilidade }))).toEqual([
      'conteudo/habilidades/java.ts: nome: precisa ser texto, entre aspas',
    ]);
  });

  it('acusa um valor fora da lista, com as opções', () => {
    const projeto = { ...PROJETO, estado: 'pronto' };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: estado: precisa ser um destes: "em-inicio", "em-construcao", "concluido", "arquivado"',
    ]);
  });

  it('acusa as horas que não são um número inteiro positivo', () => {
    const certificacao = { ...CERTIFICACAO, horas: 0 };

    expect(erros(arquivos({ 'certificacoes/curso.ts': certificacao }))).toEqual([
      'conteudo/certificacoes/curso.ts: horas: precisa ser um número inteiro maior que zero',
    ]);
  });

  it('acusa as horas com casas decimais', () => {
    const certificacao = { ...CERTIFICACAO, horas: 1.5 };

    expect(erros(arquivos({ 'certificacoes/curso.ts': certificacao }))).toEqual([
      'conteudo/certificacoes/curso.ts: horas: precisa ser um número inteiro maior que zero',
    ]);
  });

  it('acusa um campo que não existe, com o nome dele', () => {
    const projeto = { ...PROJETO, titlo: { pt: 'a', en: 'a' } };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: campo que não existe: "titlo"',
    ]);
  });
});

describe('link', () => {
  it.each([
    ['http://exemplo.test/loja'],
    ['javascript:alert(1)'],
    ['data:text/html,oi'],
    ['//exemplo.test/loja'],
    ['https://'],
    ['https://exemplo.test/ loja'],
  ])('recusa "%s", que não é um endereço https://', (link) => {
    const projeto = { ...PROJETO, repositorio: link };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: repositorio: precisa ser um endereço que começa com https://',
    ]);
  });

  it.each([
    ['projetos/loja.ts', 'repositorio'],
    ['projetos/loja.ts', 'demonstracao'],
    ['certificacoes/curso.ts', 'link'],
  ])('recusa javascript: em %s, no campo %s', (caminho, nome) => {
    const base = caminho === 'projetos/loja.ts' ? PROJETO : CERTIFICACAO;

    expect(erros(arquivos({ [caminho]: { ...base, [nome]: 'javascript:alert(1)' } }))).toEqual([
      `conteudo/${caminho}: ${nome}: precisa ser um endereço que começa com https://`,
    ]);
  });

  it.each([['linkedin'], ['github']])('recusa javascript: em contato.%s', (nome) => {
    const site = { ...SITE, contato: { ...SITE.contato, [nome]: 'javascript:alert(1)' } };

    expect(erros(arquivos({ 'site.ts': site }))).toEqual([
      `conteudo/site.ts: contato.${nome}: precisa ser um endereço que começa com https://`,
    ]);
  });

  it.each([['https://exemplo.test:99999'], ['https://[x']])(
    'recusa "%s", que parece https:// mas não é um endereço',
    (link) => {
      const projeto = { ...PROJETO, repositorio: link };

      expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
        'conteudo/projetos/loja.ts: repositorio: precisa ser um endereço que começa com https://',
      ]);
    },
  );

  it('acusa o link do contato', () => {
    const site = { ...SITE, contato: { ...SITE.contato, github: 'http://exemplo.test' } };

    expect(erros(arquivos({ 'site.ts': site }))).toEqual([
      'conteudo/site.ts: contato.github: precisa ser um endereço que começa com https://',
    ]);
  });

  it.each([
    ['https://exemplo.test@outro.test/loja'],
    ['https://exemplo.test:senha@outro.test/loja'],
    ['https://:senha@outro.test/loja'],
    ['https://exemplo.test%2F@outro.test/loja'],
  ])('recusa "%s": quem lê vê um site, e o navegador abre outro', (link) => {
    const projeto = { ...PROJETO, repositorio: link };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: repositorio: apague o que vem antes do "@": o navegador abre o site que vem depois dele',
    ]);
  });

  it('recusa o "@" antes do nome do site também na demonstração', () => {
    const projeto = { ...PROJETO, demonstracao: 'https://exemplo.test@outro.test/loja' };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: demonstracao: apague o que vem antes do "@": o navegador abre o site que vem depois dele',
    ]);
  });

  it('aceita o "@" depois do nome do site, como nos perfis', () => {
    const projeto = { ...PROJETO, repositorio: 'https://exemplo.test/@pessoa' };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([]);
  });
});

describe('rastreamento nos links', () => {
  const DO_PONTO_EM_DIANTE =
    'apague o endereço do "?" ou do "#" em diante: ali ficam os parâmetros de rastreamento';
  const PARAMETRO =
    'apague os parâmetros de rastreamento (utm_, fbclid, gclid, igshid, si, trk ou rcm): eles podem dizer quem copiou o endereço';
  const comContato = (contato: object) =>
    erros(arquivos({ 'site.ts': { ...SITE, contato: { ...SITE.contato, ...contato } } }));
  const comProjeto = (projeto: object) =>
    erros(arquivos({ 'projetos/loja.ts': { ...PROJETO, ...projeto } }));
  const comCertificacao = (certificacao: object) =>
    erros(arquivos({ 'certificacoes/curso.ts': { ...CERTIFICACAO, ...certificacao } }));

  it.each([['https://exemplo.test/in/pessoa?trk=perfil'], ['https://exemplo.test/in/pessoa#topo']])(
    'recusa %s no LinkedIn',
    (linkedin) => {
      expect(comContato({ linkedin })).toEqual([
        `conteudo/site.ts: contato.linkedin: ${DO_PONTO_EM_DIANTE}`,
      ]);
    },
  );

  it('aceita o LinkedIn sem "?" nem "#"', () => {
    expect(comContato({ linkedin: 'https://exemplo.test/in/pessoa/' })).toEqual([]);
  });

  it.each([['https://exemplo.test/pessoa?tab=repositories'], ['https://exemplo.test/pessoa#topo']])(
    'recusa %s no GitHub',
    (github) => {
      expect(comContato({ github })).toEqual([
        `conteudo/site.ts: contato.github: ${DO_PONTO_EM_DIANTE}`,
      ]);
    },
  );

  it('aceita o GitHub sem "?" nem "#"', () => {
    expect(comContato({ github: 'https://exemplo.test/pessoa' })).toEqual([]);
  });

  it.each([
    ['https://exemplo.test/loja?tab=readme'],
    ['https://exemplo.test/loja#readme'],
    ['https://exemplo.test/loja%3Ftab=readme'],
  ])('recusa %s no repositório', (repositorio) => {
    expect(comProjeto({ repositorio })).toEqual([
      `conteudo/projetos/loja.ts: repositorio: ${DO_PONTO_EM_DIANTE}`,
    ]);
  });

  it('aceita o repositório sem "?" nem "#"', () => {
    expect(comProjeto({ repositorio: 'https://exemplo.test/pessoa/loja' })).toEqual([]);
  });

  it.each([['https://exemplo.test/certificado?id=1'], ['https://exemplo.test/certificado#1']])(
    'recusa %s no certificado',
    (link) => {
      expect(comCertificacao({ link })).toEqual([
        `conteudo/certificacoes/curso.ts: link: ${DO_PONTO_EM_DIANTE}`,
      ]);
    },
  );

  it('aceita o certificado sem "?" nem "#"', () => {
    expect(comCertificacao({ link: 'https://exemplo.test/certificado/1' })).toEqual([]);
  });

  it.each([
    ['https://exemplo.test/demo?utm_source=share'],
    ['https://exemplo.test/demo?UTM_Campaign=share'],
    ['https://exemplo.test/demo?fbclid=abc'],
    ['https://exemplo.test/demo?gclid=abc'],
    ['https://exemplo.test/demo?igshid=abc'],
    ['https://exemplo.test/demo?si=abc'],
    ['https://exemplo.test/demo?trk=abc'],
    ['https://exemplo.test/demo?rcm=abc'],
    ['https://exemplo.test/demo?si'],
    ['https://exemplo.test/demo?si&tela=1'],
    ['https://exemplo.test/demo?si;tela=1'],
    ['https://exemplo.test/demo?si#topo'],
    ['https://exemplo.test/demo?utm_source_platform=share'],
    ['https://exemplo.test/demo%3futm_source=share'],
    ['https://exemplo.test/demo%3F%75tm_source=share'],
    ['https://exemplo.test/demo?tela=1&si=abc'],
    ['https://exemplo.test/demo?tela=1;si=abc'],
    ['https://exemplo.test/demo#utm_source=share'],
    ['https://exemplo.test/demo#/tela?utm_source=share'],
    ['https://exemplo.test/demo%3Futm_source=share'],
    ['https://exemplo.test/demo?%75tm_source=share'],
    ['https://exemplo.test/demo？utm_source=share'],
  ])('recusa %s na demonstração', (demonstracao) => {
    expect(comProjeto({ demonstracao })).toEqual([
      `conteudo/projetos/loja.ts: demonstracao: ${PARAMETRO}`,
    ]);
  });

  it.each([
    ['https://exemplo.test/demo'],
    ['https://exemplo.test/demo?tela=pagamentos&idioma=pt'],
    ['https://exemplo.test/demo#/pagamentos'],
    // Só o nome inteiro conta: "site" começa com "si", e "rsi" termina com ele.
    ['https://exemplo.test/demo?site=loja&rsi=1'],
    ['https://exemplo.test/demo?tela=si'],
    ['https://exemplo.test/si/trk'],
    // Um "%" que não é código não derruba o build.
    ['https://exemplo.test/demo?desconto=10%'],
  ])('aceita %s na demonstração', (demonstracao) => {
    expect(comProjeto({ demonstracao })).toEqual([]);
  });
});

describe('data', () => {
  it.each([['2025-3'], ['2025-13'], ['03/2025'], ['2025-03-01'], ['2025-00']])(
    'recusa "%s", fora de AAAA-MM',
    (data) => {
      const projeto = { ...PROJETO, inicio: data };

      expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
        'conteudo/projetos/loja.ts: inicio: precisa estar no formato AAAA-MM, como 2025-03',
      ]);
    },
  );

  it.each([
    ['projetos/loja.ts', 'fim'],
    ['experiencias/suporte.ts', 'inicio'],
    ['certificacoes/curso.ts', 'concluidaEm'],
  ])('recusa a data fora de AAAA-MM em %s, no campo %s', (caminho, nome) => {
    const bases: Record<string, object> = {
      'projetos/loja.ts': PROJETO,
      'experiencias/suporte.ts': EXPERIENCIA,
      'certificacoes/curso.ts': CERTIFICACAO,
    };

    expect(erros(arquivos({ [caminho]: { ...bases[caminho], [nome]: '11/2024' } }))).toEqual([
      `conteudo/${caminho}: ${nome}: precisa estar no formato AAAA-MM, como 2025-03`,
    ]);
  });

  it('aceita a experiência com fim e sem início: só o período some na página (R-05)', () => {
    const semInicio: Record<string, unknown> = { ...EXPERIENCIA };
    delete semInicio.inicio;

    expect(erros(arquivos({ 'experiencias/suporte.ts': semInicio }))).toEqual([]);
  });

  it('recusa o fim antes do início', () => {
    const experiencia = { ...EXPERIENCIA, inicio: '2024-06', fim: '2024-01' };

    expect(erros(arquivos({ 'experiencias/suporte.ts': experiencia }))).toEqual([
      'conteudo/experiencias/suporte.ts: fim: vem antes do início (2024-06)',
    ]);
  });

  it('com o fim malformado, acusa só o formato', () => {
    const experiencia = { ...EXPERIENCIA, inicio: '2025-01', fim: '2024-13' };

    expect(erros(arquivos({ 'experiencias/suporte.ts': experiencia }))).toEqual([
      'conteudo/experiencias/suporte.ts: fim: precisa estar no formato AAAA-MM, como 2025-03',
    ]);
  });

  it('aceita o fim no mesmo mês do início', () => {
    const experiencia = { ...EXPERIENCIA, inicio: '2024-06', fim: '2024-06' };

    expect(erros(arquivos({ 'experiencias/suporte.ts': experiencia }))).toEqual([]);
  });

  it('recusa o fim antes do início também no projeto', () => {
    const projeto = { ...PROJETO, inicio: '2025-03', fim: '2024-12' };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: fim: vem antes do início (2025-03)',
    ]);
  });
});

describe('e-mail', () => {
  it.each([['contato@'], ['contato.exemplo.test'], ['contato@exemplo'], ['a b@exemplo.test']])(
    'recusa "%s", malformado',
    (email) => {
      const site = { ...SITE, contato: { ...SITE.contato, email } };

      expect(erros(arquivos({ 'site.ts': site }))).toEqual([
        'conteudo/site.ts: contato.email: precisa ser um e-mail, como nome@example.com',
      ]);
    },
  );

  it('sem e-mail, o conteúdo não passa: o site não vai ao ar sem contato', () => {
    const semEmail: Record<string, unknown> = { ...SITE.contato };
    delete semEmail.email;
    const site = { ...SITE, contato: semEmail };

    expect(erros(arquivos({ 'site.ts': site }))).toEqual([
      'conteudo/site.ts: contato.email: obrigatório, e está faltando',
    ]);
  });
});

describe('identificadores', () => {
  it('acusa a habilidade que aponta para uma categoria que não existe', () => {
    const habilidade = { ...HABILIDADE, categoria: 'front-end' };

    expect(erros(arquivos({ 'habilidades/java.ts': habilidade }))).toEqual([
      'conteudo/habilidades/java.ts: categoria: "front-end" não existe em conteudo/site.ts (habilidades.categorias)',
    ]);
  });

  it('acusa a categoria repetida', () => {
    const categoria = { id: 'back-end', nome: { pt: 'Outra', en: 'Other' } };
    const site = {
      ...SITE,
      habilidades: { categorias: [...SITE.habilidades.categorias, categoria] },
    };

    expect(erros(arquivos({ 'site.ts': site }))).toEqual([
      'conteudo/site.ts: habilidades.categorias[1].id: "back-end" já é o id de outra categoria',
    ]);
  });

  it.each([
    ['Back-end'],
    ['back end'],
    ['back_end'],
    ['-back-end'],
    ['back--end'],
    ['programação'],
  ])('recusa o id de categoria "%s": só letras minúsculas sem acento, números e hífen', (id) => {
    const categoria = { id, nome: { pt: 'Back-end', en: 'Back-end' } };
    const site = { ...SITE, habilidades: { categorias: [categoria] } };
    const habilidade = { ...HABILIDADE, categoria: id };

    expect(erros(arquivos({ 'site.ts': site, 'habilidades/java.ts': habilidade }))).toEqual([
      'conteudo/site.ts: habilidades.categorias[0].id: use só letras minúsculas sem acento, números e hífen, como banco-de-dados',
    ]);
  });

  it('aceita o id de categoria com números e hífen', () => {
    const categoria = { id: 'web-3', nome: { pt: 'Web 3', en: 'Web 3' } };
    const site = { ...SITE, habilidades: { categorias: [categoria] } };
    const habilidade = { ...HABILIDADE, categoria: 'web-3' };

    expect(erros(arquivos({ 'site.ts': site, 'habilidades/java.ts': habilidade }))).toEqual([]);
  });

  it.each([['Loja.ts'], ['minha loja.ts'], ['loja_nova.ts'], ['-loja.ts']])(
    'recusa o nome de arquivo "%s", que vira o id',
    (nome) => {
      const lidos = arquivos().filter(({ caminho }) => caminho !== 'projetos/loja.ts');
      lidos.push({ caminho: `projetos/${nome}`, dados: PROJETO });

      expect(erros(lidos)).toEqual([
        `conteudo/projetos/${nome}: o nome do arquivo é o id do item: use só letras minúsculas, números e hífen, como loja-virtual.ts`,
      ]);
    },
  );

  it.each([
    ['projeto.ts'],
    ['projetos/loja.json'],
    ['outros/loja.ts'],
    ['projetos/antigos/loja.ts'],
  ])('recusa o arquivo fora do lugar: %s', (caminho) => {
    expect(erros(arquivos({ [caminho]: PROJETO }))).toEqual([
      `conteudo/${caminho}: fora do lugar: o conteúdo fica em site.ts e em projetos/, experiencias/, habilidades/ e certificacoes/, um arquivo .ts por item`,
    ]);
  });
});

describe('habilidades (R-11)', () => {
  const DUAS_CATEGORIAS = {
    ...SITE,
    habilidades: {
      categorias: [
        { id: 'front-end', nome: { pt: 'Front-end', en: 'Front-end' } },
        { id: 'back-end', nome: { pt: 'Back-end', en: 'Back-end' } },
      ],
    },
  };

  it('saem na ordem das categorias de site.ts e, dentro de cada uma, pela ordem do item', () => {
    const resultado = validarConteudo(
      PASTA,
      arquivos({
        'site.ts': DUAS_CATEGORIAS,
        'habilidades/java.ts': { nome: 'Java', categoria: 'back-end', ordem: 2 },
        'habilidades/spring.ts': { nome: 'Spring Boot', categoria: 'back-end', ordem: 1 },
        // Ordem maior que a dos dois do back-end: só a ordem das categorias a põe primeiro.
        'habilidades/react.ts': { nome: 'React', categoria: 'front-end', ordem: 5 },
      }),
    );

    expect(resultado.ok && resultado.valor.habilidades.map(({ id }) => id)).toEqual([
      'react',
      'spring',
      'java',
    ]);
  });

  it('a ordem não depende do nome do arquivo', () => {
    const resultado = validarConteudo(
      PASTA,
      arquivos({
        'habilidades/java.ts': { nome: 'Java', categoria: 'back-end', ordem: 2 },
        // 10 depois de 2: a ordem é a do número, não a do texto.
        'habilidades/a-sql.ts': { nome: 'SQL', categoria: 'back-end', ordem: 10 },
      }),
    );

    expect(resultado.ok && resultado.valor.habilidades.map(({ id }) => id)).toEqual([
      'java',
      'a-sql',
    ]);
  });

  it('acusa a habilidade sem ordem', () => {
    const habilidade = { nome: 'Java', categoria: 'back-end' };

    expect(erros(arquivos({ 'habilidades/java.ts': habilidade }))).toEqual([
      'conteudo/habilidades/java.ts: ordem: obrigatório, e está faltando',
    ]);
  });

  it.each([[0], [-1], [1.5], ['1']])(
    'acusa a ordem %j, que não é inteiro maior que zero',
    (ordem) => {
      const habilidade = { ...HABILIDADE, ordem };

      expect(erros(arquivos({ 'habilidades/java.ts': habilidade }))).toEqual([
        'conteudo/habilidades/java.ts: ordem: precisa ser um número inteiro maior que zero',
      ]);
    },
  );

  it('acusa a mesma ordem duas vezes na mesma categoria', () => {
    const lidos = arquivos({
      'habilidades/java.ts': { nome: 'Java', categoria: 'back-end', ordem: 1 },
      'habilidades/spring.ts': { nome: 'Spring Boot', categoria: 'back-end', ordem: 1 },
    });

    expect(erros(lidos)).toEqual([
      'conteudo/habilidades/spring.ts: ordem: 1 já é a ordem de conteudo/habilidades/java.ts, na categoria "back-end"',
    ]);
  });

  it('aceita a mesma ordem em categorias diferentes', () => {
    const lidos = arquivos({
      'site.ts': DUAS_CATEGORIAS,
      'habilidades/react.ts': { nome: 'React', categoria: 'front-end', ordem: 1 },
    });

    expect(erros(lidos)).toEqual([]);
  });

  it('acusa o mesmo item duas vezes na mesma categoria, no que vem depois na página', () => {
    // a-java.ts vem antes pelo nome do arquivo, mas depois na página, pela ordem.
    const lidos = arquivos({
      'habilidades/java.ts': { nome: 'Java', categoria: 'back-end', ordem: 1 },
      'habilidades/a-java.ts': { nome: 'Java', categoria: 'back-end', ordem: 2 },
    });

    expect(erros(lidos)).toEqual([
      'conteudo/habilidades/a-java.ts: nome: "Java" já está na categoria "back-end", em conteudo/habilidades/java.ts',
    ]);
  });

  it('acusa o item repetido mesmo com outras maiúsculas e espaços nas pontas', () => {
    const lidos = arquivos({
      'habilidades/java.ts': { nome: 'Java', categoria: 'back-end', ordem: 1 },
      'habilidades/a-java.ts': { nome: ' JAVA ', categoria: 'back-end', ordem: 2 },
    });

    expect(erros(lidos)).toEqual([
      'conteudo/habilidades/a-java.ts: nome: "JAVA" já está na categoria "back-end", em conteudo/habilidades/java.ts',
    ]);
  });

  it('acusa o item repetido com dois espaços no meio', () => {
    const lidos = arquivos({
      'habilidades/spring.ts': { nome: 'Spring Boot', categoria: 'back-end', ordem: 2 },
      'habilidades/spring-2.ts': { nome: 'Spring  Boot', categoria: 'back-end', ordem: 3 },
    });

    expect(erros(lidos)).toEqual([
      'conteudo/habilidades/spring-2.ts: nome: "Spring  Boot" já está na categoria "back-end", em conteudo/habilidades/spring.ts',
    ]);
  });

  it('acusa o item repetido com o acento escrito de outro jeito (Unicode NFD)', () => {
    const cafeComAcentoSeparado = 'Cafe\u0301';
    const lidos = arquivos({
      'habilidades/cafe.ts': { nome: 'Café', categoria: 'back-end', ordem: 2 },
      'habilidades/cafe-2.ts': { nome: cafeComAcentoSeparado, categoria: 'back-end', ordem: 3 },
    });

    expect(erros(lidos)).toEqual([
      `conteudo/habilidades/cafe-2.ts: nome: "${cafeComAcentoSeparado}" já está na categoria "back-end", em conteudo/habilidades/cafe.ts`,
    ]);
  });

  it('acusa o item repetido também quando o site.ts tem erro, junto com o erro dele', () => {
    const site = { ...SITE, topo: { ...SITE.topo, nome: '' } };
    const lidos = arquivos({
      'site.ts': site,
      'habilidades/java.ts': { nome: 'Java', categoria: 'back-end', ordem: 1 },
      'habilidades/a-java.ts': { nome: 'Java', categoria: 'back-end', ordem: 2 },
    });

    expect(erros(lidos)).toEqual([
      'conteudo/habilidades/a-java.ts: nome: "Java" já está na categoria "back-end", em conteudo/habilidades/java.ts',
      'conteudo/site.ts: topo.nome: está vazio',
    ]);
  });

  it('aceita o mesmo item em categorias diferentes', () => {
    const lidos = arquivos({
      'site.ts': DUAS_CATEGORIAS,
      'habilidades/java-web.ts': { nome: 'Java', categoria: 'front-end', ordem: 1 },
    });

    expect(erros(lidos)).toEqual([]);
  });
});

describe('ícone e rede da categoria (R-11, 2A)', () => {
  /** O site.ts com as categorias do caso. */
  const comCategorias = (categorias: readonly Record<string, unknown>[]) => ({
    ...SITE,
    habilidades: { categorias },
  });
  const BACK_END = { id: 'back-end', nome: { pt: 'Back-end', en: 'Back-end' } };
  const IA = { id: 'ia', nome: { pt: 'IA', en: 'AI' } };

  it('aceita um ícone da lista e a marca da rede, e os passa às páginas', () => {
    const site = comCategorias([
      { ...BACK_END, icone: 'engrenagem' },
      { ...IA, icone: 'grafo', rede: true },
    ]);

    const resultado = validarConteudo(PASTA, arquivos({ 'site.ts': site }));

    expect(resultado.ok && resultado.valor.site.habilidades.categorias).toEqual([
      { ...BACK_END, icone: 'engrenagem' },
      { ...IA, icone: 'grafo', rede: true },
    ]);
  });

  it('sem ícone e sem rede, a categoria continua válida', () => {
    expect(erros(arquivos({ 'site.ts': comCategorias([BACK_END]) }))).toEqual([]);
  });

  it('recusa o ícone fora da lista e diz quais existem', () => {
    const site = comCategorias([{ ...BACK_END, icone: 'foguete' }]);

    expect(erros(arquivos({ 'site.ts': site }))).toEqual([
      'conteudo/site.ts: habilidades.categorias[0].icone: precisa ser um destes: "chaves", "blocos", "banco", "engrenagem", "lupa", "quadro", "idiomas", "grafo"',
    ]);
  });

  it('recusa rede: false, que não marca nada', () => {
    const site = comCategorias([{ ...BACK_END, rede: false }]);

    expect(erros(arquivos({ 'site.ts': site }))).toEqual([
      'conteudo/site.ts: habilidades.categorias[0].rede: use rede: true, ou apague a linha',
    ]);
  });

  it('acusa a segunda categoria com rede, que a página não sabe mostrar', () => {
    const site = comCategorias([
      { ...BACK_END, rede: true },
      { ...IA, rede: true },
    ]);

    expect(erros(arquivos({ 'site.ts': site }))).toEqual([
      'conteudo/site.ts: habilidades.categorias[1].rede: só uma categoria pode ter rede: true, e "back-end" já tem',
    ]);
  });
});

describe('ordem dos projetos (R-03)', () => {
  /** Os ids dos projetos na ordem da página; com o conteúdo inválido, os erros, para a falha dizer o motivo. */
  function idsNaPagina(projetos: Record<string, Record<string, unknown>>): readonly string[] {
    const lidos = arquivos().filter(({ caminho }) => caminho !== 'projetos/loja.ts');
    for (const [id, campos] of Object.entries(projetos))
      lidos.push({ caminho: `projetos/${id}.ts`, dados: { ...PROJETO, ...campos } });
    const resultado = validarConteudo(PASTA, lidos);
    return resultado.ok ? resultado.valor.projetos.map(({ id }) => id) : resultado.erros;
  }

  it('o destaque vem primeiro, mesmo mais antigo', () => {
    expect(
      idsNaPagina({
        'a-novo': { inicio: '2025-06' },
        'b-antigo': { inicio: '2023-01', fim: '2023-06', destaque: true },
      }),
    ).toEqual(['b-antigo', 'a-novo']);
  });

  it('entre os destaques, o projeto de finanças vem primeiro, mesmo mais antigo', () => {
    expect(
      idsNaPagina({
        'a-novo': { destaque: true, inicio: '2025-06' },
        'b-financas': {
          destaque: true,
          inicio: '2023-01',
          fim: '2023-06',
          financas: true,
        },
      }),
    ).toEqual(['b-financas', 'a-novo']);
  });

  it('entre os destaques, financas: false conta como a falta da marca', () => {
    expect(
      idsNaPagina({
        'a-antigo': { destaque: true, financas: false, inicio: '2024-01', fim: '2024-02' },
        'b-novo': { destaque: true, inicio: '2025-01', fim: '2025-02' },
      }),
    ).toEqual(['b-novo', 'a-antigo']);
  });

  it('entre dois destaques de finanças, a data desempata', () => {
    expect(
      idsNaPagina({
        'a-antigo': {
          destaque: true,
          inicio: '2023-01',
          fim: '2023-06',
          financas: true,
        },
        'b-novo': {
          destaque: true,
          inicio: '2025-06',
          financas: true,
        },
      }),
    ).toEqual(['b-novo', 'a-antigo']);
  });

  it('fora dos destaques, ser de finanças não muda a ordem', () => {
    expect(
      idsNaPagina({
        'a-financas': {
          inicio: '2023-01',
          fim: '2023-06',
          financas: true,
        },
        'b-novo': { inicio: '2025-06' },
      }),
    ).toEqual(['b-novo', 'a-financas']);
  });

  it('o projeto de finanças sem destaque não passa à frente de um destaque', () => {
    expect(
      idsNaPagina({
        'a-financas': {
          inicio: '2025-06',
          financas: true,
        },
        'b-destaque': { destaque: true, inicio: '2023-01', fim: '2023-06' },
      }),
    ).toEqual(['b-destaque', 'a-financas']);
  });

  it('o projeto em andamento, sem fim, vem antes do terminado', () => {
    expect(
      idsNaPagina({
        'a-terminado': { inicio: '2025-01', fim: '2025-12' },
        'b-em-andamento': { inicio: '2024-01' },
      }),
    ).toEqual(['b-em-andamento', 'a-terminado']);
  });

  it('entre os terminados, o fim mais novo vem primeiro', () => {
    expect(
      idsNaPagina({
        a: { inicio: '2025-01', fim: '2025-02' },
        b: { inicio: '2024-01', fim: '2025-08' },
      }),
    ).toEqual(['b', 'a']);
  });

  it('com o mesmo fim, o início mais novo vem primeiro', () => {
    expect(
      idsNaPagina({
        a: { inicio: '2024-01', fim: '2025-08' },
        b: { inicio: '2025-03', fim: '2025-08' },
      }),
    ).toEqual(['b', 'a']);
  });

  it('com as mesmas datas, o título em português desempata, com os acentos no lugar', () => {
    expect(
      idsNaPagina({
        a: { titulo: { pt: 'Banco', en: 'Aaa bank' } },
        b: { titulo: { pt: 'Álbum', en: 'Zzz album' } },
      }),
    ).toEqual(['b', 'a']);
  });

  it('o projeto sem início vem depois dos que têm, mesmo sem fim', () => {
    expect(
      idsNaPagina({
        'a-sem-inicio': { inicio: undefined },
        'b-antigo': { inicio: '2020-01', fim: '2020-06' },
      }),
    ).toEqual(['b-antigo', 'a-sem-inicio']);
  });

  it('o destaque sem início continua antes de quem não é destaque', () => {
    expect(
      idsNaPagina({
        'a-comum': { inicio: '2025-06' },
        'b-destaque': { destaque: true, inicio: undefined },
      }),
    ).toEqual(['b-destaque', 'a-comum']);
  });

  it('entre dois destaques sem início, o de finanças vem primeiro', () => {
    expect(
      idsNaPagina({
        'a-comum': { destaque: true, inicio: undefined },
        'b-financas': {
          destaque: true,
          inicio: undefined,
          financas: true,
        },
      }),
    ).toEqual(['b-financas', 'a-comum']);
  });

  it('entre dois projetos sem início, o título em português desempata', () => {
    expect(
      idsNaPagina({
        a: { inicio: undefined, titulo: { pt: 'Banco', en: 'Aaa' } },
        b: { inicio: undefined, titulo: { pt: 'Álbum', en: 'Zzz' } },
      }),
    ).toEqual(['b', 'a']);
  });

  it('as regras valem juntas, também entre os destaques', () => {
    expect(
      idsNaPagina({
        comum: { inicio: '2025-10' },
        'destaque-terminado': { destaque: true, inicio: '2024-01', fim: '2024-12' },
        'destaque-em-andamento': { destaque: true, inicio: '2023-01' },
      }),
    ).toEqual(['destaque-em-andamento', 'destaque-terminado', 'comum']);
  });
});

describe('ordem das experiências (R-05)', () => {
  const SEM_DATAS = { inicio: undefined, fim: undefined };

  /** Os ids das experiências na ordem da página; com o conteúdo inválido, os erros. */
  function idsNaPagina(experiencias: Record<string, Record<string, unknown>>): readonly string[] {
    const lidos = arquivos().filter(({ caminho }) => caminho !== 'experiencias/suporte.ts');
    for (const [id, campos] of Object.entries(experiencias))
      lidos.push({ caminho: `experiencias/${id}.ts`, dados: { ...EXPERIENCIA, ...campos } });
    const resultado = validarConteudo(PASTA, lidos);
    return resultado.ok ? resultado.valor.experiencias.map(({ id }) => id) : resultado.erros;
  }

  it('a de desenvolvimento vem antes da de suporte, mesmo mais antiga', () => {
    expect(
      idsNaPagina({
        'a-suporte': { area: 'suporte', inicio: '2024-01', fim: undefined },
        'b-dev': { area: 'desenvolvimento', inicio: '2019-01', fim: '2019-06' },
      }),
    ).toEqual(['b-dev', 'a-suporte']);
  });

  it('na mesma área, a que ainda corre vem antes da que terminou', () => {
    expect(
      idsNaPagina({
        'a-terminada': { inicio: '2023-01', fim: '2024-06' },
        'b-em-curso': { inicio: '2020-01', fim: undefined },
      }),
    ).toEqual(['b-em-curso', 'a-terminada']);
  });

  it('entre as terminadas, a de fim mais novo vem primeiro', () => {
    expect(
      idsNaPagina({
        'a-antiga': { inicio: '2019-01', fim: '2020-06' },
        'b-nova': { inicio: '2021-01', fim: '2022-06' },
      }),
    ).toEqual(['b-nova', 'a-antiga']);
  });

  it('com o mesmo fim, a de início mais novo vem primeiro', () => {
    expect(
      idsNaPagina({
        'a-longa': { inicio: '2019-01', fim: '2022-06' },
        'b-curta': { inicio: '2021-01', fim: '2022-06' },
      }),
    ).toEqual(['b-curta', 'a-longa']);
  });

  it('a marcada com atual conta como em curso, mesmo sem data', () => {
    expect(
      idsNaPagina({
        'a-terminada': { inicio: '2023-01', fim: '2024-06' },
        'b-atual': { ...SEM_DATAS, atual: true },
      }),
    ).toEqual(['b-atual', 'a-terminada']);
  });

  it('a que não tem data nenhuma vem por último na área dela', () => {
    expect(
      idsNaPagina({
        'a-sem-data': SEM_DATAS,
        'b-antiga': { inicio: '2015-01', fim: '2015-06' },
      }),
    ).toEqual(['b-antiga', 'a-sem-data']);
  });

  it('com as mesmas datas, o papel em português desempata, com os acentos no lugar', () => {
    expect(
      idsNaPagina({
        a: { papel: { pt: 'Banco', en: 'A' } },
        b: { papel: { pt: 'Álbum', en: 'Z' } },
      }),
    ).toEqual(['b', 'a']);
  });
});

describe('experiência atual sem data de início (R-05)', () => {
  const SEM_DATAS = { ...EXPERIENCIA, inicio: undefined, fim: undefined };
  const SO_SEM_DATAS =
    'conteudo/experiencias/suporte.ts: atual: só vale sem inicio e sem fim; apague esta linha, e a página mostra o mês do inicio ("desde março de 2026"), ou apague as datas, e ela mostra só "atual"';

  it('aceita atual: true sem início e sem fim, e passa a marca às páginas', () => {
    const resultado = validarConteudo(
      PASTA,
      arquivos({ 'experiencias/suporte.ts': { ...SEM_DATAS, atual: true } }),
    );

    expect(resultado.ok && resultado.valor.experiencias[0]?.atual).toBe(true);
  });

  it.each([
    ['com o início', { inicio: '2024-01' }],
    ['com o fim', { fim: '2024-06' }],
    ['com os dois', { inicio: '2024-01', fim: '2024-06' }],
  ])('recusa atual: true %s, e diz o que fazer', (_caso, datas) => {
    expect(
      erros(arquivos({ 'experiencias/suporte.ts': { ...SEM_DATAS, ...datas, atual: true } })),
    ).toEqual([SO_SEM_DATAS]);
  });

  it('recusa atual: false, que não marca nada', () => {
    expect(erros(arquivos({ 'experiencias/suporte.ts': { ...SEM_DATAS, atual: false } }))).toEqual([
      'conteudo/experiencias/suporte.ts: atual: use atual: true, ou apague a linha',
    ]);
  });
});

describe('itens da experiência (R-05)', () => {
  const ITEM = { pt: 'O que fiz.', en: 'What I did.' };
  const comItens = (itens: unknown) =>
    erros(arquivos({ 'experiencias/suporte.ts': { ...EXPERIENCIA, itens } }));

  it.each([[1], [4]])('aceita %s', (quantos) => {
    expect(comItens(Array.from({ length: quantos }, () => ITEM))).toEqual([]);
  });

  it('recusa a lista vazia', () => {
    expect(comItens([])).toEqual([
      'conteudo/experiencias/suporte.ts: itens: precisa de pelo menos um item',
    ]);
  });

  it('recusa o quinto item', () => {
    expect(comItens([ITEM, ITEM, ITEM, ITEM, ITEM])).toEqual([
      'conteudo/experiencias/suporte.ts: itens: precisa ter até 4 itens',
    ]);
  });

  it('recusa a experiência sem os itens', () => {
    expect(comItens(undefined)).toEqual([
      'conteudo/experiencias/suporte.ts: itens: obrigatório, e está faltando',
    ]);
  });

  it('aceita o item com 90 caracteres em cada idioma', () => {
    expect(comItens([{ pt: 'a'.repeat(90), en: 'a'.repeat(90) }])).toEqual([]);
  });

  it.each([['pt'], ['en']])('recusa o item com 91 caracteres em %s', (idioma) => {
    expect(comItens([ITEM, { ...ITEM, [idioma]: 'a'.repeat(91) }])).toEqual([
      `conteudo/experiencias/suporte.ts: itens[1].${idioma}: precisa ter até 90 caracteres`,
    ]);
  });

  it('recusa o item num idioma só', () => {
    expect(comItens([{ pt: 'O que fiz.' }])).toEqual([
      'conteudo/experiencias/suporte.ts: itens[0].en: obrigatório, e está faltando',
    ]);
  });

  it('a descricao de antes não existe mais: o build recusa', () => {
    expect(
      erros(arquivos({ 'experiencias/suporte.ts': { ...EXPERIENCIA, descricao: ITEM } })),
    ).toEqual(['conteudo/experiencias/suporte.ts: campo que não existe: "descricao"']);
  });
});

describe('campos do projeto (R-03)', () => {
  const MINIMO = {
    titulo: { pt: 'Loja fictícia', en: 'Fictional store' },
    resumo: { pt: 'Um resumo.', en: 'A summary.' },
    estado: 'em-construcao',
  };
  const comErros = (projeto: Record<string, unknown>) =>
    erros(arquivos({ 'projetos/loja.ts': { ...MINIMO, ...projeto } }));

  it('aceita o projeto só com o título, o resumo e o estado', () => {
    expect(comErros({})).toEqual([]);
  });

  it.each([['titulo'], ['resumo'], ['estado']])('recusa o projeto sem %s', (campo) => {
    expect(comErros({ [campo]: undefined })).toEqual([
      `conteudo/projetos/loja.ts: ${campo}: obrigatório, e está faltando`,
    ]);
  });

  it('aceita o resumo com 90 caracteres em cada idioma', () => {
    expect(comErros({ resumo: { pt: 'a'.repeat(90), en: 'a'.repeat(90) } })).toEqual([]);
  });

  it.each([['pt'], ['en']])('recusa o resumo com 91 caracteres em %s', (idioma) => {
    expect(comErros({ resumo: { ...MINIMO.resumo, [idioma]: 'a'.repeat(91) } })).toEqual([
      `conteudo/projetos/loja.ts: resumo.${idioma}: precisa ter até 90 caracteres`,
    ]);
  });

  it('recusa o resumo num idioma só', () => {
    expect(comErros({ resumo: { pt: 'Um resumo.' } })).toEqual([
      'conteudo/projetos/loja.ts: resumo.en: obrigatório, e está faltando',
    ]);
  });

  it.each([['em-inicio'], ['em-construcao'], ['concluido'], ['arquivado']])(
    'aceita o estado %s',
    (estado) => {
      expect(comErros({ estado })).toEqual([]);
    },
  );

  it.each([['cartao'], ['cubos'], ['moedas'], ['esferas']])(
    'aceita a ilustração %s, e a passa às páginas',
    (ilustracao) => {
      const resultado = validarConteudo(
        PASTA,
        arquivos({ 'projetos/loja.ts': { ...MINIMO, ilustracao } }),
      );

      expect(resultado.ok && resultado.valor.projetos[0]?.ilustracao).toBe(ilustracao);
    },
  );

  it('recusa a ilustração fora da lista, e diz quais existem', () => {
    expect(comErros({ ilustracao: 'foguete' })).toEqual([
      'conteudo/projetos/loja.ts: ilustracao: precisa ser um destes: "cartao", "cubos", "moedas", "esferas"',
    ]);
  });

  it.each([['problema'], ['oQueFiz'], ['decisao'], ['aprendizado'], ['feitoComIa']])(
    '%s não existe mais: o build recusa',
    (campo) => {
      expect(comErros({ [campo]: { pt: 'Um texto.', en: 'A text.' } })).toEqual([
        `conteudo/projetos/loja.ts: campo que não existe: "${campo}"`,
      ]);
    },
  );
});

describe('tecnologias planejadas (R-03)', () => {
  const comErros = (projeto: Record<string, unknown>) =>
    erros(arquivos({ 'projetos/loja.ts': { ...PROJETO, ...projeto } }));

  it('aceita a lista das planejadas, separada das usadas', () => {
    expect(comErros({ tecnologiasPlanejadas: ['Docker'] })).toEqual([]);
  });

  it('recusa a lista das planejadas vazia', () => {
    expect(comErros({ tecnologiasPlanejadas: [] })).toEqual([
      'conteudo/projetos/loja.ts: tecnologiasPlanejadas: precisa de pelo menos um item',
    ]);
  });

  it('recusa a planejada que já está entre as usadas, mesmo com outras maiúsculas', () => {
    expect(comErros({ tecnologias: ['Java'], tecnologiasPlanejadas: ['JAVA'] })).toEqual([
      'conteudo/projetos/loja.ts: tecnologiasPlanejadas[0]: "JAVA" já está nas tecnologias deste projeto',
    ]);
  });

  it('recusa a mesma tecnologia duas vezes na mesma lista', () => {
    expect(comErros({ tecnologias: ['Java', 'React', 'Java'] })).toEqual([
      'conteudo/projetos/loja.ts: tecnologias[2]: "Java" já está nas tecnologias deste projeto',
    ]);
  });
});

describe('projeto de finanças (R-03)', () => {
  it.each([[true], [false]])('aceita financas: %s', (financas) => {
    expect(erros(arquivos({ 'projetos/loja.ts': { ...PROJETO, financas } }))).toEqual([]);
  });

  it('recusa a frase de antes, que virou uma marca', () => {
    const projeto = { ...PROJETO, financas: { pt: 'Uma frase.', en: 'A sentence.' } };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: financas: precisa ser true ou false',
    ]);
  });
});

describe('nome de cliente ou empresa (R-03, R-05)', () => {
  const AUTORIZACAO = { data: '2026-01-15', forma: 'por e-mail' };
  const SEM_AUTORIZACAO =
    'só entra com a autorização registrada: a data e a forma, como autorizacao: { data: "2026-01-15", forma: "por e-mail" }';

  it('aceita o projeto com o cliente autorizado', () => {
    const projeto = { ...PROJETO, cliente: { nome: 'Cliente Fictício', autorizacao: AUTORIZACAO } };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([]);
  });

  it('o nome do cliente sem a autorização faz o build falhar', () => {
    const projeto = { ...PROJETO, cliente: { nome: 'Cliente Fictício' } };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      `conteudo/projetos/loja.ts: cliente.autorizacao: ${SEM_AUTORIZACAO}`,
    ]);
  });

  it('acusa o nome do cliente escrito como texto, sem a autorização', () => {
    const projeto = { ...PROJETO, cliente: 'Cliente Fictício' };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: cliente: precisa ser um objeto, entre { }',
    ]);
  });

  it('acusa o nome da empresa escrito como texto, sem a autorização', () => {
    const experiencia = { ...EXPERIENCIA, empresa: 'Empresa Fictícia' };

    expect(erros(arquivos({ 'experiencias/suporte.ts': experiencia }))).toEqual([
      'conteudo/experiencias/suporte.ts: empresa: precisa ser um objeto, entre { }',
    ]);
  });

  it('acusa o nome do cliente vazio', () => {
    const projeto = { ...PROJETO, cliente: { nome: '', autorizacao: AUTORIZACAO } };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: cliente.nome: está vazio',
    ]);
  });

  it('acusa um campo a mais no cliente', () => {
    const projeto = {
      ...PROJETO,
      cliente: { nome: 'Cliente Fictício', autorizacao: AUTORIZACAO, apelido: 'CF' },
    };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: cliente: campo que não existe: "apelido"',
    ]);
  });

  it('acusa a forma só com espaços', () => {
    const projeto = {
      ...PROJETO,
      cliente: { nome: 'Cliente Fictício', autorizacao: { ...AUTORIZACAO, forma: '   ' } },
    };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: cliente.autorizacao.forma: está vazio',
    ]);
  });

  it('acusa um campo a mais na autorização', () => {
    const projeto = {
      ...PROJETO,
      cliente: { nome: 'Cliente Fictício', autorizacao: { ...AUTORIZACAO, quem: 'Fulana' } },
    };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: cliente.autorizacao: campo que não existe: "quem"',
    ]);
  });

  it('aceita o 29 de fevereiro de um ano bissexto', () => {
    const projeto = {
      ...PROJETO,
      cliente: { nome: 'Cliente Fictício', autorizacao: { ...AUTORIZACAO, data: '2024-02-29' } },
    };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([]);
  });

  it('a autorização não chega às páginas: o projeto validado leva só o nome do cliente', () => {
    const projeto = { ...PROJETO, cliente: { nome: 'Cliente Fictício', autorizacao: AUTORIZACAO } };

    const resultado = validarConteudo(PASTA, arquivos({ 'projetos/loja.ts': projeto }));

    expect(resultado.ok && resultado.valor.projetos[0]?.cliente).toEqual({
      nome: 'Cliente Fictício',
    });
  });

  it('a autorização não chega às páginas: a experiência validada leva só o nome da empresa', () => {
    const experiencia = {
      ...EXPERIENCIA,
      empresa: { nome: 'Empresa Fictícia', autorizacao: AUTORIZACAO },
    };

    const resultado = validarConteudo(PASTA, arquivos({ 'experiencias/suporte.ts': experiencia }));

    expect(resultado.ok && resultado.valor.experiencias[0]?.empresa).toEqual({
      nome: 'Empresa Fictícia',
    });
  });

  it('acusa a autorização escrita só como "sim"', () => {
    const projeto = { ...PROJETO, cliente: { nome: 'Cliente Fictício', autorizacao: 'sim' } };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: cliente.autorizacao: precisa ser um objeto, entre { }',
    ]);
  });

  it('acusa a autorização sem a forma', () => {
    const projeto = {
      ...PROJETO,
      cliente: { nome: 'Cliente Fictício', autorizacao: { data: '2026-01-15' } },
    };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: cliente.autorizacao.forma: obrigatório, e está faltando',
    ]);
  });

  it('acusa a autorização sem a data', () => {
    const projeto = {
      ...PROJETO,
      cliente: { nome: 'Cliente Fictício', autorizacao: { forma: 'por e-mail' } },
    };

    expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
      'conteudo/projetos/loja.ts: cliente.autorizacao.data: obrigatório, e está faltando',
    ]);
  });

  it.each([['15/01/2026'], ['2026-01'], ['2026-02-30'], ['2026-13-01']])(
    'acusa a data da autorização "%s"',
    (data) => {
      const projeto = {
        ...PROJETO,
        cliente: { nome: 'Cliente Fictício', autorizacao: { ...AUTORIZACAO, data } },
      };

      expect(erros(arquivos({ 'projetos/loja.ts': projeto }))).toEqual([
        'conteudo/projetos/loja.ts: cliente.autorizacao.data: precisa ser um dia que existe, no formato AAAA-MM-DD, como 2026-01-15',
      ]);
    },
  );

  it('aceita a experiência com a empresa autorizada', () => {
    const experiencia = {
      ...EXPERIENCIA,
      empresa: { nome: 'Empresa Fictícia', autorizacao: AUTORIZACAO },
    };

    expect(erros(arquivos({ 'experiencias/suporte.ts': experiencia }))).toEqual([]);
  });

  it('o nome da empresa sem a autorização faz o build falhar', () => {
    const experiencia = { ...EXPERIENCIA, empresa: { nome: 'Empresa Fictícia' } };

    expect(erros(arquivos({ 'experiencias/suporte.ts': experiencia }))).toEqual([
      `conteudo/experiencias/suporte.ts: empresa.autorizacao: ${SEM_AUTORIZACAO}`,
    ]);
  });
});

describe('todos os erros de uma vez', () => {
  it('lista os problemas de cada arquivo, na ordem dos caminhos', () => {
    const lidos = arquivos({
      'projetos/loja.ts': { ...PROJETO, inicio: 'ontem' },
      'habilidades/java.ts': { ...HABILIDADE, nome: '' },
    });

    expect(erros(lidos)).toEqual([
      'conteudo/habilidades/java.ts: nome: está vazio',
      'conteudo/projetos/loja.ts: inicio: precisa estar no formato AAAA-MM, como 2025-03',
    ]);
  });
});

describe('marca de exemplo', () => {
  it('só aceita true, e diz como tirar a marca', () => {
    const habilidade = { ...HABILIDADE, exemplo: false };

    expect(erros(arquivos({ 'habilidades/java.ts': habilidade }))).toEqual([
      'conteudo/habilidades/java.ts: exemplo: use exemplo: true, ou apague a linha',
    ]);
  });
});

describe('exemplo na produção', () => {
  function validado(trocas: Record<string, unknown>) {
    const resultado = validarConteudo(PASTA, arquivos(trocas));
    if (!resultado.ok) throw new Error(resultado.erros.join('\n'));
    return resultado.valor;
  }

  it('deixa passar o conteúdo sem marca', () => {
    const conteudo = validado({});

    expect(semExemplos(PASTA, conteudo)).toEqual({ ok: true, valor: conteudo });
  });

  it('barra o item marcado, citando o arquivo', () => {
    const conteudo = validado({ 'habilidades/java.ts': { ...HABILIDADE, exemplo: true } });

    expect(semExemplos(PASTA, conteudo)).toEqual({
      ok: false,
      erros: [
        'conteudo/habilidades/java.ts: exemplo: conteúdo de exemplo não vai para a produção; troque pelo real e apague a linha "exemplo: true"',
      ],
    });
  });

  it('barra o site.ts marcado', () => {
    const conteudo = validado({ 'site.ts': { ...SITE, exemplo: true } });

    expect(semExemplos(PASTA, conteudo)).toEqual({
      ok: false,
      erros: [
        'conteudo/site.ts: exemplo: conteúdo de exemplo não vai para a produção; troque pelo real e apague a linha "exemplo: true"',
      ],
    });
  });

  it('lista todos os marcados, de cada pasta', () => {
    const conteudo = validado({
      'projetos/loja.ts': { ...PROJETO, exemplo: true },
      'experiencias/suporte.ts': { ...EXPERIENCIA, exemplo: true },
      'certificacoes/curso.ts': { ...CERTIFICACAO, exemplo: true },
    });

    const resultado = semExemplos(PASTA, conteudo);

    expect(!resultado.ok && resultado.erros.map((erro) => erro.split(':')[0])).toEqual([
      'conteudo/certificacoes/curso.ts',
      'conteudo/experiencias/suporte.ts',
      'conteudo/projetos/loja.ts',
    ]);
  });
});

describe('topo (R-01)', () => {
  const comTopo = (topo: object) =>
    arquivos({ 'site.ts': { ...SITE, topo: { ...SITE.topo, ...topo } } });

  it('aceita a frase com 90 caracteres em cada idioma', () => {
    expect(erros(comTopo({ frase: { pt: 'a'.repeat(90), en: 'a'.repeat(90) } }))).toEqual([]);
  });

  it('conta uma letra com acento como um caractere, escrita de um jeito ou de outro', () => {
    const frase = { pt: 'ã'.repeat(90).normalize('NFD'), en: 'a' };

    expect(erros(comTopo({ frase }))).toEqual([]);
  });

  it.each([['pt'], ['en']])('recusa a frase com 91 caracteres em %s', (idioma) => {
    expect(erros(comTopo({ frase: { ...SITE.topo.frase, [idioma]: 'a'.repeat(91) } }))).toEqual([
      `conteudo/site.ts: topo.frase.${idioma}: precisa ter até 90 caracteres`,
    ]);
  });

  it('aceita o prompt com 40 caracteres em cada idioma, e passa o texto às páginas', () => {
    const prompt = { pt: 'a'.repeat(40), en: 'b'.repeat(40) };
    const resultado = validarConteudo(PASTA, comTopo({ prompt }));

    expect(resultado.ok && resultado.valor.site.topo.prompt).toEqual(prompt);
  });

  it('aceita o topo sem o prompt', () => {
    expect(erros(comTopo({ prompt: undefined }))).toEqual([]);
  });

  it.each([
    [
      'com 41 caracteres em pt',
      { pt: 'a'.repeat(41), en: 'a' },
      'pt: precisa ter até 40 caracteres',
    ],
    [
      'com 41 caracteres em en',
      { pt: 'a', en: 'a'.repeat(41) },
      'en: precisa ter até 40 caracteres',
    ],
    ['só com espaços', { pt: '  ', en: 'a' }, 'pt: está vazio'],
    ['num idioma só', { pt: 'a' }, 'en: obrigatório, e está faltando'],
  ])('recusa o prompt %s', (_caso, prompt, erro) => {
    expect(erros(comTopo({ prompt }))).toEqual([`conteudo/site.ts: topo.prompt.${erro}`]);
  });

  it('aceita o topo sem as tecnologias', () => {
    expect(erros(comTopo({ tecnologias: undefined }))).toEqual([]);
  });

  it('as tecnologias chegam às páginas na ordem escrita', () => {
    const resultado = validarConteudo(PASTA, comTopo({ tecnologias: ['Java', 'React'] }));

    expect(resultado.ok && resultado.valor.site.topo.tecnologias).toEqual(['Java', 'React']);
  });

  it('recusa a lista de tecnologias vazia', () => {
    expect(erros(comTopo({ tecnologias: [] }))).toEqual([
      'conteudo/site.ts: topo.tecnologias: precisa de pelo menos um item',
    ]);
  });

  it('recusa a mesma tecnologia duas vezes, também com outras maiúsculas', () => {
    expect(erros(comTopo({ tecnologias: ['Java', 'JAVA', 'React', 'react'] }))).toEqual([
      'conteudo/site.ts: topo.tecnologias[1]: "JAVA" já está nesta lista',
      'conteudo/site.ts: topo.tecnologias[3]: "react" já está nesta lista',
    ]);
  });
});

describe('ecossistema (R-37)', () => {
  const FRASE = { pt: 'recebe o pagamento.', en: 'receives the payment.' };
  const LOJA = { projeto: 'loja', frase: FRASE };
  const BANCO = { projeto: 'banco', frase: FRASE };
  const com = (ecossistema: unknown, trocas: Record<string, unknown> = {}) =>
    arquivos({
      'projetos/banco.ts': PROJETO,
      ...trocas,
      'site.ts': { ...SITE, ecossistema },
    });

  it('aceita o site sem o ecossistema', () => {
    expect(erros(com(undefined))).toEqual([]);
  });

  it('as paradas chegam às páginas na ordem escrita, e não na dos projetos', () => {
    const resultado = validarConteudo(PASTA, com({ ligacao: 'planejada', paradas: [LOJA, BANCO] }));

    expect(
      resultado.ok && resultado.valor.site.ecossistema?.paradas.map(({ projeto }) => projeto),
    ).toEqual(['loja', 'banco']);
  });

  it.each([['planejada'], ['pronta']])('aceita a ligação %s', (ligacao) => {
    expect(erros(com({ ligacao, paradas: [LOJA, BANCO] }))).toEqual([]);
  });

  it('recusa o ecossistema que não diz como está a ligação', () => {
    expect(erros(com({ paradas: [LOJA, BANCO] }))).toEqual([
      'conteudo/site.ts: ecossistema.ligacao: diga "planejada" enquanto os projetos não conversam de verdade; "pronta", só depois',
    ]);
  });

  it('recusa a ligação fora da lista', () => {
    expect(erros(com({ ligacao: 'quase', paradas: [LOJA, BANCO] }))).toEqual([
      'conteudo/site.ts: ecossistema.ligacao: precisa ser um destes: "planejada", "pronta"',
    ]);
  });

  it('recusa a parada de um projeto que não existe, e diz o que escrever', () => {
    expect(
      erros(com({ ligacao: 'planejada', paradas: [LOJA, { projeto: 'risco', frase: FRASE }] })),
    ).toEqual([
      'conteudo/site.ts: ecossistema.paradas[1].projeto: "risco" não existe em conteudo/projetos/; use o nome do arquivo do projeto, sem o .ts, ou apague esta parada',
    ]);
  });

  it('o projeto que existe com erro não conta como inexistente: só o erro dele aparece', () => {
    expect(
      erros(
        com(
          { ligacao: 'planejada', paradas: [LOJA, BANCO] },
          { 'projetos/banco.ts': { ...PROJETO, estado: undefined } },
        ),
      ),
    ).toEqual(['conteudo/projetos/banco.ts: estado: obrigatório, e está faltando']);
  });

  it('recusa o mesmo projeto em duas paradas', () => {
    expect(erros(com({ ligacao: 'planejada', paradas: [LOJA, BANCO, LOJA] }))).toEqual([
      'conteudo/site.ts: ecossistema.paradas[2].projeto: "loja" já é outra parada',
    ]);
  });

  it('recusa a lista de paradas vazia', () => {
    expect(erros(com({ ligacao: 'planejada', paradas: [] }))).toEqual([
      'conteudo/site.ts: ecossistema.paradas: precisa de pelo menos um item',
    ]);
  });

  it.each([
    ['ecossistema', { ligacao: 'planejada', paradas: [LOJA, BANCO], destino: 'x' }, 'destino'],
    [
      'ecossistema.paradas[1]',
      { ligacao: 'planejada', paradas: [LOJA, { ...BANCO, metdo: true }] },
      'metdo',
    ],
  ])('recusa o campo com erro de digitação em %s', (onde, ecossistema, campo) => {
    expect(erros(com(ecossistema))).toEqual([
      `conteudo/site.ts: ${onde}: campo que não existe: "${campo}"`,
    ]);
  });

  it('recusa a frase num idioma só', () => {
    expect(
      erros(com({ ligacao: 'planejada', paradas: [LOJA, { ...BANCO, frase: { pt: 'x' } }] })),
    ).toEqual(['conteudo/site.ts: ecossistema.paradas[1].frase.en: obrigatório, e está faltando']);
  });

  it('recusa a parada sem a frase', () => {
    expect(erros(com({ ligacao: 'planejada', paradas: [{ projeto: 'loja' }] }))).toEqual([
      'conteudo/site.ts: ecossistema.paradas[0].frase: obrigatório, e está faltando',
    ]);
  });

  it('aceita uma parada marcada como o método, e passa a marca às páginas', () => {
    const resultado = validarConteudo(
      PASTA,
      com({ ligacao: 'planejada', paradas: [LOJA, { ...BANCO, metodo: true }] }),
    );

    expect(
      resultado.ok && resultado.valor.site.ecossistema?.paradas.map(({ metodo }) => metodo),
    ).toEqual([undefined, true]);
  });

  it('recusa a segunda parada com metodo: true', () => {
    expect(
      erros(
        com({
          ligacao: 'planejada',
          paradas: [
            { ...LOJA, metodo: true },
            { ...BANCO, metodo: true },
          ],
        }),
      ),
    ).toEqual([
      'conteudo/site.ts: ecossistema.paradas[1].metodo: só uma parada pode ter metodo: true, e "loja" já tem',
    ]);
  });

  it('recusa metodo: false, que não marca nada', () => {
    expect(
      erros(com({ ligacao: 'planejada', paradas: [LOJA, { ...BANCO, metodo: false }] })),
    ).toEqual([
      'conteudo/site.ts: ecossistema.paradas[1].metodo: use metodo: true, ou apague a linha',
    ]);
  });
});

describe('quem constrói (R-38)', () => {
  const com = (quemConstroi: unknown) => arquivos({ 'site.ts': { ...SITE, quemConstroi } });
  const MENSAGEM = {
    pt: 'Trabalho com IA, e não só com IA generativa.',
    en: 'I work with AI every day.',
  };

  it('a mensagem e os bots chegam às páginas como foram escritos', () => {
    const resultado = validarConteudo(PASTA, com(SITE.quemConstroi));

    expect(resultado.ok && resultado.valor.site.quemConstroi).toEqual(SITE.quemConstroi);
  });

  it('recusa o site sem quem constrói', () => {
    expect(erros(com(undefined))).toEqual([
      'conteudo/site.ts: quemConstroi: obrigatório, e está faltando',
    ]);
  });

  it.each([['mensagem'], ['quemDecide']])('recusa a falta de %s', (campo) => {
    expect(erros(com({ ...SITE.quemConstroi, [campo]: undefined }))).toEqual([
      `conteudo/site.ts: quemConstroi.${campo}: obrigatório, e está faltando`,
    ]);
  });

  it.each([['mensagem'], ['quemDecide']])('recusa %s num idioma só', (campo) => {
    expect(erros(com({ ...SITE.quemConstroi, [campo]: { pt: 'Um texto.' } }))).toEqual([
      `conteudo/site.ts: quemConstroi.${campo}.en: obrigatório, e está faltando`,
    ]);
  });

  it.each([['lead'], ['designer'], ['builder'], ['revisao']])('recusa a falta do bot %s', (bot) => {
    const bots = { ...SITE.quemConstroi.bots, [bot]: undefined };

    expect(erros(com({ ...SITE.quemConstroi, bots }))).toEqual([
      `conteudo/site.ts: quemConstroi.bots.${bot}: obrigatório, e está faltando`,
    ]);
  });

  it.each([
    ['', { ...SITE.quemConstroi, destque: MENSAGEM }, 'destque'],
    [
      '.bots.lead',
      {
        ...SITE.quemConstroi,
        bots: { ...SITE.quemConstroi.bots, lead: { ...SITE.quemConstroi.bots.lead, cor: 'x' } },
      },
      'cor',
    ],
    ['.mensagem', { ...SITE.quemConstroi, mensagem: { ...MENSAGEM, es: 'x' } }, 'es'],
  ])('recusa o campo que não existe em quemConstroi%s', (onde, quemConstroi, campo) => {
    expect(erros(com(quemConstroi))).toEqual([
      `conteudo/site.ts: quemConstroi${onde}: campo que não existe: "${campo}"`,
    ]);
  });

  it('recusa um quinto bot', () => {
    const bots = { ...SITE.quemConstroi.bots, tester: SITE.quemConstroi.bots.lead };

    expect(erros(com({ ...SITE.quemConstroi, bots }))).toEqual([
      'conteudo/site.ts: quemConstroi.bots: campo que não existe: "tester"',
    ]);
  });

  it.each([['nome'], ['funcao']])('recusa o bot sem %s num dos idiomas', (campo) => {
    const lead = { ...SITE.quemConstroi.bots.lead, [campo]: { pt: 'Lead' } };
    const bots = { ...SITE.quemConstroi.bots, lead };

    expect(erros(com({ ...SITE.quemConstroi, bots }))).toEqual([
      `conteudo/site.ts: quemConstroi.bots.lead.${campo}.en: obrigatório, e está faltando`,
    ]);
  });

  it('aceita o destaque que aparece uma vez na mensagem de cada idioma', () => {
    const destaque = { pt: 'generativa', en: 'with AI' };

    expect(erros(com({ ...SITE.quemConstroi, mensagem: MENSAGEM, destaque }))).toEqual([]);
  });

  it('recusa o destaque que não está na mensagem, e diz o idioma', () => {
    const destaque = { pt: 'generativa', en: 'With AI' };

    expect(erros(com({ ...SITE.quemConstroi, mensagem: MENSAGEM, destaque }))).toEqual([
      'conteudo/site.ts: quemConstroi.destaque.en: precisa ser um trecho da mensagem em en, escrito igual',
    ]);
  });

  it('o destaque vale com o acento e o espaço escritos de outro jeito, e chega igual à mensagem', () => {
    const mensagem = { pt: 'A minha adaptação\n  com IA.', en: 'My way\u00a0with AI.' };
    const destaque = { pt: 'adaptação com IA'.normalize('NFD'), en: 'way with AI' };
    const resultado = validarConteudo(PASTA, com({ ...SITE.quemConstroi, mensagem, destaque }));

    expect(resultado.ok && resultado.valor.site.quemConstroi).toMatchObject({
      mensagem: { pt: 'A minha adaptação com IA.', en: 'My way with AI.' },
      destaque: { pt: 'adaptação com IA', en: 'way with AI' },
    });
  });

  it.each([['IA e IA'], ['IAIA'], ['Uso IAIA']])(
    'a repetição no começo ou colada também é recusada (%s)',
    (pt) => {
      const quemConstroi = {
        ...SITE.quemConstroi,
        mensagem: { ...MENSAGEM, pt },
        destaque: { pt: 'IA', en: 'with AI' },
      };

      expect(erros(com(quemConstroi))).toEqual([
        expect.stringContaining('quemConstroi.destaque.pt: aparece mais de uma vez'),
      ]);
    },
  );

  it('a repetição que se sobrepõe também é recusada', () => {
    const mensagem = { ...MENSAGEM, pt: 'anana' };
    const destaque = { pt: 'ana', en: 'with AI' };

    expect(erros(com({ ...SITE.quemConstroi, mensagem, destaque }))).toHaveLength(1);
  });

  it('o destaque vazio num idioma não esconde o erro do outro', () => {
    const destaque = { pt: ' ', en: 'fora' };

    expect(erros(com({ ...SITE.quemConstroi, mensagem: MENSAGEM, destaque }))).toEqual([
      'conteudo/site.ts: quemConstroi.destaque.en: precisa ser um trecho da mensagem em en, escrito igual',
      'conteudo/site.ts: quemConstroi.destaque.pt: está vazio',
    ]);
  });

  it('a repetição escondida por uma quebra de linha na mensagem também é recusada', () => {
    const mensagem = { ...MENSAGEM, pt: 'Crio com IA e reviso com\n  IA.' };
    const destaque = { pt: 'com IA', en: 'with AI' };

    expect(erros(com({ ...SITE.quemConstroi, mensagem, destaque }))).toEqual([
      'conteudo/site.ts: quemConstroi.destaque.pt: aparece mais de uma vez na mensagem em pt; escreva um trecho maior, que apareça uma vez só',
    ]);
  });

  it('recusa o destaque que aparece duas vezes na mensagem', () => {
    const destaque = { pt: 'com IA', en: 'with AI' };

    expect(erros(com({ ...SITE.quemConstroi, mensagem: MENSAGEM, destaque }))).toEqual([
      'conteudo/site.ts: quemConstroi.destaque.pt: aparece mais de uma vez na mensagem em pt; escreva um trecho maior, que apareça uma vez só',
    ]);
  });

  it('com a mensagem faltando num idioma, acusa só a falta dela', () => {
    const quemConstroi = {
      ...SITE.quemConstroi,
      mensagem: { pt: MENSAGEM.pt },
      destaque: { pt: 'generativa', en: 'with AI' },
    };

    expect(erros(com(quemConstroi))).toEqual([
      'conteudo/site.ts: quemConstroi.mensagem.en: obrigatório, e está faltando',
    ]);
  });
});

describe('grupos de temas da certificação (R-19)', () => {
  const TEMA = { pt: 'Testes', en: 'Testing' };
  const GRUPO = { nome: { pt: 'Qualidade', en: 'Quality' }, temas: [TEMA] };
  const comGrupos = (grupos: unknown) =>
    erros(arquivos({ 'certificacoes/curso.ts': { ...CERTIFICACAO, grupos } }));

  it('aceita mais de um grupo, cada um com o nome e os temas', () => {
    expect(comGrupos([GRUPO, { nome: { pt: 'Redes', en: 'Networks' }, temas: [TEMA] }])).toEqual(
      [],
    );
  });

  it('recusa a certificação sem os grupos', () => {
    expect(comGrupos(undefined)).toEqual([
      'conteudo/certificacoes/curso.ts: grupos: obrigatório, e está faltando',
    ]);
  });

  it('recusa a lista de grupos vazia: não haveria fita', () => {
    expect(comGrupos([])).toEqual([
      'conteudo/certificacoes/curso.ts: grupos: precisa de pelo menos um item',
    ]);
  });

  it('recusa o grupo sem nenhum tema: a fita ficaria vazia', () => {
    expect(comGrupos([GRUPO, { ...GRUPO, temas: [] }])).toEqual([
      'conteudo/certificacoes/curso.ts: grupos[1].temas: precisa de pelo menos um item',
    ]);
  });

  it('recusa o campo que não existe no grupo', () => {
    expect(comGrupos([{ ...GRUPO, cor: 'x' }])).toEqual([
      'conteudo/certificacoes/curso.ts: grupos[0]: campo que não existe: "cor"',
    ]);
  });

  it('recusa o grupo sem nome', () => {
    expect(comGrupos([{ temas: [TEMA] }])).toEqual([
      'conteudo/certificacoes/curso.ts: grupos[0].nome: obrigatório, e está faltando',
    ]);
  });

  it('recusa o nome do grupo num idioma só', () => {
    expect(comGrupos([{ ...GRUPO, nome: { pt: 'Qualidade' } }])).toEqual([
      'conteudo/certificacoes/curso.ts: grupos[0].nome.en: obrigatório, e está faltando',
    ]);
  });

  it('recusa o tema num idioma só, e diz o grupo e o tema', () => {
    expect(comGrupos([{ ...GRUPO, temas: [TEMA, { pt: 'Redes' }] }])).toEqual([
      'conteudo/certificacoes/curso.ts: grupos[0].temas[1].en: obrigatório, e está faltando',
    ]);
  });

  it('os temas fora de um grupo não existem mais: o build recusa', () => {
    expect(
      erros(arquivos({ 'certificacoes/curso.ts': { ...CERTIFICACAO, temas: [TEMA] } })),
    ).toEqual(['conteudo/certificacoes/curso.ts: campo que não existe: "temas"']);
  });
});

describe('sobre mim, prêmio e certificações (R-19)', () => {
  const PREMIO = {
    colocacao: 2,
    evento: { pt: 'no Evento Fictício', en: 'at the Sample Event' },
    duracao: { pt: '24 horas', en: '24 hours' },
    valor: { pt: 'Prêmio de exemplo', en: 'Sample prize' },
    frase: { pt: 'o que foi feito.', en: 'what was done.' },
    link: 'https://exemplo.test/publicacao',
  };
  const comSobreMim = (sobreMim: object) => arquivos({ 'site.ts': { ...SITE, sobreMim } });
  const comPremio = (premio: object) => comSobreMim({ ...SITE.sobreMim, premio });

  const paragrafo = (pt: number, en: number) => ({ pt: 'a'.repeat(pt), en: 'a'.repeat(en) });
  const comTexto = (...texto: unknown[]) => erros(comSobreMim({ ...SITE.sobreMim, texto }));

  it('o texto do sobre mim tem até 400 caracteres em cada idioma', () => {
    expect(comTexto(paragrafo(400, 400))).toEqual([]);
    expect(comTexto(paragrafo(401, 400))).toEqual([
      'conteudo/site.ts: sobreMim.texto: precisa ter até 400 caracteres em pt, somando os parágrafos; tem 401',
    ]);
    expect(comTexto(paragrafo(400, 401))).toEqual([
      'conteudo/site.ts: sobreMim.texto: precisa ter até 400 caracteres em en, somando os parágrafos; tem 401',
    ]);
  });

  it('os 400 caracteres somam os três parágrafos', () => {
    expect(comTexto(paragrafo(200, 9), paragrafo(150, 9), paragrafo(50, 9))).toEqual([]);
    expect(comTexto(paragrafo(200, 9), paragrafo(150, 9), paragrafo(51, 9))).toEqual([
      'conteudo/site.ts: sobreMim.texto: precisa ter até 400 caracteres em pt, somando os parágrafos; tem 401',
    ]);
  });

  it('recusa o quarto parágrafo', () => {
    const p = paragrafo(9, 9);

    expect(comTexto(p, p, p, p)).toEqual([
      'conteudo/site.ts: sobreMim.texto: precisa ter até 3 parágrafos',
    ]);
  });

  it.each([['Um.\n\nDois.'], ['Um.\n   \nDois.']])(
    'recusa a linha em branco dentro de um parágrafo: a página juntaria os dois (%j)',
    (pt) => {
      expect(comTexto({ pt, en: 'One.' })).toEqual([
        'conteudo/site.ts: sobreMim.texto[0].pt: tem uma linha em branco; faça de cada parágrafo um item da lista',
      ]);
    },
  );

  it('a linha em branco nas pontas do parágrafo não conta', () => {
    expect(comTexto({ pt: '\n\nUm texto.\n\n', en: 'A text.' })).toEqual([]);
  });

  it('os 400 contam o que se vê: o acento separado, a quebra de linha com recuo e o emoji são um', () => {
    const pt = `${'ã'.repeat(397).normalize('NFD')}\n    a😀`;

    expect(comTexto({ pt, en: 'A text.' })).toEqual([]);
  });

  it('recusa a lista de parágrafos vazia', () => {
    expect(comTexto()).toEqual(['conteudo/site.ts: sobreMim.texto: precisa de pelo menos um item']);
  });

  it('recusa o parágrafo num idioma só, e diz qual', () => {
    expect(comTexto(paragrafo(9, 9), { pt: 'Um texto.' })).toEqual([
      'conteudo/site.ts: sobreMim.texto[1].en: obrigatório, e está faltando',
    ]);
  });

  it('o prêmio chega às páginas como foi escrito', () => {
    const resultado = validarConteudo(PASTA, comPremio(PREMIO));

    if (!resultado.ok) throw new Error(resultado.erros.join('\n'));
    expect(resultado.valor.site.sobreMim.premio).toEqual(PREMIO);
  });

  it('aceita o prêmio sem link', () => {
    expect(erros(comPremio({ ...PREMIO, link: undefined }))).toEqual([]);
  });

  it('aceita o sobre mim sem o texto: a pessoa pode ter só as soft skills', () => {
    expect(erros(comSobreMim({ softSkills: SITE.sobreMim.softSkills }))).toEqual([]);
  });

  it.each([['colocacao'], ['evento'], ['duracao'], ['valor'], ['frase']])(
    'recusa o prêmio sem %s',
    (campo) => {
      expect(erros(comPremio({ ...PREMIO, [campo]: undefined }))).toEqual([
        `conteudo/site.ts: sobreMim.premio.${campo}: obrigatório, e está faltando`,
      ]);
    },
  );

  it.each([['evento'], ['duracao'], ['valor'], ['frase']])(
    'recusa o prêmio com %s num idioma só',
    (campo) => {
      expect(erros(comPremio({ ...PREMIO, [campo]: { pt: 'texto' } }))).toEqual([
        `conteudo/site.ts: sobreMim.premio.${campo}.en: obrigatório, e está faltando`,
      ]);
    },
  );

  it.each([[0], [1.5]])('recusa a colocação %s', (colocacao) => {
    expect(erros(comPremio({ ...PREMIO, colocacao }))).toEqual([
      'conteudo/site.ts: sobreMim.premio.colocacao: precisa ser um número inteiro maior que zero',
    ]);
  });

  it('o nome do time não tem campo: o build recusa', () => {
    expect(erros(comPremio({ ...PREMIO, time: 'Time Fictício' }))).toEqual([
      'conteudo/site.ts: sobreMim.premio: campo que não existe: "time"',
    ]);
  });

  it('recusa javascript: no link do prêmio', () => {
    expect(erros(comPremio({ ...PREMIO, link: 'javascript:alert(1)' }))).toEqual([
      'conteudo/site.ts: sobreMim.premio.link: precisa ser um endereço que começa com https://',
    ]);
  });

  it.each([
    ['https://exemplo.test/publicacao?utm_source=share'],
    ['https://exemplo.test/publicacao/?rcm=abc'],
    ['https://exemplo.test/publicacao#utm_source=share'],
    ['https://exemplo.test/publicacao%3Futm_source=share'],
    ['https://exemplo.test/publicacao%3forigem=share'],
    ['https://exemplo.test/publicacao%23compartilhado'],
    ['https://exemplo.test/publicacao？origem=share'],
    ['https://exemplo.test/publicacao;utm_source=share'],
  ])('recusa %s: o link do prêmio não leva parâmetros de rastreamento', (link) => {
    expect(erros(comPremio({ ...PREMIO, link }))).toEqual([
      'conteudo/site.ts: sobreMim.premio.link: apague o endereço do "?" ou do "#" em diante: ali ficam os parâmetros de rastreamento',
    ]);
  });

  it.each([['concluidaEm'], ['horas'], ['link']])('aceita a certificação sem %s', (campo) => {
    const certificacao = { ...CERTIFICACAO, [campo]: undefined };

    expect(erros(arquivos({ 'certificacoes/curso.ts': certificacao }))).toEqual([]);
  });
});
