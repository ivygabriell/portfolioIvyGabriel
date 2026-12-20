// Primeira preparação global dos testes de tela: a execução não começa sem o relator da
// tela, que faz valer as regras que o Playwright sozinho não cobra. Um --reporter na linha
// de comando troca a lista inteira de relatores, e esta preparação recebe a lista já trocada.
// https://playwright.dev/docs/api/class-fullconfig#full-config-reporter
import type { FullConfig } from '@playwright/test/reporter';
import type { Opcoes } from './relator-da-tela';

const RELATOR = /[/\\]tests[/\\]apoio[/\\]relator-da-tela\.ts$/;

export default function exigirORelator(config: FullConfig): void {
  const relator = config.reporter.find(([nome]) => RELATOR.test(nome));
  if (!relator)
    throw new Error(
      `o relator da tela não está nesta execução (relatores: ${config.reporter.map(([nome]) => nome).join(', ')}). Rode sem --reporter: npm run check:tela.`,
    );
  // Sem opções, o relator usa a lista dele; uma lista vazia tiraria a checagem.
  const opcoes = relator[1] as Opcoes | undefined;
  if (opcoes?.obrigatorios?.length === 0)
    throw new Error('a lista de arquivos obrigatórios do relator da tela está vazia.');
}
