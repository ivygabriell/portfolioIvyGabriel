// Topo, sobre mim, contato e as categorias de habilidades. Como editar: docs/conteudo.md.
// Conteúdo de exemplo: o build de produção recusa enquanto houver "exemplo: true".
import type { ArquivoDoSite } from '../src/conteudo/esquemas';

export default {
  exemplo: true,
  topo: {
    nome: 'Nome de Exemplo',
    titulo: { pt: 'Full Stack Developer', en: 'Full Stack Developer' },
    nivel: { pt: 'júnior', en: 'junior' },
    modalidade: { pt: 'remoto ou híbrido', en: 'remote or hybrid' },
    frase: {
      pt: 'Frase de exemplo, trocada pelo texto real antes de publicar.',
      en: 'Sample sentence, replaced by the real text before publishing.',
    },
    foco: { pt: 'sistemas financeiros', en: 'financial systems' },
    prompt: { pt: 'construo com Spring e React', en: 'I build with Spring and React' },
    tecnologias: ['Java', 'React'],
  },
  sobreMim: {
    texto: [
      {
        pt: 'Texto de exemplo sobre quem eu sou e como trabalho.',
        en: 'Sample text about who I am and how I work.',
      },
    ],
    softSkills: [
      { pt: 'Comunicação', en: 'Communication' },
      { pt: 'Diagnóstico de problemas', en: 'Troubleshooting' },
    ],
    // O título junta a colocação e o evento: "2º lugar no Evento de Exemplo".
    premio: {
      colocacao: 2,
      evento: { pt: 'no Evento de Exemplo', en: 'at the Sample Event' },
      duracao: { pt: '24 horas', en: '24 hours' },
      valor: { pt: 'Prêmio de exemplo', en: 'Sample prize' },
      frase: { pt: 'o que foi feito, numa frase.', en: 'what was done, in one sentence.' },
      link: 'https://exemplo.test/publicacao',
    },
  },
  contato: {
    email: 'contato@exemplo.test',
    linkedin: 'https://exemplo.test/linkedin',
    github: 'https://exemplo.test/github',
  },
  habilidades: {
    categorias: [
      { id: 'back-end', nome: { pt: 'Back-end', en: 'Back-end' }, icone: 'engrenagem' },
      { id: 'front-end', nome: { pt: 'Front-end', en: 'Front-end' }, icone: 'chaves' },
      // A categoria com rede: true vira o módulo escuro, com os itens ligados em rede.
      { id: 'ia', nome: { pt: 'IA aplicada', en: 'Applied AI' }, icone: 'grafo', rede: true },
    ],
  },
  // O caminho de um pagamento pelos projetos, na ordem da lista.
  ecossistema: {
    ligacao: 'planejada',
    paradas: [
      {
        projeto: 'projeto-de-exemplo',
        frase: { pt: 'recebe o pagamento de exemplo.', en: 'receives the sample payment.' },
      },
      {
        projeto: 'outro-projeto-de-exemplo',
        frase: { pt: 'confere o pagamento de exemplo.', en: 'checks the sample payment.' },
      },
    ],
  },
  // Quem constrói: a mensagem, com um trecho em destaque, e os quatro bots.
  quemConstroi: {
    mensagem: {
      pt: 'Mensagem de exemplo sobre como trabalho com IA.',
      en: 'Sample message about how I work with AI.',
    },
    destaque: { pt: 'trabalho com IA', en: 'work with AI' },
    quemDecide: { pt: 'Quem decide sou eu.', en: 'I make the decisions.' },
    bots: {
      lead: {
        nome: { pt: 'Lead', en: 'Lead' },
        funcao: { pt: 'função de exemplo um', en: 'sample role one' },
      },
      designer: {
        nome: { pt: 'Designer', en: 'Designer' },
        funcao: { pt: 'função de exemplo dois', en: 'sample role two' },
      },
      builder: {
        nome: { pt: 'Builder', en: 'Builder' },
        funcao: { pt: 'função de exemplo três', en: 'sample role three' },
      },
      revisao: {
        nome: { pt: 'Revisão', en: 'Review' },
        funcao: { pt: 'função de exemplo quatro', en: 'sample role four' },
      },
    },
  },
} satisfies ArquivoDoSite;
