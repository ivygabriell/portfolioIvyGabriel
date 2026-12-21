// Uma habilidade: a categoria é o id de uma das categorias de conteudo/site.ts.
import type { ArquivoDeHabilidade } from '../../src/conteudo/esquemas';

export default {
  exemplo: true,
  nome: 'Spring Boot',
  categoria: 'back-end',
  ordem: 2,
} satisfies ArquivoDeHabilidade;
