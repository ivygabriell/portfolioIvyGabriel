// Prova de "Sem rastro de quem visita" (CONSTRAINTS.md): em cada endereço e nos dois builds,
// o teste percorre a página, usa cada ilha (e só conta depois de o efeito aparecer) e então
// confere que não há cookie, localStorage, sessionStorage nem IndexedDB, e que nenhuma
// requisição foi a outro domínio; na produção, só aos dois endereços da medição. Depois, troca
// de idioma pelo link do cabeçalho (R-02) e faz o mesmo na página do outro idioma. A raiz
// salta para o idioma do navegador; sem idioma no navegador, ela fica parada, e o percurso
// usa a raiz e escolhe o idioma pelo link dela.
// Na produção, o script da medição vem de verdade da rede, e o envio é interceptado aqui:
// ele não sai do CI.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { globSync, readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import type { BrowserContext, Locator, Page } from '@playwright/test';
import { afirmarQueAMedicaoRodou, ENVIO_DA_MEDICAO, SCRIPT_DA_MEDICAO } from '../apoio/medicao';
import { rastrosDe, registrarRequisicoes, SEM_RASTRO } from '../apoio/rastros';
import { enderecoDe, type Build } from '../apoio/servidores-da-tela';
import { expect, test, type Guarda } from '../apoio/tela';

const PAGINAS = ['/', '/pt/', '/en/'];
const NAO_ENCONTRADAS = ['/nao-existe', '/en/nao-existe'];

// Quanto espera uma ação do Playwright, ou uma promessa da página, que sozinha só pararia no prazo do
// teste, às vezes sem dizer onde (issue #258). Medido no WebKit do Playwright 1.66: de 10 cliques
// parados até o prazo do teste, 6 saíram no erro sem o passo. Com o prazo da ação, o erro traz o alvo
// e o motivo. A navegação fica sem prazo próprio: na produção, ela espera a rede de verdade.
const PRAZO_MS = 10_000;
test.use({ actionTimeout: PRAZO_MS });

/** O que a página mostra quando uma espera estoura. */
async function ondeEsta(pagina: Page): Promise<string> {
  const medida = pagina.evaluate(() => {
    const ilhas = [...document.querySelectorAll<HTMLElement>('[data-ilha]')];
    const nomes = (quais: HTMLElement[]) => quais.map((ilha) => ilha.dataset.ilha);
    return {
      endereco: location.href,
      rolagem: window.scrollY,
      tela: window.innerHeight,
      altura: document.documentElement.scrollHeight,
      // O menu não é do carregador, e nunca diz que montou.
      montadas: nomes(ilhas.filter((ilha) => 'montada' in ilha.dataset)),
      faltam: nomes(ilhas.filter((ilha) => !('montada' in ilha.dataset))),
      readyState: document.readyState,
      visivel: document.visibilityState,
    };
  });
  // A página que não responde também é uma resposta.
  const semResposta = new Promise<string>((pronto) =>
    setTimeout(() => pronto('a página não responde'), 2000),
  );
  return JSON.stringify(await Promise.race([medida.catch(String), semResposta]));
}

/** Espera uma promessa da página ou do teste; depois do prazo, falha dizendo qual e o estado. */
async function comPrazo<T>(pagina: Page, passo: string, espera: Promise<T>): Promise<T> {
  let relogio: NodeJS.Timeout | undefined;
  const estourou = new Promise<'estourou'>((pronto) => {
    relogio = setTimeout(() => pronto('estourou'), PRAZO_MS);
  });
  const resultado = await Promise.race([espera.then((valor) => ({ valor })), estourou]).finally(
    () => clearTimeout(relogio),
  );
  if (resultado !== 'estourou') return resultado.valor;
  throw new Error(`${passo}: ${PRAZO_MS} ms sem resposta. ${await ondeEsta(pagina)}`);
}

// O pedido do script da medição, que se espera desde antes de a página abrir: até ele sair há uma
// navegação e, às vezes, um percurso, e por isso ele não tem o prazo de uma ação.
const pedidoDaMedicao = (pagina: Page) => pagina.waitForRequest(SCRIPT_DA_MEDICAO, { timeout: 0 });

// O uso da ilha de uma seção, em tests/tela/ilhas/<pasta da seção>.json, com seletores que valem
// dentro da ilha.
interface UsoDaIlha {
  /** O que clicar. Sem ele, a ilha responde só de chegar à tela. */
  acionar?: string;
  /** O que passa a existir na tela depois do uso, e que o HTML do build não traz. */
  efeito: string;
}

// Quantas vezes o seletor aparece na página como o build a gerou: os scripts chegam vazios.
async function contarNoHtml(pagina: Page, seletor: string): Promise<number> {
  const parada = await pagina.context().newPage();
  await parada.route('**/*', (rota) =>
    rota.request().resourceType() === 'script'
      ? rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
      : rota.fallback(),
  );
  await parada.goto(pagina.url());
  const quantos = await parada.locator(seletor).count();
  await parada.close();
  return quantos;
}

// Rola até a ilha, e só mais uma vez se a página sair de lá. Depois de um link de âncora, como o
// "Voltar ao topo", o foco pode chegar antes do salto do WebKit, que então desfaz a primeira
// rolagem; mais raro, ele salta outra vez com a página já no topo. A primeira rolagem solta a âncora
// (trocarDeIdioma). Medido no WebKit do Playwright 1.66, no Mac: em 73 rolagens desfeitas, todas
// caíram no quadro seguinte, e nenhuma segunda caiu. Os dois quadros são os do percorrer().
async function rolarAteAIlha(ilha: Locator): Promise<void> {
  const nome = (await ilha.getAttribute('data-ilha')) ?? '';
  const rolagem = ilha.evaluate(async (lugar) => {
    const quadro = () => new Promise((pronto) => requestAnimationFrame(pronto));
    const naTela = () => {
      const { top, bottom } = lugar.getBoundingClientRect();
      return bottom > 0 && top < window.innerHeight;
    };
    for (let vez = 0; vez < 2; vez += 1) {
      lugar.scrollIntoView({ block: 'center', behavior: 'instant' });
      await quadro();
      await quadro();
      if (naTela()) return true;
    }
    return false;
  });
  const ficou = await comPrazo(ilha.page(), `a rolagem até a ilha ${nome}`, rolagem);
  expect(ficou, 'a página ficou na ilha').toBe(true);
}

// Leva o mouse até o alvo e clica onde ele está. Chegar já pode ser o uso: o mouse abre o projeto, e o
// botão do aberto fica com aria-disabled, que o click() do Playwright esperaria sair até o prazo
// (issue #256). O hover() confere que o alvo está à vista, parado e debaixo do mouse; o segundo vai
// atrás do que a primeira chegada moveu. Como o efeito pode vir só da chegada, o clique também
// precisa cair no alvo: é ele que prova o que o site faz ao clicar.
async function clicarComoAPessoa(alvo: Locator): Promise<void> {
  const pagina = alvo.page();
  await alvo.hover();
  await alvo.hover();
  const escuta = await alvo.evaluateHandle((elemento) => ({
    noAlvo: new Promise<boolean>((pronto) => {
      const ouvir = ({ target }: MouseEvent) => pronto(elemento.contains(target as Node));
      window.addEventListener('click', ouvir, { capture: true, once: true });
    }),
  }));
  await pagina.mouse.down();
  await pagina.mouse.up();
  const clique = escuta.evaluate(({ noAlvo }) => noAlvo);
  expect(
    await comPrazo(pagina, `o clique em ${alvo.toString()}`, clique),
    'o clique caiu no alvo',
  ).toBe(true);
}

// Chega à ilha, que só então pede o arquivo dela, e a usa. O efeito não conta se já estava lá: na
// tela antes do clique ou, na ilha sem o que clicar, no HTML do build. Assim ele prova que a ilha
// montou e respondeu.
async function usarAIlhaDaSecao(ilha: Locator, { acionar, efeito }: UsoDaIlha): Promise<void> {
  await rolarAteAIlha(ilha);
  if (acionar) {
    await expect(ilha.locator(acionar).first(), 'a ilha montou').toBeVisible();
    await expect(ilha.locator(efeito), 'o efeito antes do uso').toHaveCount(0);
    await clicarComoAPessoa(ilha.locator(acionar).first());
  } else {
    const nome = (await ilha.getAttribute('data-ilha')) ?? '';
    const noHtml = await contarNoHtml(ilha.page(), `[data-ilha="${nome}"] :is(${efeito})`);
    expect(noHtml, 'o efeito já está no HTML do build').toBe(0);
  }
  await expect(ilha.locator(efeito).first(), 'a ilha respondeu').toBeVisible();
  // Uma ilha com botão não passa só por ter montado: o uso precisa dizer o que clicar.
  if (!acionar)
    await expect(
      ilha.locator('a, button, input, select, textarea, summary'),
      'a ilha tem o que acionar, e o uso não diz',
    ).toHaveCount(0);
}

// Cada ilha do site, pelo valor do data-ilha, com a interação que a usa e o efeito que
// precisa aparecer na tela. Uma ilha nova sem interação faz o teste falhar.
const USAR_ILHA: Record<string, (ilha: Locator) => Promise<void>> = {
  // Até 999 px, abre o menu pelo botão. Em todas as larguras, escolhe a primeira seção e
  // confere o foco no título dela; depois volta ao topo, para o percurso seguinte ver a página
  // inteira.
  menu: async (ilha) => {
    const pagina = ilha.page();
    const links = ilha.getByRole('link');
    await expect(ilha.locator('[data-estado="fechado"]'), 'o menu montou').toBeVisible();
    if ((pagina.viewportSize()?.width ?? 0) < 1000) {
      await expect(links).toHaveCount(0);
      await ilha.getByRole('button', { name: 'Menu' }).click();
      await expect(ilha.getByRole('button')).toHaveAttribute('aria-expanded', 'true');
    }
    await links.first().click();
    await expect(pagina.getByRole('heading', { level: 2 }).first()).toBeFocused();
    await expect(ilha.locator('[data-estado="fechado"]'), 'o menu fechou').toBeVisible();
    await pagina.getByRole('contentinfo').locator('a[href="#topo"]').click();
    await expect(pagina.getByRole('heading', { level: 1 })).toBeFocused();
  },
};
// As seções com ilha, pela pasta. Se a busca não acha nenhuma, o teste falha em vez de passar sem
// medir.
const DAS_SECOES = globSync('src/secoes/*/*.ilha.tsx').map((arquivo) => basename(dirname(arquivo)));
if (DAS_SECOES.length === 0) throw new Error('nenhuma ilha em src/secoes/: nada a medir');
for (const arquivo of globSync('tests/tela/ilhas/*.json')) {
  const uso = JSON.parse(readFileSync(arquivo, 'utf8')) as UsoDaIlha;
  const pasta = basename(arquivo, '.json');
  // Um uso a mais trocaria o do menu, ou ficaria sem ilha para provar.
  if (!DAS_SECOES.includes(pasta))
    throw new Error(`${arquivo}: nenhuma ilha em src/secoes/${pasta}/`);
  USAR_ILHA[pasta] = (ilha) => usarAIlhaDaSecao(ilha, uso);
}

// As ilhas de cada página, pelo caminho: o início dos dois idiomas tem o menu e uma por arquivo
// src/secoes/<pasta>/<Nome>.ilha.tsx, e a raiz e as não encontradas não têm nenhuma.
const ILHAS_DO_INICIO = ['menu', ...DAS_SECOES].sort();
const ilhasEsperadas = (pagina: Page) =>
  /^\/(pt|en)\/$/.test(new URL(pagina.url()).pathname) ? ILHAS_DO_INICIO : [];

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

// O WebKit ajusta a rolagem sozinho quando algo se mexe na tela (overflow-anchor). Na chegada ao fim,
// ele puxa a página alguns px para trás, e a rolagem parece parada (issue #232). Só ali, o percurso
// insiste. Medido no Playwright 1.66, em 1280, no Mac: sem o ajuste, nenhum recuo; com ele, a página
// recuou até 29 px e, em 140 chegadas, o fim veio em até 322 ms.
const PERTO_DO_FIM_PX = 40;
const ESPERA_NO_FIM_MS = 1000;

// Desce uma tela por vez, esperando cada quadro, até o fim da página. Falha se a página
// parar de rolar antes do fim: duas tentativas seguidas sem sair do lugar, e a contagem zera
// quando ela anda. Numa página aberta com âncora, o navegador volta à âncora uma vez quando
// refaz a página, e desfaz uma só rolagem por script (PR #133). Perto do fim, falha se não chegar
// a ele no prazo. O fim é exato: estar perto só dá mais tempo.
async function percorrer(pagina: Page): Promise<void> {
  const percurso = pagina.evaluate(
    async ([perto, espera]) => {
      const quadro = () => new Promise((pronto) => requestAnimationFrame(pronto));
      const medidas = () => ({
        scrollY: window.scrollY,
        innerHeight: window.innerHeight,
        scrollHeight: document.documentElement.scrollHeight,
      });
      const falta = () =>
        document.documentElement.scrollHeight - Math.ceil(window.scrollY + window.innerHeight);
      let paradas = 0;
      let prazo = Infinity;
      while (falta() > 0) {
        const antes = window.scrollY;
        // Na hora: a rolagem do site é suave, e dois quadros não bastariam para ela andar.
        window.scrollBy({ top: window.innerHeight, behavior: 'instant' });
        await quadro();
        await quadro();
        paradas = window.scrollY === antes ? paradas + 1 : 0;
        if (falta() > perto) {
          prazo = Infinity;
          if (paradas >= 2) return { noFim: false, ...medidas() };
        } else if (falta() > 0) {
          prazo = Math.min(prazo, performance.now() + espera);
          if (performance.now() >= prazo) return { noFim: false, ...medidas() };
          await new Promise((pronto) => setTimeout(pronto, 50));
        }
      }
      return { noFim: true, ...medidas() };
    },
    [PERTO_DO_FIM_PX, ESPERA_NO_FIM_MS] as const,
  );
  const fim = await comPrazo(pagina, 'o percurso até o fim da página', percurso);
  const { scrollY, innerHeight, scrollHeight } = fim;
  expect(
    fim,
    `a página parou de rolar antes do fim (scrollY ${scrollY}, innerHeight ${innerHeight}, scrollHeight ${scrollHeight})`,
  ).toEqual({
    noFim: true,
    scrollY: expect.any(Number),
    innerHeight: expect.any(Number),
    scrollHeight: expect.any(Number),
  });
}

// Usa cada [data-ilha] da página; falha se alguma não tiver interação em USAR_ILHA ou se as
// ilhas não forem exatamente as esperadas naquele endereço.
async function usarCadaIlha(pagina: Page): Promise<void> {
  const ilhas = pagina.locator('[data-ilha]');
  const nomes = await ilhas.evaluateAll((lugares) =>
    lugares.map((lugar) => lugar.getAttribute('data-ilha') ?? ''),
  );
  expect(
    nomes.filter((nome) => !Object.hasOwn(USAR_ILHA, nome)),
    'ilhas sem interação definida no teste',
  ).toEqual([]);
  // A ordem das seções na página é conferida em src/idiomas/paginas.test.tsx.
  expect(nomes.toSorted(), 'ilhas na página').toEqual(ilhasEsperadas(pagina));
  let usadas = 0;
  for (const [indice, nome] of nomes.entries()) {
    const usar = USAR_ILHA[nome];
    if (!usar) continue;
    await usar(ilhas.nth(indice));
    usadas += 1;
  }
  expect(usadas, 'ilhas usadas').toBe(nomes.length);
}

// Troca de idioma pelo primeiro link de idioma (o do cabeçalho) e espera a página do outro
// idioma acabar de carregar. Falha se a página não tiver o link ou se o idioma não mudar.
// Numa página aberta com âncora (/en/#topo), o load não basta: o WebKit põe o foco no alvo e rola
// até ele, às vezes só depois do load, e a renderização seguinte volta à âncora mais uma vez. O
// percurso que começa antes do foco vê as duas voltas e acusa uma página que rola (PR #147, issue
// #155). Depois do foco resta no máximo uma, que a tolerância do percorrer() já aceita: a
// primeira rolagem do percurso solta a âncora.
// https://github.com/WebKit/WebKit/blob/86cf0b16776bad523f79e5c94adeb554a95151bd/Source/WebCore/page/LocalFrameView.cpp
// (maintainScrollPositionAtAnchor e scheduleScrollToAnchorAndTextFragment). Medido também no WebKit
// do Playwright 1.66: em 160 chegadas roladas só depois do foco, nenhuma voltou duas vezes.
// A rede é vigiada desde antes da troca: o que a página pede durante as esperas é visto.
async function trocarDeIdioma(pagina: Page): Promise<void> {
  const links = pagina.locator('a[data-trocar-idioma]');
  await expect(links, 'links de idioma na página').not.toHaveCount(0);
  const antes = (await pagina.locator('html').getAttribute('lang')) ?? '';

  await links.first().click();

  await expect(pagina.locator('html'), 'idioma depois da troca').not.toHaveAttribute('lang', antes);
  await pagina.waitForLoadState('load');
  if (new URL(pagina.url()).hash !== '')
    await expect(pagina.locator(':target'), 'foco no alvo da âncora').toBeFocused();
}

async function percorrerEUsarAsIlhas(pagina: Page): Promise<void> {
  await percorrer(pagina);
  await usarCadaIlha(pagina);
  await trocarDeIdioma(pagina);
  await percorrer(pagina);
  await usarCadaIlha(pagina);
}

// O site como texto literal dentro de uma expressão regular.
function literal(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// A raiz salta para o idioma do navegador (R-02). O goto pode voltar antes do salto (o WebKit
// do CI volta), e o percurso rodaria no meio da navegação: espera o destino, que é exatamente
// /pt/ ou /en/, e o load dele. Só com o endereço, a troca de idioma podia sair da página antes de
// o script da medição chegar, e o navegador o cancelava (issue #152). O primeiro pedido da página
// é o da raiz, e a resposta não veio de um redirecionamento do servidor: a raiz foi mesmo vista,
// e quem saltou foi o script.
async function afirmarOSaltoDaRaiz(
  pagina: Page,
  site: string,
  pedidos: string[],
  redirecionadaDe: string | null,
): Promise<void> {
  expect(pedidos[0], 'o primeiro pedido, o da raiz').toBe(`${site}/`);
  expect(redirecionadaDe, 'a raiz sem redirecionamento do servidor').toBeNull();
  await expect(pagina, 'a raiz saltou para o idioma').toHaveURL(
    new RegExp(`^${literal(site)}/(pt|en)/$`),
  );
  await pagina.waitForLoadState('load');
}

async function abrir(pagina: Page, guarda: Guarda, build: Build, caminho: string): Promise<void> {
  const site = enderecoDe(build);
  const pedidos: string[] = [];
  pagina.on('request', (pedido) => pedidos.push(pedido.url()));
  const resposta = await pagina.goto(`${site}${caminho}`);
  if (NAO_ENCONTRADAS.includes(caminho)) guarda.paginaNaoEncontrada(resposta);
  else expect(resposta?.status()).toBe(200);
  if (caminho === '/') {
    const redirecionadaDe = resposta?.request().redirectedFrom()?.url() ?? null;
    await afirmarOSaltoDaRaiz(pagina, site, pedidos, redirecionadaDe);
  }
}

// O navegador sem nenhum idioma preferido: a raiz não salta (R-02).
async function semIdiomaNoNavegador(pagina: Page): Promise<void> {
  await pagina.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { get: () => [] });
  });
}

async function escolherOInglesNaRaiz(pagina: Page, site: string): Promise<void> {
  await pagina.locator('[data-escolher-idioma]').getByRole('link', { name: 'English' }).click();
  await expect(pagina, 'o idioma escolhido na raiz').toHaveURL(`${site}/en/`);
  await pagina.waitForLoadState('load');
}

// A raiz parada, que não tem ilha: percorre, confere isso e escolhe o inglês pelo link da
// raiz, e faz o mesmo na página escolhida.
async function usarARaizEEscolherOIdioma(pagina: Page, site: string): Promise<void> {
  await expect(pagina, 'a raiz ficou parada').toHaveURL(`${site}/`);
  await percorrer(pagina);
  await usarCadaIlha(pagina);
  await escolherOInglesNaRaiz(pagina, site);
  await percorrer(pagina);
  await usarCadaIlha(pagina);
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

  test('/ sem idioma no navegador não deixa rastro nem pede nada a outro domínio', async ({
    page,
    context,
  }) => {
    const site = enderecoDe('previa');
    const rede = await vigiarRede(context, site);
    await semIdiomaNoNavegador(page);

    expect((await page.goto(`${site}/`))?.status()).toBe(200);
    await usarARaizEEscolherOIdioma(page, site);

    expect(await rastrosDe(page, rede.requisicoes)).toEqual(SEM_RASTRO);
    expect(rede.bloqueadas).toEqual([]);
  });
});

test.describe('na produção', () => {
  for (const caminho of [...PAGINAS, ...NAO_ENCONTRADAS]) {
    test(`${caminho} só pede os dois endereços da medição, e o envio não sai`, async ({
      page,
      context,
      guarda,
    }) => {
      const rede = await vigiarRede(context, enderecoDe('producao'));
      const carga = pedidoDaMedicao(page);

      await abrir(page, guarda, 'producao', caminho);
      await percorrerEUsarAsIlhas(page);

      await comPrazo(page, 'a medição', afirmarQueAMedicaoRodou(carga, rede.envios));
      expect(
        await rastrosDe(page, rede.requisicoes, [SCRIPT_DA_MEDICAO, ENVIO_DA_MEDICAO]),
      ).toEqual(SEM_RASTRO);
      expect(rede.bloqueadas).toEqual([]);
    });
  }

  test('/ sem idioma no navegador só pede os dois endereços da medição, na página escolhida', async ({
    page,
    context,
  }) => {
    const site = enderecoDe('producao');
    const rede = await vigiarRede(context, site);
    const carga = pedidoDaMedicao(page);
    await semIdiomaNoNavegador(page);

    expect((await page.goto(`${site}/`))?.status()).toBe(200);
    await usarARaizEEscolherOIdioma(page, site);

    await comPrazo(page, 'a medição', afirmarQueAMedicaoRodou(carga, rede.envios));
    expect(await rastrosDe(page, rede.requisicoes, [SCRIPT_DA_MEDICAO, ENVIO_DA_MEDICAO])).toEqual(
      SEM_RASTRO,
    );
    expect(rede.bloqueadas).toEqual([]);
  });
});

// As esperas entre uma página e outra, com cada demora provocada de propósito: o percurso só
// começa numa página que terminou de chegar. Sem elas, os testes acima falham de vez em quando
// sem defeito nenhum (issues #152 e #155).
test.describe('a chegada em cada página', () => {
  // Segura o script da medição, que segura o load, até o teste soltar.
  async function segurarAMedicao(pagina: Page): Promise<() => void> {
    const { promise: solto, resolve } = Promise.withResolvers<true>();
    await pagina.route(SCRIPT_DA_MEDICAO, async (rota) => {
      await solto;
      await rota.fallback();
    });
    return () => resolve(true);
  }

  // Sem a espera, o passo termina logo depois de o endereço mudar; com ela, só depois de o teste
  // soltar. Numa máquina muito lenta, o prazo pode deixar de acusar a falta da espera. No caso da
  // âncora, ele sai dos 5 s que a troca dá ao foco.
  const PRESO = 'o passo segue preso';
  const terminouOuPreso = (passo: Promise<string>) =>
    Promise.race([passo, new Promise((pronto) => setTimeout(pronto, 1500, PRESO))]);

  // A troca de idioma leva a âncora (/en/#topo). Aqui, o alvo chega sem o id: a página carrega
  // inteira, e o navegador só o acha, põe o foco nele e rola até ele quando o teste manda.
  test('a troca de idioma só termina depois do foco no alvo da âncora, mesmo depois do load', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await page.addInitScript(() => {
      if (location.pathname !== '/en/') return;
      new MutationObserver((_mudancas, observador) => {
        const alvo = document.getElementById('topo');
        if (!alvo) return;
        observador.disconnect();
        alvo.removeAttribute('id');
        window.addEventListener('chegar-a-ancora', () => {
          alvo.id = 'topo';
          location.replace(location.href);
        });
      }).observe(document, { childList: true, subtree: true });
    });
    await abrir(page, guarda, 'previa', '/pt/');
    await usarCadaIlha(page);
    // O hashchange chega numa tarefa à parte: espera o link levar a âncora.
    await expect(page.locator('a[data-trocar-idioma]').first()).toHaveAttribute(
      'href',
      '/en/#topo',
    );

    const troca = trocarDeIdioma(page).then(() => 'a troca terminou');
    await expect(page).toHaveURL(/\/en\/#topo$/);
    await page.waitForLoadState('load');
    expect(await terminouOuPreso(troca)).toBe(PRESO);
    await page.evaluate(() => window.dispatchEvent(new Event('chegar-a-ancora')));

    expect(await troca).toBe('a troca terminou');
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await percorrer(page);
  });

  test('acusa a âncora que não existe na página do outro idioma', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await page.evaluate(() => {
      for (const link of document.querySelectorAll('a[data-trocar-idioma]'))
        link.setAttribute('href', '/en/#nao-existe');
    });

    await expect(trocarDeIdioma(page)).rejects.toThrow('foco no alvo da âncora');
  });

  test('acusa o alvo da âncora que não recebe o foco', async ({ page, context, guarda }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await page.addInitScript(() => {
      new MutationObserver(() => {
        document.getElementById('topo')?.removeAttribute('tabindex');
      }).observe(document, { childList: true, subtree: true });
    });
    await abrir(page, guarda, 'previa', '/pt/');
    await page.evaluate(() => {
      for (const link of document.querySelectorAll('a[data-trocar-idioma]'))
        link.setAttribute('href', '/en/#topo');
    });

    await expect(trocarDeIdioma(page)).rejects.toThrow('foco no alvo da âncora');
    await expect(page.locator(':target')).toHaveId('topo');
  });

  // O script da medição demora na página a que a raiz levou. A troca de idioma que viesse antes
  // dele o cancelaria, e a medição pareceria não ter carregado. O goto volta no commit: esperando
  // o load, ele às vezes já segue o salto e espera no lugar da função que se testa.
  test('a espera do salto da raiz só termina depois do load da página do idioma', async ({
    page,
    context,
  }) => {
    const site = enderecoDe('producao');
    const rede = await vigiarRede(context, site);
    const soltar = await segurarAMedicao(page);
    const carga = pedidoDaMedicao(page);

    await page.goto(`${site}/`, { waitUntil: 'commit' });
    const salto = afirmarOSaltoDaRaiz(page, site, [`${site}/`], null).then(() => 'a raiz saltou');
    await comPrazo(page, 'o pedido do script da medição', carga);
    expect(await terminouOuPreso(salto)).toBe(PRESO);
    soltar();

    expect(await salto).toBe('a raiz saltou');
    await percorrerEUsarAsIlhas(page);
    await comPrazo(page, 'a medição', afirmarQueAMedicaoRodou(carga, rede.envios));
  });

  test('a escolha do idioma na raiz só termina depois do load da página escolhida', async ({
    page,
    context,
  }) => {
    const site = enderecoDe('producao');
    const rede = await vigiarRede(context, site);
    const soltar = await segurarAMedicao(page);
    const carga = pedidoDaMedicao(page);
    await semIdiomaNoNavegador(page);
    await page.goto(`${site}/`);

    const escolha = escolherOInglesNaRaiz(page, site).then(() => 'o idioma foi escolhido');
    await comPrazo(page, 'o pedido do script da medição', carga);
    expect(await terminouOuPreso(escolha)).toBe(PRESO);
    soltar();

    expect(await escolha).toBe('o idioma foi escolhido');
    await comPrazo(page, 'a medição', afirmarQueAMedicaoRodou(carga, rede.envios));
  });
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

  // O mouse que chega ao nome já abre o projeto (R-03), e o botão do aberto fica com aria-disabled.
  // Com menos movimento, o detalhe abre de uma vez e tira o nome de baixo do mouse, antes de o botão
  // do mouse descer: o click() do Playwright esperaria para sempre o botão habilitar (issue #256).
  test('acusa o pedido que sai do clique num projeto que o mouse já abriu', async ({
    page,
    context,
    guarda,
  }) => {
    const rede = await vigiarRede(context, enderecoDe('previa'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrir(page, guarda, 'previa', '/pt/');
    const ilha = page.locator('[data-ilha="projetos"]');
    const botao = ilha.locator('.projetos-item:nth-child(2) .projetos-botao');
    // A ilha monta, e o letreiro só fica com um aberto quando os outros estão abaixo da tela.
    await rolarAteAIlha(ilha);
    await expect(botao, 'a ilha montou').toBeVisible();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(botao, 'só o primeiro está aberto').toHaveAttribute('aria-expanded', 'false');
    // O nome só abre com o mouse que vem de outro lugar.
    await page.mouse.move(1, 1);
    await botao.evaluate((nome) => {
      const pedir = (gesto: string) =>
        void fetch(`https://rastro.test/${gesto}?aberto=${nome.ariaExpanded}`, { mode: 'no-cors' });
      nome.addEventListener('pointerdown', () => pedir('aperto'));
      nome.addEventListener('click', () => pedir('clique'));
    });

    await USAR_ILHA.projetos?.(ilha);

    const pedidos = [
      'https://rastro.test/aperto?aberto=true',
      'https://rastro.test/clique?aberto=true',
    ];
    await expect.poll(() => rede.bloqueadas).toEqual(pedidos);
    expect((await rastrosDe(page, rede.requisicoes)).foraDoSite).toEqual(pedidos);
  });

  // O botão some debaixo do mouse que já desceu: o clique cai em quem o contém.
  test('acusa o clique que não cai no que a ilha manda acionar', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    const contato = page.locator('[data-ilha="contato"]');
    await rolarAteAIlha(contato);
    await contato.getByRole('button').evaluate((botao) => {
      botao.addEventListener('pointerdown', () => (botao.style.visibility = 'hidden'));
    });

    await expect(USAR_ILHA.contato?.(contato)).rejects.toThrow('o clique caiu no alvo');
  });

  test('acusa uma ilha sem interação definida no teste', async ({ page, context, guarda }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await page.evaluate(() => {
      const nova = document.createElement('div');
      nova.dataset.ilha = 'nova';
      document.body.append(nova);
    });

    await expect(usarCadaIlha(page)).rejects.toThrow('ilhas sem interação definida no teste');
  });

  test('acusa a ilha cujo efeito não aparece, ou já estava lá', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    const contato = page.locator('[data-ilha="contato"]');

    await expect(
      usarAIlhaDaSecao(contato, { acionar: 'button', efeito: '.nunca-aparece' }),
    ).rejects.toThrow('a ilha respondeu');
    await expect(
      usarAIlhaDaSecao(contato, { acionar: 'button', efeito: 'button' }),
    ).rejects.toThrow('o efeito antes do uso');
    // Uma ilha com o efeito já no HTML: o menu traz a lista de links do build.
    await expect(
      usarAIlhaDaSecao(page.locator('[data-ilha="menu"]'), { efeito: 'a' }),
    ).rejects.toThrow('o efeito já está no HTML do build');
    // O botão do contato só existe montado: conta como efeito, mas o uso precisa clicar nele.
    await expect(usarAIlhaDaSecao(contato, { efeito: 'button' })).rejects.toThrow(
      'a ilha tem o que acionar, e o uso não diz',
    );
  });

  // O pedido do arquivo da ilha fica sem resposta: nada quebra na página, e ela só não monta.
  test('acusa uma ilha que não monta', async ({ page, context, guarda }) => {
    await vigiarRede(context, enderecoDe('previa'));
    const pedidos: string[] = [];
    await page.route(/\/assets\/Contato\.ilha-[\w-]+\.js$/, (rota) => {
      pedidos.push(rota.request().url());
    });
    await abrir(page, guarda, 'previa', '/pt/');

    await expect(usarCadaIlha(page)).rejects.toThrow('a ilha montou');
    expect(pedidos).toHaveLength(1);
  });

  // Os dois jeitos de parar: a promessa da página, com o estado dela, e a ação do Playwright.
  test('o passo parado falha dizendo qual é, antes do prazo do teste', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await page.evaluate(() => {
      window.requestAnimationFrame = () => 0;
      document.querySelector('a[data-trocar-idioma]')?.setAttribute('aria-disabled', 'true');
    });

    await Promise.all([
      expect(percorrer(page)).rejects.toThrow(
        /^o percurso até o fim da página: 10000 ms sem resposta\. \{"endereco":".+\/pt\/","rolagem":/,
      ),
      expect(trocarDeIdioma(page)).rejects.toThrow(/locator\.click: Timeout 10000ms exceeded/),
    ]);
    // A página nova traz de volta os quadros, que a guarda espera no fim do teste.
    await page.reload();
  });

  test('acusa uma página que não rola até o fim', async ({ page, context, guarda }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await page.evaluate(() => {
      const alto = document.createElement('div');
      alto.style.height = '5000px';
      document.body.append(alto);
      window.addEventListener('scroll', () => window.scrollTo({ top: 0, behavior: 'instant' }));
    });

    await expect(percorrer(page)).rejects.toThrow('a página parou de rolar antes do fim');
  });

  // Os dois lados do limite de duas tentativas seguidas: o navegador que volta à âncora uma vez
  // desfaz só a primeira rolagem, e o percurso segue até o fim; a página que desfaz as duas
  // primeiras é acusada.
  async function desfazerAsPrimeiras(
    pagina: Page,
    quantas: number,
    umQuadroDepois = false,
  ): Promise<void> {
    const pedido = [quantas, umQuadroDepois] as const;
    await pagina.evaluate(([limite, depois]) => {
      const alto = document.createElement('div');
      alto.style.height = '5000px';
      document.body.append(alto);
      const registro = window as unknown as { desfeitas: number };
      registro.desfeitas = 0;
      window.addEventListener('scroll', () => {
        if (window.scrollY === 0 || registro.desfeitas === limite) return;
        registro.desfeitas += 1;
        const desfazer = () => window.scrollTo({ top: 0, behavior: 'instant' });
        if (depois) requestAnimationFrame(desfazer);
        else desfazer();
      });
    }, pedido);
  }
  const desfeitas = (pagina: Page) =>
    pagina.evaluate(() => (window as unknown as { desfeitas: number }).desfeitas);

  test('não acusa a página que desfaz só a primeira rolagem, e chega ao fim', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await desfazerAsPrimeiras(page, 1);

    await percorrer(page);

    expect(await desfeitas(page), 'a primeira rolagem foi desfeita').toBe(1);
    expect(
      await page.evaluate(
        () =>
          Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight,
      ),
    ).toBe(true);
  });

  test('acusa a página que desfaz as duas primeiras rolagens', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await desfazerAsPrimeiras(page, 2);

    await expect(percorrer(page)).rejects.toThrow('a página parou de rolar antes do fim');
    expect(await desfeitas(page), 'as duas rolagens foram desfeitas').toBe(2);
  });

  // Os dois lados da espera perto do fim (issue #232): a rolagem para a alguns px do fim nas
  // primeiras vezes que chegaria a ele, ou sempre. Ela é cortada antes de andar: desfeita depois, a
  // página tocaria o fim por um instante. O fim fica longe das seções, que se mexem ao entrar.
  async function segurarAntesDoFim(pagina: Page, px: number, vezes: number): Promise<void> {
    const pedido = [px, vezes] as const;
    await pagina.evaluate(([distancia, limite]) => {
      const alto = document.createElement('div');
      alto.style.height = '5000px';
      document.body.append(alto);
      const registro = window as unknown as { segurou: number };
      registro.segurou = 0;
      const rolar = window.scrollBy.bind(window);
      window.scrollBy = ((rolagem: ScrollToOptions) => {
        const ateOFim = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
        const chegaria = (rolagem.top ?? 0) >= ateOFim;
        if (!chegaria || registro.segurou === limite) return rolar(rolagem);
        registro.segurou += 1;
        rolar({ ...rolagem, top: ateOFim - distancia });
      }) as typeof window.scrollBy;
    }, pedido);
  }
  const faltaParaOFim = (pagina: Page) =>
    pagina.evaluate(
      () => document.documentElement.scrollHeight - Math.ceil(window.scrollY + window.innerHeight),
    );

  // A 29 px, o maior recuo medido no WebKit. Na terceira vez, a página já ficou parada em duas
  // tentativas seguidas, que longe do fim bastam para acusar.
  test('não acusa a página que para a 29 px do fim e depois chega a ele', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await segurarAntesDoFim(page, 29, 3);

    await percorrer(page);

    expect(
      await page.evaluate(() => (window as unknown as { segurou: number }).segurou),
      'vezes que a rolagem parou antes do fim',
    ).toBe(3);
    expect(await faltaParaOFim(page), 'px até o fim').toBeLessThanOrEqual(0);
  });

  // A 41 px, logo antes da faixa em que o percurso insiste: ali, duas tentativas paradas acusam.
  test('acusa na hora a página que para a 41 px do fim', async ({ page, context, guarda }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await segurarAntesDoFim(page, 41, 3);

    await expect(percorrer(page)).rejects.toThrow('a página parou de rolar antes do fim');
    expect(await faltaParaOFim(page), 'px até o fim').toBe(41);
  });

  // A 1 px, a menor folga possível: quem aceitasse qualquer folga no fim deixaria esta passar.
  test('acusa a página que fica parada de vez a 1 px do fim', async ({ page, context, guarda }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await segurarAntesDoFim(page, 1, Infinity);

    await expect(percorrer(page)).rejects.toThrow('a página parou de rolar antes do fim');
    expect(await faltaParaOFim(page), 'px até o fim').toBe(1);
  });

  // Os mesmos dois lados na chegada a uma ilha, com o salto um quadro depois, como o do WebKit: quem
  // confere cedo demais não o vê.
  test('não acusa a página que desfaz só a primeira rolagem até a ilha', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await desfazerAsPrimeiras(page, 1, true);

    await usarAIlhaDaSecao(page.locator('[data-ilha="contato"]'), {
      acionar: 'button',
      efeito: '[data-resultado]',
    });

    expect(await desfeitas(page), 'a primeira rolagem foi desfeita').toBe(1);
  });

  test('acusa a página que sempre desfaz a rolagem até a ilha, na segunda vez', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await desfazerAsPrimeiras(page, Infinity, true);

    await expect(
      usarAIlhaDaSecao(page.locator('[data-ilha="contato"]'), { efeito: 'button' }),
    ).rejects.toThrow('a página ficou na ilha');
    expect(await desfeitas(page), 'só duas rolagens').toBe(2);
  });

  test('acusa uma página sem nenhuma ilha', async ({ page, context, guarda }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await page.evaluate(() => {
      for (const lugar of document.querySelectorAll('[data-ilha]')) lugar.remove();
    });

    await expect(usarCadaIlha(page)).rejects.toThrow('ilhas na página');
  });

  test('acusa a raiz que não salta para o idioma', async ({ page, context, guarda }) => {
    const site = enderecoDe('previa');
    await vigiarRede(context, site);
    // O script do idioma chega vazio: a raiz fica em /, com os dois links.
    await page.route(/\/assets\/idioma-[\w-]+\.js$/, (rota) =>
      rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' }),
    );

    await expect(abrir(page, guarda, 'previa', '/')).rejects.toThrow('a raiz saltou para o idioma');
  });

  test('o endereço esperado do salto é exato', async ({ page, context, guarda }) => {
    const site = enderecoDe('previa');
    await vigiarRede(context, site);
    await abrir(page, guarda, 'previa', '/pt/');

    await expect(afirmarOSaltoDaRaiz(page, site, [`${site}/`], null)).resolves.toBeUndefined();
    await page.goto(`${site}/pt/#contato`);
    await expect(afirmarOSaltoDaRaiz(page, site, [`${site}/`], null)).rejects.toThrow(
      'a raiz saltou para o idioma',
    );
    // De volta a /pt/, sem âncora: só o site errado faz falhar.
    await page.goto(`${site}/pt/`);
    await expect(afirmarOSaltoDaRaiz(page, `${site}/x`, [`${site}/x/`], null)).rejects.toThrow(
      'a raiz saltou para o idioma',
    );
  });

  test('acusa a raiz que o servidor redireciona', async ({ page, context, guarda }) => {
    const site = enderecoDe('previa');
    await vigiarRede(context, site);
    await abrir(page, guarda, 'previa', '/pt/');

    await expect(afirmarOSaltoDaRaiz(page, site, [`${site}/`], `${site}/`)).rejects.toThrow(
      'a raiz sem redirecionamento do servidor',
    );
  });

  test('acusa a raiz que salta quando o navegador não tem idioma', async ({ page, context }) => {
    const site = enderecoDe('previa');
    await vigiarRede(context, site);
    await page.goto(`${site}/`);

    await expect(usarARaizEEscolherOIdioma(page, site)).rejects.toThrow('a raiz ficou parada');
  });

  test('acusa uma ilha conhecida numa página que não deveria ter nenhuma', async ({
    page,
    context,
    guarda,
  }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/nao-existe');
    await page.evaluate(() => {
      const lugar = document.createElement('div');
      lugar.dataset.ilha = 'menu';
      document.body.append(lugar);
    });

    await expect(usarCadaIlha(page)).rejects.toThrow('ilhas na página');
  });

  test('acusa uma página sem o link de idioma', async ({ page, context, guarda }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await page.evaluate(() => {
      for (const link of document.querySelectorAll('a[data-trocar-idioma]')) link.remove();
    });

    await expect(trocarDeIdioma(page)).rejects.toThrow('links de idioma na página');
  });

  test('acusa um link de idioma que não troca o idioma', async ({ page, context, guarda }) => {
    await vigiarRede(context, enderecoDe('previa'));
    await abrir(page, guarda, 'previa', '/pt/');
    await page.evaluate(() => {
      for (const link of document.querySelectorAll('a[data-trocar-idioma]'))
        link.setAttribute('href', '/pt/#contato');
    });

    await expect(trocarDeIdioma(page)).rejects.toThrow('idioma depois da troca');
  });

  // A troca só termina com a página do outro idioma carregada: uma imagem que a página em
  // inglês pede no começo do documento fica presa aqui e segura o load. O idioma já mudou, e a
  // troca só termina depois de a imagem sair.
  test('a troca de idioma só termina depois do load da página nova', async ({
    page,
    context,
    guarda,
  }) => {
    const site = enderecoDe('previa');
    await vigiarRede(context, site);
    let soltarAImagem = () => {};
    const imagemSolta = new Promise<void>((pronto) => {
      soltarAImagem = pronto;
    });
    await page.route(`${site}/presa.svg`, async (rota) => {
      await imagemSolta;
      await rota.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
      });
    });
    await page.addInitScript(() => {
      if (location.pathname === '/en/') new Image().src = '/presa.svg';
    });
    await abrir(page, guarda, 'previa', '/pt/');

    const troca = trocarDeIdioma(page).then(() => 'a troca terminou');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    // Sem a espera, a troca terminaria logo depois de o idioma mudar, que ela consulta a cada
    // segundo, no máximo. Com a espera, o tempo aqui não muda o resultado.
    const prazo = new Promise((pronto) => setTimeout(pronto, 1500, 'a troca segue presa'));
    expect(await Promise.race([troca, prazo])).toBe('a troca segue presa');
    soltarAImagem();

    expect(await troca).toBe('a troca terminou');
  });

  // A rede é vigiada desde antes da troca, e a espera pelo load não muda isso. Cada página pede
  // duas vezes a outro domínio: no começo do documento, antes de o idioma mudar, e no fim da
  // leitura do HTML, entre o idioma novo e o load, que é o trecho que a espera cobre. Os quatro
  // pedidos são acusados.
  test('acusa os pedidos a outro domínio que a página do outro idioma faz antes do load', async ({
    page,
    context,
    guarda,
  }) => {
    const site = enderecoDe('previa');
    const rede = await vigiarRede(context, site);
    await page.addInitScript((doSite) => {
      // O WebKit e o Firefox rodam o script também na página em branco do começo.
      if (location.origin !== doSite) return;
      const pedir = () => {
        // Uma imagem segura o load, e por isso a troca de página nunca cancela o pedido. Com um
        // fetch, o Firefox conta o cancelado como erro da página.
        new Image().src = `https://rastro.test/pixel?pagina=${location.pathname}&estado=${document.readyState}`;
      };
      pedir();
      document.addEventListener('DOMContentLoaded', pedir);
    }, site);
    await abrir(page, guarda, 'previa', '/pt/');

    await trocarDeIdioma(page);

    const pedidos = [
      'https://rastro.test/pixel?pagina=/pt/&estado=loading',
      'https://rastro.test/pixel?pagina=/pt/&estado=interactive',
      'https://rastro.test/pixel?pagina=/en/&estado=loading',
      'https://rastro.test/pixel?pagina=/en/&estado=interactive',
    ];
    await expect.poll(() => rede.bloqueadas).toEqual(pedidos);
    expect((await rastrosDe(page, rede.requisicoes)).foraDoSite).toEqual(pedidos);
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
