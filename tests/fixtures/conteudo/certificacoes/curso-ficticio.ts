// Uma certificação: só entra curso concluído. Como editar: docs/conteudo.md.
import type { ArquivoDeCertificacao } from '../../../../src/conteudo/esquemas';

export default {
  nome: { pt: 'Curso fictício', en: 'Sample course' },
  emissor: 'Escola Fictícia',
  horas: 40,
  temas: [
    { pt: 'Testes automatizados', en: 'Automated testing' },
    { pt: 'APIs REST', en: 'REST APIs' },
  ],
  concluidaEm: '2024-11',
  link: 'https://exemplo.test/certificado',
} satisfies ArquivoDeCertificacao;
