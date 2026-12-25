// Uma experiência: sem "fim", aparece "desde" e o mês do início. Como editar: docs/conteudo.md.
import type { ArquivoDeExperiencia } from '../../src/conteudo/esquemas';

export default {
  exemplo: true,
  papel: { pt: 'Desenvolvedora de exemplo', en: 'Sample developer' },
  area: 'desenvolvimento',
  vinculo: 'freelance',
  inicio: '2024-01',
  itens: [
    { pt: 'Exemplo de entrega 1', en: 'Sample delivery 1' },
    { pt: 'Exemplo de entrega 2', en: 'Sample delivery 2' },
    { pt: 'O que fiz e o resultado', en: 'What I did and the result' },
  ],
} satisfies ArquivoDeExperiencia;
