// Um projeto sem demonstração online e ainda em construção.
import type { ArquivoDeProjeto } from '../../../../src/conteudo/esquemas';

export default {
  titulo: { pt: 'Outro projeto fictício', en: 'Another sample project' },
  resumo: {
    pt: 'O que o projeto faz, numa frase que ocupa os noventa caracteres que um resumo pode ocupar.',
    en: 'What this project does, in a sentence that takes all ninety characters a summary can have.',
  },
  tecnologias: ['React', 'TypeScript'],
  estado: 'em-construcao',
  inicio: '2025-09',
  repositorio: 'https://exemplo.test/outro-projeto-ficticio',
  ilustracao: 'cartao',
  cliente: {
    nome: 'Padaria Fictícia',
    autorizacao: { data: '2026-01-15', forma: 'por e-mail' },
  },
} satisfies ArquivoDeProjeto;
