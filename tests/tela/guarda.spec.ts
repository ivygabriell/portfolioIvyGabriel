// Controles positivos da guarda de tests/apoio/tela.ts, nos nove projetos: cada tipo de
// problema é acusado em cada motor. Cada teste consome só o aviso que afirmou; o
// tests/metas/guarda-da-tela.test.ts prova que a guarda faz o teste falhar quando ninguém
// o consome. Este é o único arquivo que importa o consumir (eslint.config.mjs).
import type { Page } from '@playwright/test';
import { consumir } from '../apoio/consumir';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test, type Guarda } from '../apoio/tela';

// Os três motores também escrevem no console o bloqueio da CSP de um código rodado pelo
// teste; a guarda vigia o evento e o console.
function consumirOBloqueioNoConsole(guarda: Guarda): void {
  consumir(guarda, 'console', /Content[- ]Security[- ]Policy/);
}

function inserirScriptEmLinha(texto: string): void {
  const script = document.createElement('script');
  script.textContent = texto;
  document.body.append(script);
}

// A ilha do menu montou: o JavaScript do site rodou antes do teste.
async function abrirComAIlha(pagina: Page): Promise<void> {
  await pagina.goto(`${enderecoDe('previa')}/pt/`);
  await expect(pagina.locator('[data-ilha="menu"] [data-estado]')).toBeVisible();
}

// O teste com esta etiqueta abre a página ele mesmo, depois de preparar a falha.
const ABRE_SOZINHO = '@abre-sozinho';
test.beforeEach(async ({ page }, { tags }) => {
  if (!tags.includes(ABRE_SOZINHO)) await abrirComAIlha(page);
});

test('acusa uma imagem de outro domínio, que a CSP bloqueia', async ({ page, guarda }) => {
  await page.evaluate(() => {
    const imagem = document.createElement('img');
    imagem.src = 'https://rastro.test/pixel.png';
    imagem.alt = '';
    document.body.append(imagem);
  });

  await expect.poll(() => guarda.violacoes).toEqual([expect.stringMatching(/^img-src /)]);
  consumir(guarda, 'violacoes', /^img-src /);
  consumirOBloqueioNoConsole(guarda);
});

test('acusa um script em linha, que a CSP bloqueia', async ({ page, guarda }) => {
  await page.evaluate(inserirScriptEmLinha, 'document.title = "em linha"');

  await expect.poll(() => guarda.violacoes).toEqual([expect.stringMatching(/^script-src/)]);
  await expect(page).not.toHaveTitle('em linha');
  consumir(guarda, 'violacoes', /^script-src/);
  consumirOBloqueioNoConsole(guarda);
});

test('a ida e volta pega, sem espera, a violação de um setTimeout(0) da última ação', async ({
  page,
  guarda,
}) => {
  await page.evaluate(() => {
    setTimeout(() => {
      const script = document.createElement('script');
      script.textContent = 'document.title = "tarde"';
      document.body.append(script);
    }, 0);
  });

  await guarda.esperarAvisos();

  expect(guarda.violacoes).toEqual([expect.stringMatching(/^script-src/)]);
  consumir(guarda, 'violacoes', /^script-src/);
  consumirOBloqueioNoConsole(guarda);
});

test('acusa um erro no console', async ({ page, guarda }) => {
  await page.evaluate(() => console.error('erro de prova no console'));

  await expect
    .poll(() => guarda.errosNoConsole())
    .toEqual([expect.stringContaining('erro de prova no console')]);
  consumir(guarda, 'console', /^erro de prova no console /);
});

// A raiz que salta não pede as fontes, e por isso a guarda não tem exceção para elas (issue #153):
// uma fonte do site que falha na página que fica é acusada nos três motores. A falha vale desde a
// primeira carga: numa recarga, o WebKit usa a cópia da memória e nem pede a fonte. Com e sem o
// pedido antecipado do HTML (LetrasDoTexto.tsx), porque cada um falha por um caminho.
for (const antecipado of [true, false])
  test(
    `acusa uma fonte do site que não carrega, ${antecipado ? 'com' : 'sem'} o pedido antecipado`,
    { tag: ABRE_SOZINHO },
    async ({ page, guarda }) => {
      await page.route(/\/pt\/$/, async (rota) => {
        const resposta = await rota.fetch();
        const html = await resposta.text();
        const semPedido = html.replace(/<link rel="preload"[^>]*as="font"[^>]*>/g, '');
        expect(semPedido, 'o HTML tem o pedido antecipado').not.toBe(html);
        await rota.fulfill({ response: resposta, body: antecipado ? html : semPedido });
      });
      await page.route(/\/fontes\/figtree\/300-900\.woff2$/, (rota) =>
        rota.fulfill({ status: 404, body: '' }),
      );

      await abrirComAIlha(page);

      await expect
        .poll(() => guarda.errosNoConsole())
        .toContainEqual(expect.stringContaining('/fontes/figtree/300-900.woff2'));
      await guarda.esperarAvisos();
      consumir(guarda, 'console', /\/fontes\/figtree\/300-900\.woff2/);
    },
  );

test('acusa um erro não tratado da página', async ({ page, guarda }) => {
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error('erro de prova da página');
    });
  });

  await expect
    .poll(() => guarda.errosDaPagina)
    .toEqual([expect.stringContaining('erro de prova da página')]);
  consumir(guarda, 'errosDaPagina', /erro de prova da página/);
});

// Quantos avisos do 404 cada motor escreve no console ao abrir a página não encontrada.
// Observado no CI, run 50659964954 (commit 8d3ae05), nos três tamanhos: o Chromium e o WebKit
// escrevem um; o Firefox não escreve nenhum. Por isso o filtro fica provado no Chromium, no
// WebKit e em tests/metas/aviso-do-404.test.ts, e no Firefox o teste afirma que não há aviso.
// Se um motor mudar, o teste acusa; um motor fora da tabela não compila.
const AVISOS_DO_404_POR_MOTOR: Record<'chromium' | 'firefox' | 'webkit', number> = {
  chromium: 1,
  webkit: 1,
  firefox: 0,
};

test('aceita o aviso do 404 da página afirmada como não encontrada', async ({
  page,
  guarda,
  browserName,
}) => {
  const naoEncontrada = `${enderecoDe('previa')}/nao-existe`;
  guarda.paginaNaoEncontrada(await page.goto(naoEncontrada));
  await guarda.esperarAvisos();

  // O que chegou ao console antes do filtro: sem o aviso, o filtro não teria o que retirar,
  // e o teste passaria sem provar nada.
  const aviso = {
    texto: expect.stringMatching(/^Failed to load resource: .*\b404\b/),
    endereco: naoEncontrada,
  };
  expect(guarda.console).toEqual(
    Array.from({ length: AVISOS_DO_404_POR_MOTOR[browserName] }, () => aviso),
  );
  expect(guarda.errosNoConsole()).toEqual([]);
});

test('consumir retira só o que casa com o padrão e falha se nada casar', async ({
  page,
  guarda,
}) => {
  await page.evaluate(() => {
    const imagem = document.createElement('img');
    imagem.src = 'https://rastro.test/pixel.png';
    imagem.alt = '';
    document.body.append(imagem);
  });
  await page.evaluate(inserirScriptEmLinha, 'document.title = "em linha"');
  await expect
    .poll(() => guarda.violacoes)
    .toEqual([expect.stringMatching(/^img-src /), expect.stringMatching(/^script-src/)]);

  expect(() => consumir(guarda, 'violacoes', /^font-src /)).toThrow(/casam com/);
  consumir(guarda, 'violacoes', /^img-src /);

  expect(guarda.violacoes).toEqual([expect.stringMatching(/^script-src/)]);
  consumir(guarda, 'violacoes', /^script-src/);
  consumirOBloqueioNoConsole(guarda);
});

// Cada leitura da guarda é uma cópia: um teste que force o tipo e mude o que leu não muda a
// guarda, nem o que o fim do fixture confere.
test.describe('cada leitura da guarda é uma cópia', () => {
  test('esvaziar as violações lidas não esvazia a guarda', async ({ page, guarda }) => {
    await page.evaluate(inserirScriptEmLinha, 'document.title = "em linha"');
    await expect.poll(() => guarda.violacoes).toHaveLength(1);

    (guarda.violacoes as string[]).length = 0;

    expect(guarda.violacoes).toEqual([expect.stringMatching(/^script-src/)]);
    consumir(guarda, 'violacoes', /^script-src/);
    consumirOBloqueioNoConsole(guarda);
  });

  test('esvaziar o console lido não esvazia a guarda', async ({ page, guarda }) => {
    await page.evaluate(() => console.error('erro de prova no console'));
    await expect.poll(() => guarda.console).toHaveLength(1);

    (guarda.console as unknown[]).splice(0);

    expect(guarda.errosNoConsole()).toEqual([expect.stringContaining('erro de prova no console')]);
    consumir(guarda, 'console', /^erro de prova no console /);
  });

  test('mudar o texto de um erro do console lido não muda a guarda', async ({ page, guarda }) => {
    await page.evaluate(() => console.error('erro de prova no console'));
    await expect.poll(() => guarda.console).toHaveLength(1);

    const lidos = guarda.console;
    lidos.forEach((erro) => {
      erro.texto = 'texto trocado';
    });

    expect(lidos).toEqual([{ texto: 'texto trocado', endereco: expect.any(String) }]);
    expect(guarda.errosNoConsole()).toEqual([expect.stringContaining('erro de prova no console')]);
    consumir(guarda, 'console', /^erro de prova no console /);
  });

  test('esvaziar os erros da página lidos não esvazia a guarda', async ({ page, guarda }) => {
    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error('erro de prova da página');
      });
    });
    await expect.poll(() => guarda.errosDaPagina).toHaveLength(1);

    (guarda.errosDaPagina as string[]).pop();

    expect(guarda.errosDaPagina).toEqual([expect.stringContaining('erro de prova da página')]);
    consumir(guarda, 'errosDaPagina', /erro de prova da página/);
  });
});
