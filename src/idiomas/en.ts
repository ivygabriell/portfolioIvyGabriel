// Textos de interface em inglês. O texto do conteúdo fica em conteudo/.
import type { Textos } from './tipos';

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
  habilidades: {
    abertura: 'The pieces I build with.',
    contagem: (quantos) => (quantos === 1 ? '1 item' : `${quantos} items`),
    rede: 'linked in a network',
    redeCurta: 'networked',
  },
  pecas: {
    ci: 'CI: tests, builds and publishes',
    conteiner: 'Docker container: where the API runs',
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
