// Primeira preparação global dos testes de tela: a execução não começa sem o relator da
// tela, que faz valer as regras que o Playwright sozinho não cobra. Um --reporter na linha
// de comando troca a lista inteira de relatores, e esta preparação recebe a lista já trocada.
// https://playwright.dev/docs/api/class-fullconfig#full-config-reporter
import type { FullConfig } from '@playwright/test/reporter';

export default function exigirORelator(config: FullConfig): void {
  const presente = config.reporter.some(([nome]) =>
    /[/\\]tests[/\\]apoio[/\\]relator-da-tela\.ts$/.test(nome),
  );
  if (!presente)
    throw new Error(
      `o relator da tela não está nesta execução (relatores: ${config.reporter.map(([nome]) => nome).join(', ')}). Rode sem --reporter: npm run check:tela.`,
    );
}
