// O mínimo de campos (R-03): o título, o estado e o problema. Sem início, vem por último.
import type { ArquivoDeProjeto } from '../../../../src/conteudo/esquemas';

export default {
  titulo: { pt: 'Projeto mínimo', en: 'Minimal project' },
  problema: { pt: 'Só o problema, sem mais nada.', en: 'Only the issue, nothing else.' },
  estado: 'arquivado',
} satisfies ArquivoDeProjeto;
