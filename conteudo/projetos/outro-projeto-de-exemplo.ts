// Um projeto sem demonstração online e ainda em construção.
import type { ArquivoDeProjeto } from '../../src/conteudo/esquemas';

export default {
  exemplo: true,
  titulo: { pt: 'Outro projeto de exemplo', en: 'Another sample project' },
  resumo: {
    pt: 'O que o outro projeto faz, numa frase curta.',
    en: 'What the other project does, in one short sentence.',
  },
  tecnologias: ['React', 'TypeScript'],
  tecnologiasPlanejadas: ['Docker'],
  estado: 'em-construcao',
  inicio: '2025-09',
  repositorio: 'https://exemplo.test/outro-projeto-de-exemplo',
  ilustracao: 'cubos',
} satisfies ArquivoDeProjeto;
