// Testes de tela (CONSTRAINTS.md, "Testes de tela", "Acessibilidade" e as linhas de
// segurança que rodam no navegador): três tamanhos em três motores, nove projetos.
// Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
// Referências: https://playwright.dev/docs/test-configuration
// https://playwright.dev/docs/test-projects e https://playwright.dev/docs/test-global-setup-teardown
import { defineConfig } from '@playwright/test';
import { TESTES_DO_PLAYWRIGHT } from './scripts/regras-do-piso.mjs';

// O celular primeiro (mobile-first, R-33).
const TAMANHOS = {
  celular: { width: 360, height: 640 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 720 },
};
const MOTORES = ['chromium', 'firefox', 'webkit'] as const;

// O axe roda só no Chromium (CONSTRAINTS.md, "Acessibilidade"). A diferença entre motores
// fica no projeto, nunca num skip.
const SO_NO_CHROMIUM = ['tela/acessibilidade.spec.ts'];

export default defineConfig({
  testDir: './tests',
  testMatch: TESTES_DO_PLAYWRIGHT,
  // Um .only esquecido faz o CI falhar, e nenhum teste ganha outra chance (piso).
  forbidOnly: !!process.env.CI,
  retries: 0,
  // Uma nova tentativa pedida num arquivo (test.describe.configure) faria o teste "flaky"
  // passar com saída 0; assim, a execução falha. O ESLint também recusa o retries ali.
  failOnFlakyTests: true,
  fullyParallel: true,
  // Primeiro, a execução não começa sem o relator da tela; depois, os dois builds do
  // CONSTRAINTS.md, servidos pelo wrangler dev (tests/apoio/hospedagem.ts).
  globalSetup: ['./tests/apoio/relator-presente.ts', './tests/apoio/servidores-da-tela.ts'],
  // O relator da tela falha a execução se algum projeto rodar zero testes, deixar de rodar
  // um arquivo obrigatório, ou se algum teste não rodar ou ganhar nova tentativa.
  reporter: [
    ['list'],
    [
      './tests/apoio/relator-da-tela.ts',
      {
        obrigatorios: [
          'tela/guarda.spec.ts',
          'seguranca/sem-rastro.spec.ts',
          'seguranca/redirecionamentos.spec.ts',
        ],
      },
    ],
  ],
  outputDir: 'test-results/tela',
  projects: MOTORES.flatMap((motor) =>
    Object.entries(TAMANHOS).map(([tamanho, viewport]) => ({
      name: `${motor}-${tamanho}`,
      use: { browserName: motor, viewport },
      testIgnore: motor === 'chromium' ? [] : SO_NO_CHROMIUM,
    })),
  ),
});
