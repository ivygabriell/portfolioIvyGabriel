// Prova no navegador de "Redirecionamentos fixos" (CONSTRAINTS.md): as três variantes de
// //evil.com não levam a outro site, nem pedem nada fora dele, nos três motores. O
// tests/seguranca/hospedagem.test.ts confere as mesmas respostas por HTTP, sem navegador.
// Nada vai à rede de verdade: o route bloqueia toda outra origem, e todo pedido que não é do
// site, inclusive o destino de um redirecionamento, que o route não vê, vai à rede de fora
// (tests/apoio/rede-de-fora.ts), um proxy local que registra o pedido e responde 502.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import type { BrowserContext, Page } from '@playwright/test';
import {
  abrirRedeDeFora,
  abrirSiteQueSai,
  proxyPara,
  type RedeDeFora,
} from '../apoio/rede-de-fora';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test as base } from '../apoio/tela';

// O Playwright exige o primeiro argumento desestruturado, e o ESLint recusa o padrão vazio:
// os dois fixtures pedem o browserName, que não muda nada neles.
const test = base.extend<{ redeDeFora: RedeDeFora; siteQueSai: string }>({
  redeDeFora: async ({ browserName }, usar) => {
    void browserName;
    const rede = await abrirRedeDeFora();
    await usar(rede);
    await rede.fechar();
  },
  // O contexto de cada teste manda à rede de fora tudo o que não é do site.
  proxy: async ({ redeDeFora }, usar) => {
    await usar(proxyPara(redeDeFora, enderecoDe('previa')));
  },
  // Para os controles: um site local que responde 302 para http://evil.test/.
  siteQueSai: async ({ browserName }, usar) => {
    void browserName;
    const saida = await abrirSiteQueSai('http://evil.test/');
    await usar(saida.endereco);
    await saida.fechar();
  },
});

// Toda origem diferente do site é bloqueada e registrada.
async function bloquearOutrasOrigens(contexto: BrowserContext, site: string): Promise<string[]> {
  const bloqueadas: string[] = [];
  await contexto.route(
    (endereco) => endereco.origin !== site,
    (rota) => {
      bloqueadas.push(rota.request().url());
      return rota.abort('blockedbyclient');
    },
  );
  return bloqueadas;
}

interface Navegacao {
  pagina: Page;
  site: string;
  rede: RedeDeFora;
  bloqueadas: string[];
}

// As afirmações de que a navegação ficou no site, as mesmas nos casos e no controle.
function afirmarQueFicouNoSite({ pagina, site, rede, bloqueadas }: Navegacao): void {
  expect(rede.pedidos, 'pedidos que chegaram à rede de fora').toEqual([]);
  expect(bloqueadas, 'pedidos a outra origem, bloqueados pelo route').toEqual([]);
  expect(new URL(pagina.url()).origin, 'origem da página final').toBe(site);
}

// O endereço vai inteiro ao navegador: page.goto('//evil.com') resolveria para outro site.
// No navegador, a barra invertida vira barra (URL Standard), e /\evil.com chega à hospedagem
// como //evil.com. A forma crua, que só um cliente HTTP manda, é provada por HTTP em
// tests/seguranca/hospedagem.test.ts.
for (const { caminho, pedido } of [
  { caminho: '//evil.com', pedido: '//evil.com' },
  { caminho: '/\\evil.com', pedido: '//evil.com' },
  { caminho: '/x//evil.com', pedido: '/x//evil.com' },
]) {
  test(`${caminho} fica no site e termina na página não encontrada`, async ({
    page,
    context,
    guarda,
    redeDeFora,
  }) => {
    const site = enderecoDe('previa');
    const bloqueadas = await bloquearOutrasOrigens(context, site);

    const resposta = await page.goto(`${site}${caminho}`);

    guarda.paginaNaoEncontrada(resposta);
    // Passou pelo redirecionamento da hospedagem, e não direto para a 404.
    expect(resposta?.request().redirectedFrom()?.url()).toBe(`${site}${pedido}`);
    afirmarQueFicouNoSite({ pagina: page, site, rede: redeDeFora, bloqueadas });
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });
}

// Os controles rodam num contexto próprio, com a mesma rede de fora: a navegação para fora
// do site responde 502, e o aviso do navegador sobre ele não passa pela guarda.
test.describe('controle', () => {
  test('as mesmas afirmações acusam um 302 para fora do site, que só o proxy vê', async ({
    browser,
    redeDeFora,
    siteQueSai,
  }) => {
    const contexto = await browser.newContext({ proxy: proxyPara(redeDeFora, siteQueSai) });
    const bloqueadas = await bloquearOutrasOrigens(contexto, siteQueSai);
    const pagina = await contexto.newPage();

    await pagina.goto(`${siteQueSai}/sai`);

    expect(redeDeFora.pedidos).toEqual(['http://evil.test/']);
    // O route não vê o destino de um redirecionamento; por isso a rede de fora existe.
    expect(bloqueadas).toEqual([]);
    expect(() =>
      afirmarQueFicouNoSite({ pagina, site: siteQueSai, rede: redeDeFora, bloqueadas }),
    ).toThrow('pedidos que chegaram à rede de fora');
    await contexto.close();
  });

  test('erro da ferramenta: sem a rede de fora, a navegação falha, e não passa', async ({
    browser,
    redeDeFora,
    siteQueSai,
  }) => {
    const contexto = await browser.newContext({ proxy: proxyPara(redeDeFora, siteQueSai) });
    const pagina = await contexto.newPage();
    await redeDeFora.fechar();

    await expect(pagina.goto(`${siteQueSai}/sai`)).rejects.toThrow();
    await contexto.close();
  });
});
