// Um projeto de finanças com tecnologias usadas e planejadas, com demonstração e sem repositório.
import type { ArquivoDeProjeto } from '../../../../src/conteudo/esquemas';

export default {
  titulo: { pt: 'Projeto com planejada', en: 'Project with planned items' },
  resumo: {
    pt: 'Dar uma nota de risco a cada pagamento fictício.',
    en: 'Give a risk score to each sample payment.',
  },
  tecnologias: ['Java'],
  tecnologiasPlanejadas: ['Docker', 'OpenAPI'],
  estado: 'em-construcao',
  inicio: '2025-11',
  demonstracao: 'https://exemplo.test/projeto-com-planejada/demo',
  financas: true,
  ilustracao: 'cubos',
  cliente: {
    nome: 'Oficina Fictícia',
    autorizacao: { data: '2026-01-15', forma: 'por e-mail' },
  },
} satisfies ArquivoDeProjeto;
