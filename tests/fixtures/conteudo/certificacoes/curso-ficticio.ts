// Uma certificação: só entra curso concluído. Como editar: docs/conteudo.md.
import type { ArquivoDeCertificacao } from '../../../../src/conteudo/esquemas';

export default {
  nome: { pt: 'Curso fictício', en: 'Sample course' },
  emissor: 'Escola Fictícia',
  horas: 40,
  temas: [
    { pt: 'Testes automatizados', en: 'Automated testing' },
    { pt: 'APIs REST', en: 'REST APIs' },
    { pt: 'Banco de dados', en: 'Databases' },
    { pt: 'Lógica de programação', en: 'Programming logic' },
    { pt: 'Orientação a objetos', en: 'Object orientation' },
    { pt: 'Controle de versão', en: 'Version control' },
    { pt: 'Acessibilidade', en: 'Accessibility' },
    { pt: 'Segurança', en: 'Security' },
  ],
  concluidaEm: '2024-11',
  link: 'https://exemplo.test/certificado',
} satisfies ArquivoDeCertificacao;
