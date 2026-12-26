// Textos de interface em português. O texto do conteúdo fica em conteudo/.
import type { Textos } from './tipos';

// O número por extenso; de 11 em diante, em algarismos.
const NUMEROS = ['Um', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove', 'Dez'];

/** A frase da abertura dos projetos (R-03). */
function aberturaDosProjetos(quantos: number, comMetodo: boolean): string {
  const projetos =
    quantos === 1
      ? 'Um projeto de sistema financeiro'
      : `${NUMEROS[quantos - 1] ?? quantos} projetos que formam um sistema financeiro`;
  return comMetodo ? `${projetos}, e o método com que eu construo.` : `${projetos}.`;
}

export const pt: Textos = {
  lang: 'pt-BR',
  secoes: {
    projetos: 'Projetos',
    ecossistema: 'Ecossistema',
    'quem-constroi': 'Quem constrói',
    habilidades: 'Habilidades',
    experiencia: 'Experiência',
    'sobre-mim': 'Sobre mim',
    certificacoes: 'Certificações',
    contato: 'Contato',
  },
  cabecalho: { aberto: 'Aberto a vagas' },
  idioma: { rotulo: 'Idioma' },
  menu: { rotulo: 'Seções', fechar: 'Fechar' },
  topo: {
    curriculo: 'Currículo (PDF)',
    avatar: 'avatar a\u00a0definir',
    foto: (nome) => `Foto de ${nome}`,
  },
  projetos: {
    abertura: aberturaDosProjetos,
    estados: {
      'em-inicio': 'Em início',
      'em-construcao': 'Em construção',
      concluido: 'Concluído',
      arquivado: 'Arquivado',
    },
    codigo: 'Código',
    codigoEmBreve: 'Código em breve',
    demonstracao: 'Demonstração',
    doProjeto: (titulo) => `de ${titulo}`,
    tecnologias: 'Tecnologias',
    planejada: 'planejada',
  },
  ecossistema: {
    abertura: (quantos, planejada) =>
      `${NUMEROS[quantos - 1] ?? quantos} projetos que trabalham juntos.${planejada ? ' A ligação entre eles é planejada.' : ''}`,
  },
  quemConstroi: { derrubar: 'Derrubar letras' },
  habilidades: {
    abertura: 'As peças com que eu construo.',
    categorias: 'Categorias',
    baguncar: 'Bagunçar',
    montar: 'Montar tudo',
  },
  experiencia: {
    abertura: (quantas, aoMesmoTempo) =>
      `${NUMEROS[quantas - 1] ?? quantas} ${quantas === 1 ? 'trabalho' : 'trabalhos'}${aoMesmoTempo ? ', ao mesmo tempo' : ''}.`,
    clt: 'CLT',
    atual: 'atual',
    desde: (inicio) => `desde ${inicio}`,
    entre: (inicio, fim) => `${inicio} a ${fim}`,
  },
  sobre: {
    frase: 'Acesso liberado.',
    ordinal: (colocacao) => `${colocacao}º`,
    lugar: 'lugar',
    verPost: 'Ver a publicação',
    sobreOPremio: 'sobre o prêmio',
    horas: (quantas) =>
      `${quantas.toLocaleString('pt-BR')} ${quantas === 1 ? 'hora' : 'horas'} de cursos.`,
  },
  contato: {
    abertura: 'Vamos conversar sobre uma vaga?',
    copiar: 'Copiar e-mail',
    copiado: 'E-mail copiado.',
    naoCopiado: 'Não deu para copiar. Copie manualmente: o e-mail já está selecionado.',
  },
  pecas: {
    api: 'API em Java com Spring Boot: recebe e valida o pagamento',
  },
  rodape: {
    focoEm: 'foco em',
    email: 'E-mail',
    voltarAoTopo: 'Voltar ao topo',
  },
  naoEncontrada: {
    titulo: 'Página não encontrada',
    mensagem: 'Esta página não existe.',
    explicacao: 'O endereço pode ter mudado. O resto do site está no ar.',
    voltar: 'Voltar ao início',
    verProjetos: 'Ver os projetos',
  },
};
