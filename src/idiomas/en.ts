// Textos de interface em inglês. O texto do conteúdo fica em conteudo/.
import type { Textos } from './tipos';

// O número por extenso; de 11 em diante, em algarismos.
const NUMEROS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** A frase da abertura dos projetos, com a mesma regra do português (pt.ts). */
function aberturaDosProjetos(quantos: number, comMetodo: boolean): string {
  const projetos =
    quantos === 1
      ? 'One financial system project'
      : `${NUMEROS[quantos - 1] ?? quantos} projects that form a financial system`;
  return comMetodo ? `${projetos}, and the method I build with.` : `${projetos}.`;
}

// O sufixo de cada ordinal: 1st, 2nd, 3rd, 4th, 11th.
// https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules
const SUFIXOS: Readonly<Record<Intl.LDMLPluralRule, string>> = {
  zero: 'th',
  one: 'st',
  two: 'nd',
  few: 'rd',
  many: 'th',
  other: 'th',
};

// O PluralRules nasce aqui dentro, e não ao carregar o módulo: assim ele não entra no idioma.js.
function ordinal(colocacao: number): string {
  const regra = new Intl.PluralRules('en', { type: 'ordinal' }).select(colocacao);
  return `${colocacao}${SUFIXOS[regra]}`;
}

export const en: Textos = {
  lang: 'en',
  secoes: {
    projetos: 'Projects',
    ecossistema: 'Ecosystem',
    'quem-constroi': 'Who builds',
    habilidades: 'Skills',
    experiencia: 'Experience',
    'sobre-mim': 'About me',
    certificacoes: 'Certifications',
    contato: 'Contact',
  },
  cabecalho: { aberto: 'Open to work' },
  idioma: { rotulo: 'Language' },
  menu: { rotulo: 'Sections', fechar: 'Close' },
  topo: {
    curriculo: 'Résumé (PDF)',
    avatar: 'avatar to\u00a0be\u00a0defined',
    foto: (nome) => `Photo of ${nome}`,
  },
  projetos: {
    abertura: aberturaDosProjetos,
    estados: {
      'em-inicio': 'Early stage',
      'em-construcao': 'In progress',
      concluido: 'Completed',
      arquivado: 'Archived',
    },
    codigo: 'Source code',
    codigoEmBreve: 'Source code coming soon',
    demonstracao: 'Live demo',
    doProjeto: (titulo) => `for ${titulo}`,
    tecnologias: 'Technologies',
    planejada: 'planned',
  },
  ecossistema: {
    abertura: (quantos, planejada) =>
      `${NUMEROS[quantos - 1] ?? quantos} projects that work together.${planejada ? ' The link between them is planned.' : ''}`,
  },
  quemConstroi: { derrubar: 'Drop letters' },
  habilidades: {
    abertura: 'The pieces I build with.',
    categorias: 'Categories',
    baguncar: 'Mess it up',
    montar: 'Build it all',
  },
  experiencia: {
    abertura: (quantas, aoMesmoTempo) =>
      `${NUMEROS[quantas - 1] ?? quantas} ${quantas === 1 ? 'job' : 'jobs'}${aoMesmoTempo ? ', at the same time' : ''}.`,
    // CLT é o contrato de trabalho do Brasil: quem lê de fora entende "Employee".
    clt: 'Employee',
    atual: 'current',
    desde: (inicio) => `since ${inicio}`,
    entre: (inicio, fim) => `${inicio} to ${fim}`,
  },
  sobre: {
    frase: 'Access granted.',
    ordinal,
    lugar: 'place',
    verPost: 'See the post',
    sobreOPremio: 'about the award',
    horas: (quantas) =>
      `${quantas.toLocaleString('en')} ${quantas === 1 ? 'hour' : 'hours'} of courses.`,
  },
  contato: {
    abertura: 'Shall we talk about a role?',
    copiar: 'Copy email',
    copiado: 'Email copied.',
    naoCopiado: 'Could not copy. Copy it by hand: the email is already selected.',
  },
  pecas: {
    api: 'API in Java with Spring Boot: receives and validates the payment',
  },
  rodape: {
    focoEm: 'focused on',
    email: 'Email',
    voltarAoTopo: 'Back to top',
  },
  naoEncontrada: {
    titulo: 'Page not found',
    mensagem: 'This page does not exist.',
    explicacao: 'The address may have changed. The rest of the site is up.',
    voltar: 'Back to home',
    verProjetos: 'See the projects',
  },
};
