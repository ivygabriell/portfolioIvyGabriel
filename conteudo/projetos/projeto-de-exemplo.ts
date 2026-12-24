// Um projeto: o nome deste arquivo é o id dele. Como editar: docs/conteudo.md.
import type { ArquivoDeProjeto } from '../../src/conteudo/esquemas';

export default {
  exemplo: true,
  titulo: { pt: 'Projeto de exemplo', en: 'Sample project' },
  resumo: {
    pt: 'O que o projeto faz, numa frase curta.',
    en: 'What the project does, in one short sentence.',
  },
  tecnologias: ['Java', 'Spring Boot'],
  estado: 'concluido',
  destaque: true,
  inicio: '2025-03',
  fim: '2025-06',
  repositorio: 'https://exemplo.test/projeto-de-exemplo',
  demonstracao: 'https://exemplo.test/projeto-de-exemplo/demo',
  financas: true,
  ilustracao: 'cartao',
} satisfies ArquivoDeProjeto;
