// Uma experiência em suporte, com início e fim.
import type { ArquivoDeExperiencia } from '../../src/conteudo/esquemas';

export default {
  exemplo: true,
  papel: { pt: 'Suporte de exemplo', en: 'Sample support role' },
  area: 'suporte',
  vinculo: 'clt',
  inicio: '2021-02',
  fim: '2023-12',
  descricao: {
    pt: 'O que fiz e o resultado, em uma a três frases.',
    en: 'What I did and the result, in one to three sentences.',
  },
} satisfies ArquivoDeExperiencia;
