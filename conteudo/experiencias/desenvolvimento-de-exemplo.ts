// Uma experiência: sem "fim", aparece "atual". Como editar: docs/conteudo.md.
import type { ArquivoDeExperiencia } from '../../src/conteudo/esquemas';

export default {
  exemplo: true,
  papel: { pt: 'Desenvolvedora de exemplo', en: 'Sample developer' },
  area: 'desenvolvimento',
  vinculo: 'freelance',
  inicio: '2024-01',
  descricao: {
    pt: 'O que fiz e o resultado, em uma a três frases.',
    en: 'What I did and the result, in one to three sentences.',
  },
} satisfies ArquivoDeExperiencia;
