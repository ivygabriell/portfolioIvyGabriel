// Prova de "Sem rastro de quem visita" (CONSTRAINTS.md): em cada endereço e nos dois builds,
// o teste percorre a página, usa cada ilha (e só conta depois de o efeito aparecer) e então
// confere que não há cookie, localStorage, sessionStorage nem IndexedDB, e que nenhuma
// requisição foi a outro domínio; na produção, só aos dois endereços da medição. A troca de
// idioma entra com o seletor de idioma, na tarefa dele.
// Na produção, o script da medição vem de verdade da rede, e o envio é interceptado aqui:
// ele não sai do CI.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import type { BrowserContext, Page } from '@playwright/test';
import { rastrosDe, registrarRequisicoes, SEM_RASTRO } from '../apoio/rastros';
import { enderecoDe, type Build } from '../apoio/servidores-da-tela';
import { expect, test, type Guarda } from '../apoio/tela';

// Os dois endereços da medição, conferidos na documentação da Cloudflare pela T01 (ADR 003).
const SCRIPT_DA_MEDICAO = 'https://static.cloudflareinsights.com/beacon.min.js';
const ENVIO_DA_MEDICAO = 'https://cloudflareinsights.com/cdn-cgi/rum';

const PAGINAS = ['/', '/pt/', '/en/'];
const NAO_ENCONTRADAS = ['/nao-existe', '/en/nao-existe'];

interface Rede {
  requisicoes: string[];
  envios: string[];
  bloqueadas: string[];
}

// Tudo o que sai do site passa por aqui: o script da medição segue para a rede, o envio da
// medição é respondido aqui com 204 e o resto também é respondido aqui, com 204, sem sair
// da máquina, e fica em bloqueadas, que o teste acusa. Responder, e não abortar, deixa o
// console igual nos três motores.
async function vigiarRede(contexto: BrowserContext, site: string): Promise<Rede> {
  const rede: Rede = { requisicoes: registrarRequisicoes(contexto), envios: [], bloqueadas: [] };
  await contexto.route(
    (endereco) => endereco.origin !== site,
    async (rota) => {
      const endereco = rota.request().url();
      if (endereco === SCRIPT_DA_MEDICAO) return rota.continue();
      if (endereco === ENVIO_DA_MEDICAO) {
        rede.envios.push(endereco);
        return rota.fulfill({ status: 204 });
      }
      rede.bloqueadas.push(endereco);
      return rota.fulfill({ status: 204 });
    },
  );
  return rede;
}

async function percorrerEUsarAsIlhas(pagina: Page): Promise<void> {
  await pagina.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect
    .poll(() =>
      pagina.evaluate(
        () =>
          Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight,
      ),
    )
    .toBe(true);
  await pagina.getByRole('button', { name: 'Ilha de prova' }).click();
  await expect(pagina.getByRole('status')).toHaveText('Cliques: 1');
}

async function abrir(pagina: Page, guarda: Guarda, build: Build, caminho: string): Promise<void> {
  const resposta = await pagina.goto(`${enderecoDe(build)}${caminho}`);
  if (NAO_ENCONTRADAS.includes(caminho)) guarda.paginaNaoEncontrada(resposta);
  else expect(resposta?.status()).toBe(200);
}

test.describe('na prévia', () => {
  for (const caminho of [...PAGINAS, ...NAO_ENCONTRADAS]) {
    test(`${caminho} não deixa rastro nem pede nada a outro domínio`, async ({
      page,
      context,
      guarda,
    }) => {
      const rede = await vigiarRede(context, enderecoDe('previa'));

      await abrir(page, guarda, 'previa', caminho);
      await percorrerEUsarAsIlhas(page);

      expect(await rastrosDe(page, rede.requisicoes)).toEqual(SEM_RASTRO);
      expect(rede.bloqueadas).toEqual([]);
    });
  }
});

test.describe('na produção', () => {
  for (const caminho of [...PAGINAS, ...NAO_ENCONTRADAS]) {
    test(`${caminho} só pede os dois endereços da medição, e o envio não sai`, async ({
      page,
      context,
      guarda,
    }) => {
      const rede = await vigiarRede(context, enderecoDe('producao'));
      const carga = page.waitForRequest(SCRIPT_DA_MEDICAO);

      await abrir(page, guarda, 'producao', caminho);
      await percorrerEUsarAsIlhas(page);

      const script = await carga;
      const resposta = await script.response();
      expect(
        resposta?.status(),
        `o script da medição não carregou da rede: ${script.failure()?.errorText ?? 'sem resposta'}`,
      ).toBe(200);
      await expect
        .poll(() => rede.envios, { message: 'o script da medição não tentou o envio' })
        .toContain(ENVIO_DA_MEDICAO);
      expect(
        await rastrosDe(page, rede.requisicoes, [SCRIPT_DA_MEDICAO, ENVIO_DA_MEDICAO]),
      ).toEqual(SEM_RASTRO);
      expect(rede.bloqueadas).toEqual([]);
    });
  }
});

// Controles positivos: com a CSP desligada só neste contexto, o que a página guardar ou
// pedir a outro domínio é acusado. Nada sai: a rede é vigiada como nos testes acima.
test.describe('controle positivo', () => {
  test.use({ bypassCSP: true });

  test('acusa cookie, localStorage, sessionStorage e IndexedDB postos de propósito', async ({
    page,
    context,
    guarda,
  }) => {
    const rede = await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');

    await page.evaluate(async () => {
      document.cookie = 'rastro=1; path=/';
      localStorage.setItem('rastro', '1');
      sessionStorage.setItem('rastro', '1');
      await new Promise((pronto) => {
        indexedDB.open('rastro').onsuccess = pronto;
      });
    });

    expect(await rastrosDe(page, rede.requisicoes)).toEqual({
      ...SEM_RASTRO,
      cookies: [expect.stringMatching(/^rastro /)],
      localStorage: 1,
      sessionStorage: 1,
      indexedDB: ['rastro'],
    });
  });

  test('acusa uma requisição a outro domínio, que fica bloqueada', async ({
    page,
    context,
    guarda,
  }) => {
    const rede = await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');

    await page.evaluate(() => fetch('https://rastro.test/pixel', { mode: 'no-cors' }));

    expect((await rastrosDe(page, rede.requisicoes)).foraDoSite).toEqual([
      'https://rastro.test/pixel',
    ]);
    expect(rede.bloqueadas).toEqual(['https://rastro.test/pixel']);
  });

  test('acusa um envio da medição que não é o interceptado', async ({ page, context, guarda }) => {
    const rede = await vigiarRede(context, enderecoDe('producao'));
    await abrir(page, guarda, 'producao', '/pt/');
    await expect.poll(() => rede.envios).toContain(ENVIO_DA_MEDICAO);

    const outro = 'https://cloudflareinsights.com/cdn-cgi/rum?outro=1';
    await page.evaluate((endereco) => fetch(endereco, { mode: 'no-cors' }), outro);

    expect(
      (await rastrosDe(page, rede.requisicoes, [SCRIPT_DA_MEDICAO, ENVIO_DA_MEDICAO])).foraDoSite,
    ).toEqual([outro]);
    expect(rede.bloqueadas).toEqual([outro]);
  });
});
