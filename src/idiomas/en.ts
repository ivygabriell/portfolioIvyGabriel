// Textos de interface em inglês. O texto do conteúdo fica em conteudo/.
import type { Textos } from './tipos';

// O número por extenso; de 11 em diante, em algarismos.
const NUMEROS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** A frase da abertura dos projetos, com a mesma regra do português (pt.ts). */
function aberturaDosProjetos(quantos: number): string {
  if (quantos === 1) return 'One financial system project.';
  const areas = quantos === 3 ? ': payments, risk and banking' : '';
  return `${NUMEROS[quantos - 1] ?? quantos} projects that form a financial system${areas}.`;
}

export const en: Textos = {
  lang: 'en',
  secoes: {
    projetos: 'Projects',
    habilidades: 'Skills',
    experiencia: 'Experience',
    'sobre-mim': 'About me',
    contato: 'Contact',
  },
  idioma: { rotulo: 'Language' },
  menu: { rotulo: 'Sections', fechar: 'Close' },
  topo: { avatarADefinir: 'avatar to come', curriculo: 'Résumé (PDF)' },
  projetos: {
    abertura: aberturaDosProjetos,
    estados: { 'em-construcao': 'In progress', concluido: 'Completed', arquivado: 'Archived' },
    rotulos: {
      financas: 'Finance problem',
      problema: 'The problem',
      oQueFiz: 'What I did',
      decisao: 'Technical decision',
      aprendizado: 'What I learned',
    },
    cliente: 'Freelance client',
    detalhes: 'Details',
    codigo: 'Source code',
    demonstracao: 'Live demo',
    semDemonstracao: 'No live demo',
    doProjeto: (titulo) => `for ${titulo}`,
    tecnologias: 'Technologies',
    tecnologiasPlanejadas: 'Planned technologies',
    planejada: 'planned',
  },
  habilidades: {
    abertura: 'The pieces I build with.',
    contagem: (quantos) => (quantos === 1 ? '1 item' : `${quantos} items`),
    rede: 'linked in a network',
    redeCurta: 'networked',
  },
  experiencia: {
    abertura: 'Each job is a log entry.',
    niveis: { desenvolvimento: 'Development', suporte: 'Support' },
    clt: 'Employee',
    atual: 'present',
    depoisDoInicio: (temFim) => (temFim ? ' to ' : ' to present'),
  },
  contato: {
    abertura: 'Shall we talk about a role?',
    completo: 'System complete',
    copiar: 'Copy email',
    copiado: 'Email copied.',
    naoCopiado: 'Could not copy. Copy it by hand: the email is already selected.',
  },
  pecas: {
    api: 'API in Java with Spring Boot: receives and validates the payment',
    ci: 'CI: tests, builds and publishes',
    conteiner: 'Docker container: where the API runs',
    requisicao: 'HTTP request: the payment travels and comes back with the status',
    tela: 'Screen in React: the form of the sample payment',
  },
  rodape: {
    focoEm: 'focused on',
    email: 'Email',
    voltarAoTopo: 'Back to top',
    ateLogo: 'See you!',
  },
  naoEncontrada: {
    titulo: 'Page not found',
    mensagem: 'This page does not exist.',
    explicacao: 'The address may have changed. The rest of the site is up.',
    voltar: 'Back to home',
    verProjetos: 'See the projects',
  },
};
