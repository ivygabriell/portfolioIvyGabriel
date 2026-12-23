// A abertura de uma seção no celular (Inicio.css): a peça sozinha fica ao lado do título, no alto
// dele, como nas telas de 360, e vai para a linha de cima quando não cabe. Com duas peças, elas
// ficam sempre em cima (tests/tela/habilidades.spec.ts). O caso é montado com a abertura de
// habilidades, com uma peça a menos e o título de cada teste: vale para a seção que vier.
import type { Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

// Cada projeto roda um caso diferente, como em tests/tela/estrutura.spec.ts.
type Tamanho = 'celular' | 'tablet' | 'desktop';
function doProjeto<T>(casos: Record<Tamanho, T>): T {
  const tamanho = test.info().project.name.split('-')[1];
  if (tamanho !== 'celular' && tamanho !== 'tablet' && tamanho !== 'desktop')
    throw new Error(`projeto sem caso: ${test.info().project.name}`);
  return casos[tamanho];
}

interface Caso {
  largura: number;
  raiz: string;
  titulo: string;
  pecas?: 1 | 2;
}

async function abrir(pagina: Page, { largura, raiz, titulo, pecas = 1 }: Caso): Promise<void> {
  await pagina.setViewportSize({ width: largura, height: 720 });
  await pagina.goto(`${enderecoDe('previa')}/pt/`);
  await pagina.evaluate(
    async ([tamanho, texto, quantas]) => {
      document.documentElement.style.fontSize = tamanho;
      const h2 = document.querySelector('#habilidades');
      if (!h2) throw new Error('a página não tem a seção de habilidades');
      h2.textContent = texto;
      const svgs = [...(h2.closest('.inicio-abertura')?.querySelectorAll('svg[role="img"]') ?? [])];
      if (svgs.length !== 2) throw new Error(`a abertura tem ${svgs.length} peças, e não duas`);
      if (quantas === 1) svgs[0]?.remove();
      await document.fonts.ready;
    },
    [raiz, titulo, pecas] as const,
  );
}

// Onde a peça está em relação às letras do título e da frase, e se encosta nelas ou no anel do
// foco (3 px de traço, afastado 3 px).
async function lugarDaPeca(pagina: Page) {
  return pagina.locator('.inicio-abertura:has(#habilidades)').evaluate((abertura) => {
    const peca = abertura.querySelector('svg[role="img"]')?.getBoundingClientRect();
    const h2 = abertura.querySelector('h2');
    const frase = abertura.querySelector('.inicio-frase');
    if (!peca || !h2 || !frase) throw new Error('a abertura está sem a peça, o h2 ou a frase');
    const caixas = [h2, frase].map((elemento) => {
      const trecho = document.createRange();
      trecho.selectNodeContents(elemento);
      return trecho.getBoundingClientRect();
    });
    const titulo = h2.getBoundingClientRect();
    const cobre = [...caixas, titulo].some(
      (caixa) =>
        peca.left < caixa.right + 6 &&
        caixa.left - 6 < peca.right &&
        peca.top < caixa.bottom + 6 &&
        caixa.top - 6 < peca.bottom,
    );
    if (cobre) return 'encosta no texto';
    if (peca.bottom <= titulo.top) return 'acima';
    return Math.abs(peca.top - titulo.top) < 1 ? 'ao lado, no alto' : 'ao lado, mais baixa';
  });
}

test('a peça sozinha fica ao lado do título, no alto dele', async ({ page }) => {
  const caso = doProjeto<Caso>({
    celular: { largura: 360, raiz: '16px', titulo: 'Contato' },
    tablet: { largura: 767, raiz: '16px', titulo: 'Experiência' },
    desktop: { largura: 390, raiz: '20px', titulo: 'Contato' },
  });
  await abrir(page, caso);

  expect(await lugarDaPeca(page)).toBe('ao lado, no alto');
});

test('quando não cabe ao lado do título, a peça vai para a linha de cima, sem o cobrir', async ({
  page,
}) => {
  const caso = doProjeto<Caso>({
    celular: { largura: 360, raiz: '32px', titulo: 'Contato' },
    tablet: { largura: 320, raiz: '20px', titulo: 'Experiência' },
    desktop: { largura: 360, raiz: '16px', titulo: 'Responsabilidades' },
  });
  await abrir(page, caso);

  expect(await lugarDaPeca(page)).toBe('acima');
});

test('com duas peças, elas continuam em cima do título', async ({ page }) => {
  const largura = doProjeto({ celular: 360, tablet: 767, desktop: 600 });
  await abrir(page, { largura, raiz: '16px', titulo: 'Contato', pecas: 2 });

  expect(await lugarDaPeca(page)).toBe('acima');
});

test('controle: acusa a peça em cima do texto', async ({ page }) => {
  const largura = doProjeto({ celular: 360, tablet: 767, desktop: 390 });
  await abrir(page, { largura, raiz: '16px', titulo: 'Contato' });
  await page.locator('.inicio-abertura:has(#habilidades) svg').evaluate((peca) => {
    peca.style.marginLeft = '-200%';
    peca.style.transform = `translateX(-${window.innerWidth / 2}px)`;
  });

  expect(await lugarDaPeca(page)).toBe('encosta no texto');
});
