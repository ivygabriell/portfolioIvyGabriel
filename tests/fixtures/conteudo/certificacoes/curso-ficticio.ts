// Uma certificação: só entra curso concluído. Como editar: docs/conteudo.md.
import type { ArquivoDeCertificacao } from '../../../../src/conteudo/esquemas';

export default {
  nome: { pt: 'Curso fictício', en: 'Sample course' },
  emissor: 'Escola Fictícia',
  horas: 40,
  grupos: [
    {
      nome: { pt: 'Grupo A', en: 'Group A' },
      temas: [
        { pt: 'Testes automatizados', en: 'Automated testing' },
        { pt: 'APIs REST', en: 'REST APIs' },
        { pt: 'Tema 03', en: 'Topic 03' },
        { pt: 'Tema de exemplo 04', en: 'Sample topic 04' },
      ],
    },
    {
      nome: { pt: 'Grupo B', en: 'Group B' },
      temas: [
        { pt: 'Tema 05', en: 'Topic 05' },
        { pt: 'Tema 06', en: 'Topic 06' },
        { pt: 'Tema 07', en: 'Topic 07' },
        { pt: 'Tema de exemplo 08', en: 'Sample topic 08' },
      ],
    },
  ],
  concluidaEm: '2024-11',
  link: 'https://exemplo.test/certificado',
} satisfies ArquivoDeCertificacao;
