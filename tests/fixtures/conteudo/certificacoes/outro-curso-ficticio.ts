// Outra certificação do mesmo emissor: as horas somam, o Grupo A dos dois vira um,
// e o tema repetido nele aparece uma vez. Sem a data de conclusão, que é opcional. Como editar: docs/conteudo.md.
import type { ArquivoDeCertificacao } from '../../../../src/conteudo/esquemas';

export default {
  nome: { pt: 'Outro curso fictício', en: 'Another sample course' },
  emissor: 'Escola Fictícia',
  horas: 20,
  grupos: [
    {
      nome: { pt: 'Grupo A', en: 'Group A' },
      temas: [
        { pt: 'APIs REST', en: 'REST APIs' },
        { pt: 'Tema 09', en: 'Topic 09' },
      ],
    },
    {
      nome: { pt: 'Grupo C', en: 'Group C' },
      temas: [
        { pt: 'Tema 10', en: 'Topic 10' },
        { pt: 'Tema 11', en: 'Topic 11' },
        { pt: 'Tema de exemplo 12', en: 'Sample topic 12' },
      ],
    },
    {
      nome: { pt: 'Grupo D', en: 'Group D' },
      temas: [
        { pt: 'Tema 13', en: 'Topic 13' },
        { pt: 'Tema 14', en: 'Topic 14' },
        { pt: 'Tema 15', en: 'Topic 15' },
      ],
    },
  ],
} satisfies ArquivoDeCertificacao;
