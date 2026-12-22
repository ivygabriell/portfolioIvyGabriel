// Medição temporária da issue #123: sai da branch antes do PR.
import { afterEach, expect, it } from 'vitest';
import { apagarPastas, rodar, TELA } from './rodar-a-guarda';

afterEach(() => apagarPastas());

const teste = `${TELA}
test('abre a página e age', async ({ page }) => {
  await page.route('http://site.test/', (rota) =>
    rota.fulfill({
      status: 200,
      contentType: 'text/html',
      headers: { 'content-security-policy': "default-src 'none'" },
      body: '<!doctype html><html lang="pt-BR"><title>caso</title><main>limpa</main></html>',
    }),
  );
  await page.goto('http://site.test/');
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'document.title = 2';
    document.body.append(script);
  });
});
`;

// O Vitest mostra o tempo de cada caso no log: é a medida de um processo filho por motor.
const MOTORES = process.env.CI
  ? ['chromium-celular', 'firefox-celular', 'webkit-celular']
  : ['chromium-celular', 'webkit-celular'];

it.each([...MOTORES, ...MOTORES])(
  'medição da issue #123: só o %s',
  (motor) => {
    const r = rodar({ teste, projetos: [motor] });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('1 failed');
  },
  120_000,
);
