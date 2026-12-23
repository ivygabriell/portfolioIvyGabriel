// Textos de interface em português. O texto do conteúdo fica em conteudo/.
import type { Textos } from './tipos';

export const pt: Textos = {
  lang: 'pt-BR',
  secoes: {
    projetos: 'Projetos',
    habilidades: 'Habilidades',
    experiencia: 'Experiência',
    'sobre-mim': 'Sobre mim',
    contato: 'Contato',
  },
  idioma: { rotulo: 'Idioma' },
  menu: { rotulo: 'Seções', fechar: 'Fechar' },
  topo: { avatarADefinir: 'avatar a definir', curriculo: 'Currículo (PDF)' },
  habilidades: {
    abertura: 'As peças com que eu construo.',
    contagem: (quantos) => (quantos === 1 ? '1 item' : `${quantos} itens`),
    rede: 'ligados em rede',
    redeCurta: 'em rede',
  },
  contato: {
    abertura: 'Vamos conversar sobre uma vaga?',
    completo: 'Sistema completo',
    copiar: 'Copiar e-mail',
    copiado: 'E-mail copiado.',
    naoCopiado: 'Não deu para copiar. Copie manualmente: o e-mail já está selecionado.',
  },
  pecas: {
    ci: 'CI: testa, gera o build e publica',
    conteiner: 'Contêiner Docker: onde a API roda',
    requisicao: 'Requisição HTTP: o pagamento viaja e volta com o status',
    tela: 'Tela em React: formulário do pagamento fictício',
  },
  rodape: {
    focoEm: 'foco em',
    email: 'E-mail',
    voltarAoTopo: 'Voltar ao topo',
    ateLogo: 'Até logo!',
  },
  naoEncontrada: {
    titulo: 'Página não encontrada',
    mensagem: 'Esta página não existe.',
    explicacao: 'O endereço pode ter mudado. O resto do site está no ar.',
    voltar: 'Voltar ao início',
    verProjetos: 'Ver os projetos',
  },
};
