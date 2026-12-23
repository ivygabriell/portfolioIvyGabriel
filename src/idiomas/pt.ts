// Textos de interface em português. O texto do conteúdo fica em conteudo/.
import type { Textos } from './tipos';

// O número por extenso; de 11 em diante, em algarismos.
const NUMEROS = ['Um', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove', 'Dez'];

/**
 * A frase da abertura dos projetos (R-03). A lista "pagamento, risco e banco" só vale com os três
 * projetos dela.
 */
function aberturaDosProjetos(quantos: number): string {
  if (quantos === 1) return 'Um projeto de sistema financeiro.';
  const areas = quantos === 3 ? ': pagamento, risco e banco' : '';
  return `${NUMEROS[quantos - 1] ?? quantos} projetos que formam um sistema financeiro${areas}.`;
}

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
  projetos: {
    abertura: aberturaDosProjetos,
    estados: { 'em-construcao': 'Em construção', concluido: 'Concluído', arquivado: 'Arquivado' },
    rotulos: {
      financas: 'Problema de finanças',
      problema: 'Problema',
      oQueFiz: 'O que fiz',
      decisao: 'Decisão técnica',
      aprendizado: 'O que aprendi',
    },
    cliente: 'Cliente',
    detalhes: 'Detalhes',
    codigo: 'Código',
    demonstracao: 'Demonstração',
    semDemonstracao: 'Sem demonstração online',
    doProjeto: (titulo) => `de ${titulo}`,
    tecnologias: 'Tecnologias',
    tecnologiasPlanejadas: 'Tecnologias planejadas',
    planejada: 'planejada',
  },
  habilidades: {
    abertura: 'As peças com que eu construo.',
    contagem: (quantos) => (quantos === 1 ? '1 item' : `${quantos} itens`),
    rede: 'ligados em rede',
    redeCurta: 'em rede',
  },
  experiencia: {
    abertura: 'Cada trabalho é um registro.',
    niveis: { desenvolvimento: 'Desenvolvimento', suporte: 'Suporte' },
    clt: 'CLT',
    atual: 'atual',
    depoisDoInicio: (temFim) => (temFim ? ' a ' : ' – atual'),
  },
  sobre: {
    cracha: 'Acesso · sobre mim',
    acessos: 'Acessos liberados',
    liberado: 'liberado',
    ordinal: (colocacao) => `${colocacao}º`,
    lugar: 'lugar',
    verPost: 'Ver o post',
    sobreOPremio: 'sobre o prêmio',
    certificacoes: 'Certificações',
    horas: (quantas) =>
      `${quantas.toLocaleString('pt-BR')} ${quantas === 1 ? 'hora' : 'horas'} de cursos`,
  },
  contato: {
    abertura: 'Vamos conversar sobre uma vaga?',
    completo: 'Sistema completo',
    copiar: 'Copiar e-mail',
    copiado: 'E-mail copiado.',
    naoCopiado: 'Não deu para copiar. Copie manualmente: o e-mail já está selecionado.',
  },
  pecas: {
    api: 'API em Java com Spring Boot: recebe e valida o pagamento',
    autenticacao: 'Autenticação com token JWT: libera ou barra a requisição',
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
