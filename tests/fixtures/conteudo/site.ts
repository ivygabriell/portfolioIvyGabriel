// Topo, sobre mim, contato e as categorias de habilidades. Como editar: docs/conteudo.md.
// Conteúdo falso e limpo dos builds "com as fixtures" do CI: inventado e sem marca de exemplo.
import type { ArquivoDoSite } from '../../../src/conteudo/esquemas';

export default {
  topo: {
    nome: 'Pessoa Fictícia',
    titulo: { pt: 'Full Stack Developer', en: 'Full Stack Developer' },
    nivel: { pt: 'júnior', en: 'junior' },
    modalidade: { pt: 'remoto ou híbrido', en: 'remote or hybrid' },
    frase: {
      pt: 'Frase fictícia, trocada pelo texto real antes de publicar.',
      en: 'Sample sentence, replaced by the real text before publishing.',
    },
    foco: { pt: 'sistemas financeiros', en: 'financial systems' },
  },
  sobreMim: {
    texto: {
      pt: 'Texto fictício sobre quem eu sou e como trabalho.',
      en: 'Sample text about who I am and how I work.',
    },
    softSkills: [
      { pt: 'Comunicação', en: 'Communication' },
      { pt: 'Diagnóstico de problemas', en: 'Troubleshooting' },
    ],
  },
  contato: {
    email: 'contato@exemplo.test',
    linkedin: 'https://exemplo.test/linkedin',
    github: 'https://exemplo.test/github',
  },
  habilidades: {
    categorias: [
      { id: 'back-end', nome: { pt: 'Back-end', en: 'Back-end' } },
      { id: 'front-end', nome: { pt: 'Front-end', en: 'Front-end' } },
    ],
  },
} satisfies ArquivoDoSite;
