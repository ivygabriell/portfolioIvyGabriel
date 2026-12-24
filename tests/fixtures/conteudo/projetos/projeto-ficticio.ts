// Um projeto: o nome deste arquivo é o id dele. Como editar: docs/conteudo.md.
import type { ArquivoDeProjeto } from '../../../../src/conteudo/esquemas';

export default {
  titulo: { pt: 'Projeto fictício', en: 'Sample project' },
  resumo: {
    pt: 'Conferir cada pagamento fictício antes de cobrar.',
    en: 'Check each sample payment before charging.',
  },
  tecnologias: ['Java', 'Spring Boot'],
  estado: 'concluido',
  destaque: true,
  inicio: '2025-03',
  fim: '2025-06',
  repositorio: 'https://exemplo.test/projeto-ficticio',
  demonstracao: 'https://exemplo.test/projeto-ficticio/demo',
  financas: true,
  ilustracao: 'moedas',
  cliente: {
    nome: 'Mercado Fictício',
    autorizacao: { data: '2026-01-15', forma: 'por e-mail' },
  },
} satisfies ArquivoDeProjeto;
