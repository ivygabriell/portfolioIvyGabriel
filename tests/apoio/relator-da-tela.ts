// Relator do Playwright que faz valer regras do CONSTRAINTS.md que o Playwright sozinho não
// cobra. A execução falha se:
// - algum projeto rodar zero testes ("Testes de tela");
// - algum projeto não rodar um dos arquivos obrigatórios (a guarda e as linhas de segurança);
// - algum teste não rodar, ganhar nova tentativa ou for marcado para falhar (piso);
// - algum teste de tela terminar sem exatamente uma marca da guarda, que o fim do fixture de
//   tests/apoio/tela.ts anota depois das três afirmações. Sem ela, a guarda foi trocada (num
//   test.use ou num extend) ou o teste não usa o test da guarda. Conta o arquivo do spec, e não
//   o da declaração: um test() declarado num apoio e chamado do spec é teste de tela;
// - algum teste trouxer a marca já na declaração (a anotação do test() ou do describe()), que
//   só pode vir do fim do fixture.
// O relator conta todos os projetos da configuração, e não só os escolhidos: com --project
// ou --shard, a execução falha de propósito. A exceção é o CI, que roda um job por projeto
// (issue #226): no GitHub Actions, com TELA_PROJETO, o relator exige exatamente esse projeto,
// e recusa outro projeto e um valor que não é o nome inteiro de um projeto da configuração,
// o vazio incluído. Fora dele, a TELA_PROJETO não vale, e o check:tela local exige os nove.
// A preparação global tests/apoio/relator-presente.ts recusa a execução sem este relator.
// https://playwright.dev/docs/api/class-reporter#reporter-on-end
import { relative } from 'node:path';
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';

// Os arquivos que cada um dos nove projetos precisa rodar: a guarda e as linhas de
// segurança. São o padrão do relator, para um --reporter que o traga sem opções não os tirar.
export const OBRIGATORIOS = [
  'tela/guarda.spec.ts',
  'seguranca/sem-rastro.spec.ts',
  'seguranca/redirecionamentos.spec.ts',
];

// A marca que a guarda da tela anota no fim de cada teste que ela conferiu.
export const MARCA_DA_GUARDA = { type: 'guarda-da-tela', description: 'conferida' } as const;

// Os testes de tela, relativos à pasta dos testes: os mesmos em que o ESLint exige o test da
// guarda (eslint.config.mjs, TESTES_DE_TELA).
const TESTES_DE_TELA = /^(tela\/.+|seguranca\/(.+\/)?[^/]+\.spec\.ts)$/;

export interface Opcoes {
  // Caminhos relativos à pasta dos testes, como 'tela/guarda.spec.ts'.
  obrigatorios?: string[];
}

// O arquivo do spec que declarou o teste, pela suíte de arquivo: teste.location aponta para o
// arquivo onde o test() foi escrito, que pode ser um apoio que o spec importou.
function arquivoDoSpec(teste: TestCase): string {
  let suite: Suite | undefined = teste.parent;
  while (suite && suite.type !== 'file') suite = suite.parent;
  return suite?.location?.file ?? teste.location.file;
}

export default class RelatorDaTela implements Reporter {
  private readonly obrigatorios: string[];
  // Os projetos deste job: todos, ou só o de TELA_PROJETO.
  private projetos: string[] = [];
  private projetoDoJob: string | undefined;
  // Projeto → arquivos com pelo menos um teste que rodou.
  private readonly rodaram = new Map<string, Set<string>>();
  private readonly problemas: string[] = [];

  constructor({ obrigatorios = OBRIGATORIOS }: Opcoes = {}) {
    this.obrigatorios = obrigatorios;
  }

  onBegin(config: FullConfig): void {
    // Só a variável ausente quer dizer "todos": as provas das metas rodam o Playwright no
    // GitHub Actions sem ela. Vazia, ela não é o nome de nenhum projeto, e a execução falha.
    const doCi = process.env.GITHUB_ACTIONS === 'true' ? process.env.TELA_PROJETO : undefined;
    this.projetoDoJob = doCi;
    const doJob = config.projects.filter(({ name }) => doCi === undefined || name === doCi);
    if (doJob.length === 0)
      this.problemas.push(`TELA_PROJETO="${doCi}" não é um projeto da configuração`);
    this.projetos = doJob.map((projeto) => projeto.name);
  }

  // No começo do teste, as anotações são só as da declaração; no fim, trazem também as do
  // fixture.
  onTestBegin(teste: TestCase): void {
    if (teste.annotations.some(({ type }) => type === MARCA_DA_GUARDA.type))
      this.problemas.push(
        `teste com a marca da guarda na declaração: ${teste.titlePath().filter(Boolean).join(' › ')}`,
      );
  }

  onTestEnd(teste: TestCase, resultado: TestResult): void {
    const projeto = teste.parent.project();
    const nome = projeto?.name ?? '(sem projeto)';
    // O caminho do título já começa pelo projeto.
    const titulo = teste.titlePath().filter(Boolean).join(' › ');
    if (teste.expectedStatus !== 'passed')
      this.problemas.push(`teste que não espera passar: ${titulo}`);
    if (resultado.retry > 0 || teste.outcome() === 'flaky')
      this.problemas.push(`teste com nova tentativa: ${titulo}`);
    if (resultado.status === 'skipped') {
      this.problemas.push(`teste que não rodou: ${titulo}`);
      return;
    }
    const arquivo = relative(projeto?.testDir ?? '', arquivoDoSpec(teste))
      .split('\\')
      .join('/');
    const marcas = resultado.annotations.filter(({ type }) => type === MARCA_DA_GUARDA.type);
    if (
      TESTES_DE_TELA.test(arquivo) &&
      (marcas.length !== 1 || marcas[0]?.description !== MARCA_DA_GUARDA.description)
    )
      this.problemas.push(`teste sem exatamente uma marca da guarda (${marcas.length}): ${titulo}`);
    if (!this.projetos.includes(nome))
      this.problemas.push(`projeto fora deste job (TELA_PROJETO=${this.projetoDoJob}): ${nome}`);
    const arquivos = this.rodaram.get(nome) ?? new Set<string>();
    arquivos.add(arquivo);
    this.rodaram.set(nome, arquivos);
  }

  async onEnd(resultado: FullResult): Promise<{ status: FullResult['status'] } | undefined> {
    const problemas = [...new Set(this.problemas)];
    for (const projeto of this.projetos) {
      const arquivos = this.rodaram.get(projeto);
      if (!arquivos) problemas.push(`projeto sem nenhum teste rodado: ${projeto}`);
      for (const obrigatorio of this.obrigatorios)
        if (!arquivos?.has(obrigatorio))
          problemas.push(`projeto que não rodou ${obrigatorio}: ${projeto}`);
    }
    if (problemas.length === 0) return undefined;
    console.error(`Relator da tela (CONSTRAINTS.md):\n  ${problemas.join('\n  ')}`);
    return { status: resultado.status === 'passed' ? 'failed' : resultado.status };
  }
}
