// O topo do início no navegador (R-01 e R-12), nos nove projetos: cada projeto confere o próprio
// tamanho. O HTML (o nome inteiro, a frase com o foco, os atalhos que somem) está em
// src/secoes/topo/Topo.test.tsx.
// - A dobra: tudo do topo à vista sem rolar, nos dois idiomas, com o botão do currículo.
// - O topo inteiro também sem JavaScript.
// - O axe no estado com o PDF, um caso por projeto.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { TAGS_DO_AXE as TAGS } from '../apoio/axe';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');

type Idioma = 'pt' | 'en';
type Tamanho = 'celular' | 'tablet' | 'desktop';

function doProjeto<T>(casos: Record<Tamanho, T>): T {
  const tamanho = test.info().project.name.split('-')[1];
  if (tamanho !== 'celular' && tamanho !== 'tablet' && tamanho !== 'desktop')
    throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return casos[tamanho];
}

const topoDe = (pagina: Page) => pagina.locator('main div:has(> h1)');

const CURRICULO = { pt: 'Currículo (PDF)', en: 'Résumé (PDF)' };
const CONTATO = { pt: 'Contato', en: 'Contact' };

// O botão do currículo. Nas fixtures, só o português tem o PDF: em /pt/, ele é o do build. Em /en/,
// entra como o Topo.tsx o põe: o principal, antes do Contato, que passa a secundário.
async function porOCurriculo(pagina: Page, idioma: Idioma): Promise<void> {
  if (idioma === 'pt') {
    await expect(topoDe(pagina).getByRole('link', { name: CURRICULO.pt })).toBeVisible();
    return;
  }
  const contato = topoDe(pagina).getByRole('link', { name: CONTATO[idioma], exact: true });
  await contato.evaluate(
    (elemento, { texto, pdf }) => {
      const curriculo = document.createElement('a');
      curriculo.className = 'botao botao-principal topo-curriculo';
      curriculo.href = pdf;
      curriculo.textContent = texto;
      elemento.before(curriculo);
      elemento.setAttribute('class', 'botao topo-contato');
    },
    { texto: CURRICULO[idioma], pdf: `/curriculo/${idioma}.pdf` },
  );
  await expect(topoDe(pagina).getByRole('link', { name: CURRICULO[idioma] })).toBeVisible();
}

// Um nome e uma frase do tamanho dos reais, com o foco dentro da frase, como o Topo.tsx os escreve.
const FRASE_DO_DESENHO = {
  pt: ['Foco em ', 'sistemas financeiros', ': pagamentos, análise de risco e banco.'],
  en: ['Focused on ', 'financial systems', ': payments, risk analysis and banking.'],
} as const;

const PROMPT = { pt: 'construo com Spring e React', en: 'I build with Spring and React' } as const;

async function comoONomeReal(pagina: Page, idioma: Idioma): Promise<void> {
  await topoDe(pagina).evaluate(
    (topo, [antes = '', foco = '', depois = '']) => {
      topo.querySelector('h1')?.replaceChildren('Ivo Gabriel');
      const destaque = document.createElement('strong');
      destaque.textContent = foco;
      topo.querySelector('.topo-frase')?.replaceChildren(antes, destaque, depois);
      topo.querySelector('.topo-foco-em')?.remove();
    },
    [...FRASE_DO_DESENHO[idioma]],
  );
  await expect(topoDe(pagina).getByRole('heading', { level: 1 })).toHaveText('Ivo Gabriel');
}

// O nome, os parágrafos e os atalhos do topo, e os que não aparecem inteiros entre o cabeçalho
// fixo e o pé da tela.
async function dobra(pagina: Page): Promise<{ nomes: string[]; fora: string[] }> {
  return topoDe(pagina).evaluate((topo) => {
    const pe = document.querySelector('header')?.getBoundingClientRect().bottom ?? NaN;
    const itens = [...topo.querySelectorAll('h1, p, a')].map((item) => {
      const { top, bottom } = item.getBoundingClientRect();
      return { nome: item.textContent ?? '', dentro: top >= pe && bottom <= window.innerHeight };
    });
    return {
      nomes: itens.map(({ nome }) => nome),
      fora: itens.filter(({ dentro }) => !dentro).map(({ nome }) => nome),
    };
  });
}

test.describe('dobra (R-01)', () => {
  // A dobra de cada projeto: 360 × 640 e 1280 × 720 são as do aceite; o tablet confere a dele.
  // Cada idioma com o conteúdo das fixtures e com um nome e uma frase do tamanho dos reais.
  for (const idioma of ['pt', 'en'] as const)
    for (const comoReal of [false, true])
      test(`em /${idioma}/, ${comoReal ? 'com o nome e a frase do tamanho dos reais' : 'com o conteúdo das fixtures'}, o topo inteiro aparece sem rolar`, async ({
        page,
      }) => {
        await page.goto(`${site()}/${idioma}/`);
        await page.evaluate(() => document.fonts.ready);
        await porOCurriculo(page, idioma);
        if (comoReal) await comoONomeReal(page, idioma);
        const { nomes, fora } = await dobra(page);

        // O nome, o título, o nível, o prompt, a frase (e o foco), os dois botões e os dois links.
        expect(nomes).toHaveLength(comoReal ? 9 : 10);
        expect(nomes).toContain(PROMPT[idioma]);
        expect(nomes.slice(-4)).toEqual([CURRICULO[idioma], CONTATO[idioma], 'GitHub', 'LinkedIn']);
        expect(fora).toEqual([]);
      });

  test('controle: acusa o que passa da dobra', async ({ page }) => {
    await page.goto(`${site()}/pt/`);
    await topoDe(page).evaluate((topo) => {
      const nome = topo.querySelector('h1');
      if (nome) nome.style.marginTop = '100vh';
    });

    expect((await dobra(page)).fora).toContain('Pessoa Fictícia');
  });
});

test('sem JavaScript, o topo aparece inteiro', async ({ page }) => {
  await page.route(`${site()}/**`, (rota) =>
    rota.request().resourceType() === 'script'
      ? rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
      : rota.fallback(),
  );
  await page.goto(`${site()}/en/`);
  const topo = topoDe(page);

  await expect(topo.getByRole('heading', { level: 1, name: 'Pessoa Fictícia' })).toBeVisible();
  await expect(topo.getByText('Full Stack Developer')).toBeVisible();
  await expect(topo.getByRole('link', { name: 'Contact', exact: true })).toBeVisible();
  await expect(topo.getByRole('link', { name: 'GitHub' })).toBeVisible();
});

test.describe('axe no topo com o PDF', () => {
  // Um caso por projeto, com os idiomas alternados, nas tags do acessibilidade.spec.ts e sem
  // nenhuma regra desligada.
  const idioma = (): Idioma => doProjeto<Idioma>({ celular: 'pt', tablet: 'en', desktop: 'pt' });

  async function analisar(pagina: Page) {
    return new AxeBuilder({ page: pagina }).withTags(TAGS).analyze();
  }

  test('o topo com o botão do currículo não tem violação do axe', async ({ page }) => {
    await page.goto(`${site()}/${idioma()}/`);
    await porOCurriculo(page, idioma());

    expect((await analisar(page)).violations).toEqual([]);
  });

  test('controle: acusa um link sem nome dentro do topo', async ({ page }) => {
    await page.goto(`${site()}/${idioma()}/`);
    await porOCurriculo(page, idioma());
    await topoDe(page)
      .getByRole('link', { name: CURRICULO[idioma()] })
      .evaluate((link) => link.replaceChildren());

    const regras = (await analisar(page)).violations.map(({ id }) => id);
    expect(regras).toContain('link-name');
  });
});
