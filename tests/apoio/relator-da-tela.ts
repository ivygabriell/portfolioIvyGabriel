// Relator do Playwright que faz valer duas regras do CONSTRAINTS.md que o Playwright
// sozinho não cobra: a execução falha se algum projeto rodar zero testes ("Testes de
// tela") ou se algum teste não rodar (piso: nenhum teste pulado).
// https://playwright.dev/docs/api/class-reporter#reporter-on-end
import type {
  FullConfig,
  FullResult,
  Reporter,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';

export default class RelatorDaTela implements Reporter {
  private projetos: string[] = [];
  private readonly rodaram = new Map<string, number>();
  private readonly pulados: string[] = [];

  onBegin(config: FullConfig): void {
    // Todos os projetos da configuração, e não só os escolhidos com --project: o CI roda os nove.
    this.projetos = config.projects.map((projeto) => projeto.name);
  }

  onTestEnd(teste: TestCase, resultado: TestResult): void {
    const projeto = teste.parent.project()?.name ?? '(sem projeto)';
    if (resultado.status === 'skipped') {
      // O caminho do título já começa pelo projeto.
      this.pulados.push(teste.titlePath().filter(Boolean).join(' › '));
      return;
    }
    this.rodaram.set(projeto, (this.rodaram.get(projeto) ?? 0) + 1);
  }

  async onEnd(resultado: FullResult): Promise<{ status: FullResult['status'] } | undefined> {
    const vazios = this.projetos.filter((projeto) => !this.rodaram.get(projeto));
    const problemas = [
      ...vazios.map((projeto) => `projeto sem nenhum teste rodado: ${projeto}`),
      ...this.pulados.map((teste) => `teste que não rodou: ${teste}`),
    ];
    if (problemas.length === 0) return undefined;
    console.error(`Relator da tela (CONSTRAINTS.md):\n  ${problemas.join('\n  ')}`);
    return { status: resultado.status === 'passed' ? 'failed' : resultado.status };
  }
}
