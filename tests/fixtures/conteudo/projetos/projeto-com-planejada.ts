// Um projeto de finanças com tecnologias usadas e planejadas, com demonstração e sem repositório.
import type { ArquivoDeProjeto } from '../../../../src/conteudo/esquemas';

export default {
  titulo: { pt: 'Projeto com planejada', en: 'Project with planned items' },
  oQueFiz: { pt: 'Escrevi a primeira versão.', en: 'I wrote the first version.' },
  tecnologias: ['Java'],
  tecnologiasPlanejadas: ['Docker', 'OpenAPI'],
  estado: 'em-construcao',
  financas: {
    pt: 'Dar uma nota de risco a cada pagamento fictício.',
    en: 'Give a risk score to each sample payment.',
  },
  inicio: '2025-11',
  demonstracao: 'https://exemplo.test/projeto-com-planejada/demo',
} satisfies ArquivoDeProjeto;
