// Um projeto sem demonstração online e ainda em construção.
import type { ArquivoDeProjeto } from '../../src/conteudo/esquemas';

export default {
  exemplo: true,
  titulo: { pt: 'Outro projeto de exemplo', en: 'Another sample project' },
  problema: { pt: 'O problema que o projeto resolve.', en: 'The problem the project solves.' },
  oQueFiz: { pt: 'O que eu fiz no projeto.', en: 'What I did in the project.' },
  decisao: { pt: 'Uma decisão técnica que tomei.', en: 'A technical decision I made.' },
  aprendizado: { pt: 'O que aprendi.', en: 'What I learned.' },
  tecnologias: ['React', 'TypeScript'],
  tecnologiasPlanejadas: ['Docker'],
  estado: 'em-construcao',
  inicio: '2025-09',
  repositorio: 'https://exemplo.test/outro-projeto-de-exemplo',
  feitoComIa: {
    pt: 'Parte do código foi gerada com IA e revisada por mim.',
    en: 'Part of the code was generated with AI and reviewed by me.',
  },
} satisfies ArquivoDeProjeto;
