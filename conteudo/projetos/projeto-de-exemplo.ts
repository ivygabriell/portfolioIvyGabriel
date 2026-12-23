// Um projeto: o nome deste arquivo é o id dele. Como editar: docs/conteudo.md.
import type { ArquivoDeProjeto } from '../../src/conteudo/esquemas';

export default {
  exemplo: true,
  titulo: { pt: 'Projeto de exemplo', en: 'Sample project' },
  problema: { pt: 'O problema que o projeto resolve.', en: 'The problem the project solves.' },
  oQueFiz: { pt: 'O que eu fiz no projeto.', en: 'What I did in the project.' },
  decisao: { pt: 'Uma decisão técnica que tomei.', en: 'A technical decision I made.' },
  aprendizado: { pt: 'O que aprendi.', en: 'What I learned.' },
  tecnologias: ['Java', 'Spring Boot'],
  estado: 'concluido',
  destaque: true,
  financas: {
    pt: 'O problema de finanças que o projeto resolve.',
    en: 'The finance issue the project solves.',
  },
  inicio: '2025-03',
  fim: '2025-06',
  repositorio: 'https://exemplo.test/projeto-de-exemplo',
  demonstracao: 'https://exemplo.test/projeto-de-exemplo/demo',
} satisfies ArquivoDeProjeto;
