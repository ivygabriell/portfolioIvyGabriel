// Topo, sobre mim, contato e as categorias de habilidades. Como editar: docs/conteudo.md.
// Conteúdo falso e limpo dos builds "com as fixtures" do CI: inventado e sem marca de exemplo.
import type { ArquivoDoSite } from '../../../src/conteudo/esquemas';

export default {
  topo: {
    nome: 'Pessoa Fictícia',
    titulo: { pt: 'Full Stack Developer', en: 'Full Stack Developer' },
    nivel: { pt: 'júnior', en: 'junior' },
    modalidade: { pt: 'remoto ou híbrido', en: 'remote or hybrid' },
    frase: {
      pt: 'Frase fictícia, trocada pelo texto real antes de publicar.',
      en: 'Sample sentence, replaced by the real text before publishing.',
    },
    foco: { pt: 'sistemas financeiros', en: 'financial systems' },
  },
  // O tamanho do texto e das listas é o das telas 4B; o prêmio tem link.
  sobreMim: {
    texto: {
      pt: 'Texto fictício sobre quem eu sou e como trabalho. Tem o tamanho do parágrafo da tela, para mostrar como o crachá acomoda algumas linhas, e será trocado pelo texto real antes de publicar.',
      en: 'Sample text about who I am and how I work. It is as long as the paragraph in the design, to show how the badge fits a few lines, and will be replaced by the real text before publishing.',
    },
    softSkills: [
      { pt: 'Comunicação', en: 'Communication' },
      { pt: 'Diagnóstico de problemas', en: 'Troubleshooting' },
      { pt: 'Qualidade C', en: 'Quality C' },
      { pt: 'Qualidade D', en: 'Quality D' },
      { pt: 'Qualidade E', en: 'Quality E' },
    ],
    premio: {
      colocacao: 2,
      evento: { pt: 'no Evento Fictício', en: 'at the Sample Event' },
      duracao: { pt: '24 horas', en: '24 hours' },
      valor: { pt: 'Prêmio fictício', en: 'Sample prize' },
      frase: {
        pt: 'frase fictícia no lugar da descrição.',
        en: 'a sample sentence instead of the description.',
      },
      link: 'https://exemplo.test/publicacao',
    },
  },
  contato: {
    email: 'contato@exemplo.test',
    linkedin: 'https://exemplo.test/linkedin',
    github: 'https://exemplo.test/github',
  },
  // As categorias da tela 2A, com a rede, uma categoria com um item só (Metodologias Ágeis) e uma
  // vazia (Em breve), que some da página.
  habilidades: {
    categorias: [
      {
        id: 'linguagens',
        nome: { pt: 'Linguagens', en: 'Programming languages' },
        icone: 'chaves',
      },
      {
        id: 'engenharia',
        nome: { pt: 'Engenharia de Software', en: 'Software engineering' },
        icone: 'blocos',
      },
      { id: 'em-breve', nome: { pt: 'Em breve', en: 'Coming soon' } },
      { id: 'banco-de-dados', nome: { pt: 'Banco de Dados', en: 'Databases' }, icone: 'banco' },
      { id: 'frameworks', nome: { pt: 'Frameworks', en: 'Frameworks' }, icone: 'engrenagem' },
      {
        id: 'ferramentas',
        nome: { pt: 'Ferramentas e DevOps', en: 'Tools and DevOps' },
        icone: 'lupa',
      },
      {
        id: 'metodologias',
        nome: { pt: 'Metodologias Ágeis', en: 'Agile methods' },
        icone: 'quadro',
      },
      { id: 'ia', nome: { pt: 'IA Aplicada', en: 'Applied AI' }, icone: 'grafo', rede: true },
      { id: 'idiomas', nome: { pt: 'Idiomas', en: 'Spoken languages' }, icone: 'idiomas' },
    ],
  },
  // A faixa "Quem constrói" (R-38): sem nenhuma fala, ela some da página.
  falasDosBots: {
    builder: { pt: 'Essa é pesada!', en: 'This one is heavy!' },
    designer: { pt: 'Um pouco mais para a esquerda…', en: 'A little more to the left…' },
    revisao: {
      pt: 'Hmm… encaixou certinho. Aprovado!',
      en: 'Hmm… it fits just right. Approved!',
    },
    lead: { pt: 'Liga!', en: 'Switch it on!' },
  },
} satisfies ArquivoDoSite;
