// Prova no navegador de "Redirecionamentos fixos" (CONSTRAINTS.md): as três variantes de
// //evil.com não levam a outro site, nem pedem nada fora dele, nos três motores. O
// tests/seguranca/hospedagem.test.ts confere as mesmas respostas por HTTP, sem navegador.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { registrarRequisicoes } from '../apoio/rastros';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

// O endereço vai inteiro ao navegador: page.goto('//evil.com') resolveria para outro site.
for (const caminho of ['//evil.com', '/\\evil.com', '/x//evil.com']) {
  test(`${caminho} fica no site e termina na página não encontrada`, async ({
    page,
    context,
    guarda,
  }) => {
    const site = enderecoDe('previa');
    const requisicoes = registrarRequisicoes(context);

    const resposta = await page.goto(`${site}${caminho}`);

    guarda.paginaNaoEncontrada(resposta);
    // Passou pelo redirecionamento da hospedagem, e não direto para a 404.
    expect(resposta?.request().redirectedFrom()?.url()).toMatch(/evil\.com$/);
    expect(new URL(page.url()).origin).toBe(site);
    expect(requisicoes.filter((endereco) => new URL(endereco).origin !== site)).toEqual([]);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });
}

// Controle positivo: um redirecionamento que sai do site é acusado pelas mesmas afirmações.
// Os dois lados são respondidos aqui; nada vai à rede.
test('controle: acusa um redirecionamento para outro site', async ({ page, context }) => {
  const site = enderecoDe('previa');
  const requisicoes = registrarRequisicoes(context);
  // Um 302 respondido pelo route não passa o destino pelo route; o refresh passa.
  await context.route(`${site}/sai`, (rota) =>
    rota.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<meta http-equiv="refresh" content="0;url=https://evil.test/">',
    }),
  );
  await context.route('https://evil.test/', (rota) =>
    rota.fulfill({ status: 200, contentType: 'text/html', body: '<title>fora</title>' }),
  );

  await page.goto(`${site}/sai`);
  await page.waitForURL('https://evil.test/');

  expect(new URL(page.url()).origin).not.toBe(site);
  expect(requisicoes.filter((endereco) => new URL(endereco).origin !== site)).toEqual([
    'https://evil.test/',
  ]);
});
