// Testes de tela (CONSTRAINTS.md, "Testes de tela", "Acessibilidade" e as linhas de
// segurança que rodam no navegador): três tamanhos em três motores, nove projetos.
// Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
// Referências: https://playwright.dev/docs/test-configuration
// https://playwright.dev/docs/test-projects e https://playwright.dev/docs/test-global-setup-teardown
import { defineConfig } from '@playwright/test';
import { TESTES_DO_PLAYWRIGHT } from './scripts/regras-do-piso.mjs';

// O celular primeiro (mobile-first, R-33).
export const TAMANHOS = {
  celular: { width: 360, height: 640 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 720 },
};
export const MOTORES = ['chromium', 'firefox', 'webkit'] as const;

// O axe roda só no Chromium (CONSTRAINTS.md, "Acessibilidade"). A diferença entre motores
// fica no projeto, nunca num skip.
export const SO_NO_CHROMIUM = ['tela/acessibilidade.spec.ts'];

export default defineConfig({
  testDir: './tests',
  testMatch: TESTES_DO_PLAYWRIGHT,
  // Um .only esquecido faz o CI falhar, e nenhum teste ganha outra chance (piso).
  forbidOnly: !!process.env.CI,
  retries: 0,
  fullyParallel: true,
  // Os dois builds do CONSTRAINTS.md, servidos pelo wrangler dev (tests/apoio/hospedagem.ts).
  globalSetup: './tests/apoio/servidores-da-tela.ts',
  // O relator da tela falha a execução se algum projeto rodar zero testes ou pular algum.
  reporter: [['list'], ['./tests/apoio/relator-da-tela.ts']],
  outputDir: 'test-results/tela',
  projects: MOTORES.flatMap((motor) =>
    Object.entries(TAMANHOS).map(([tamanho, viewport]) => ({
      name: `${motor}-${tamanho}`,
      use: { browserName: motor, viewport },
      testIgnore: motor === 'chromium' ? [] : SO_NO_CHROMIUM,
    })),
  ),
});
