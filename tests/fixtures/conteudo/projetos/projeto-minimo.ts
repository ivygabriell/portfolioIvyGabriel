// O mínimo de campos (R-03): o título, o resumo e o estado. Sem início, vem por último.
import type { ArquivoDeProjeto } from '../../../../src/conteudo/esquemas';

export default {
  titulo: { pt: 'Projeto mínimo', en: 'Minimal project' },
  resumo: {
    pt: 'Só o resumo, sem mais nada.',
    en: 'Only the summary, nothing else.',
  },
  estado: 'arquivado',
} satisfies ArquivoDeProjeto;
