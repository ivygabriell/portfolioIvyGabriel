// Relator do Playwright que faz valer regras do CONSTRAINTS.md que o Playwright sozinho não
// cobra. A execução falha se:
// - algum projeto rodar zero testes ("Testes de tela");
// - algum projeto não rodar um dos arquivos obrigatórios (a guarda e as linhas de segurança);
// - algum teste não rodar, ganhar nova tentativa ou for marcado para falhar (piso).
// O relator conta todos os projetos da configuração, e não só os escolhidos: com --project
// ou --shard, a execução falha de propósito. O CI roda os nove projetos num job só; para
// dividir em partes, o relator precisa juntar os resultados antes de contar.
// A preparação global tests/apoio/relator-presente.ts recusa a execução sem este relator.
// https://playwright.dev/docs/api/class-reporter#reporter-on-end
import { relative } from 'node:path';
import type {
  FullConfig,
  FullResult,
  Reporter,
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

export interface Opcoes {
  // Caminhos relativos à pasta dos testes, como 'tela/guarda.spec.ts'.
  obrigatorios?: string[];
}

export default class RelatorDaTela implements Reporter {
  private readonly obrigatorios: string[];
  private projetos: string[] = [];
  // Projeto → arquivos com pelo menos um teste que rodou.
  private readonly rodaram = new Map<string, Set<string>>();
  private readonly problemas: string[] = [];

  constructor({ obrigatorios = OBRIGATORIOS }: Opcoes = {}) {
    this.obrigatorios = obrigatorios;
  }

  onBegin(config: FullConfig): void {
    this.projetos = config.projects.map((projeto) => projeto.name);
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
    const arquivo = relative(projeto?.testDir ?? '', teste.location.file)
      .split('\\')
      .join('/');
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
