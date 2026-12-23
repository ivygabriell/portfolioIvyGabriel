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
  },
  sobreMim: {
    texto: {
      pt: 'Texto de exemplo sobre quem eu sou e como trabalho.',
      en: 'Sample text about who I am and how I work.',
    },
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
  // A faixa "Quem constrói" (R-38): sem nenhuma fala, ela some da página.
  falasDosBots: {
    builder: { pt: 'Essa é pesada!', en: 'This one is heavy!' },
    designer: { pt: 'Um pouco mais para a esquerda…', en: 'A little more to the left…' },
    revisao: {
      pt: 'Hmm… encaixou certinho. Aprovado!',
      en: 'Hmm… it fits just right. Approved!',
    },
    lead: { pt: 'Liga!', en: 'Switch it on!' },
  },
} satisfies ArquivoDoSite;
