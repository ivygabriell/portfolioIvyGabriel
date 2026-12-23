// Outra certificação do mesmo emissor: as horas somam, e o tema repetido aparece uma vez. Sem a
// data de conclusão, que é opcional. Como editar: docs/conteudo.md.
import type { ArquivoDeCertificacao } from '../../../../src/conteudo/esquemas';

export default {
  nome: { pt: 'Outro curso fictício', en: 'Another sample course' },
  emissor: 'Escola Fictícia',
  horas: 20,
  temas: [
    { pt: 'APIs REST', en: 'REST APIs' },
    { pt: 'Tema 09', en: 'Topic 09' },
    { pt: 'Tema 10', en: 'Topic 10' },
    { pt: 'Tema 11', en: 'Topic 11' },
    { pt: 'Tema de exemplo 12', en: 'Sample topic 12' },
    { pt: 'Tema 13', en: 'Topic 13' },
    { pt: 'Tema 14', en: 'Topic 14' },
    { pt: 'Tema 15', en: 'Topic 15' },
  ],
} satisfies ArquivoDeCertificacao;
