// Outra certificação do mesmo emissor: as horas somam, e o tema repetido aparece uma vez. Sem a
// data de conclusão, que é opcional. Como editar: docs/conteudo.md.
import type { ArquivoDeCertificacao } from '../../../../src/conteudo/esquemas';

export default {
  nome: { pt: 'Outro curso fictício', en: 'Another sample course' },
  emissor: 'Escola Fictícia',
  horas: 20,
  temas: [
    { pt: 'APIs REST', en: 'REST APIs' },
    { pt: 'Nuvem', en: 'Cloud' },
    { pt: 'Contêineres', en: 'Containers' },
    { pt: 'Integração contínua', en: 'Continuous integration' },
    { pt: 'Padrões de projeto', en: 'Design patterns' },
    { pt: 'Estruturas de dados', en: 'Data structures' },
    { pt: 'Redes', en: 'Networking' },
    { pt: 'Monitoramento', en: 'Monitoring' },
  ],
} satisfies ArquivoDeCertificacao;
