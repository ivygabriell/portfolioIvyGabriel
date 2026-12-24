// Uma experiência em suporte, com início e fim.
import type { ArquivoDeExperiencia } from '../../src/conteudo/esquemas';

export default {
  exemplo: true,
  papel: { pt: 'Suporte de exemplo', en: 'Sample support role' },
  area: 'suporte',
  vinculo: 'clt',
  inicio: '2021-02',
  fim: '2023-12',
  itens: [
    { pt: 'Exemplo de responsabilidade 1', en: 'Sample responsibility 1' },
    {
      pt: 'Exemplo de responsabilidade 2, com um texto que passa para a segunda linha',
      en: 'Sample responsibility 2, with a text long enough to reach the second line',
    },
    { pt: 'Exemplo de responsabilidade 3', en: 'Sample responsibility 3' },
    { pt: 'O que serve para o código', en: 'What helps when I write code' },
  ],
} satisfies ArquivoDeExperiencia;
