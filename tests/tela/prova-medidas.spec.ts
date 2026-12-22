// Só na branch de prova (PR #133): mede como o Firefox rola a página e as listas quando um
// elemento recebe o foco. Não entra na branch do PR. As medidas saem no log (console.log).
import type { Page } from '@playwright/test';
import { enderecoDe } from '../apoio/servidores-da-tela';
import { expect, test } from '../apoio/tela';

const site = () => enderecoDe('previa');
const QUEM = 'a, button, input, select, textarea, summary, [tabindex]';
const FOCAVEIS = `main :is(${QUEM}), footer :is(${QUEM})`;

async function abrir(pagina: Page, largura: number, altura: number, letra: string): Promise<void> {
  await pagina.setViewportSize({ width: largura, height: altura });
  await pagina.goto(`${site()}/pt/`);
  await expect(pagina.locator('nav[data-estado="fechado"]')).toHaveCount(1);
  await pagina.evaluate((tamanho) => {
    document.documentElement.style.fontSize = tamanho;
    document.documentElement.style.scrollBehavior = 'auto';
  }, letra);
  await expect.poll(() => pagina.evaluate(() => document.fonts.status)).toBe('loaded');
}

test('M1: de baixo para cima, com a letra em 200%, quem fica sob o cabeçalho', async ({ page }) => {
  for (const largura of [360, 768, 320]) {
    await abrir(page, largura, 568, '32px');
    const linhas = await page.evaluate((seletor) => {
      const cabecalho = document.querySelector('header')?.getBoundingClientRect().height ?? 0;
      const visiveis = [...document.querySelectorAll<HTMLElement>(seletor)].filter(
        (e) => e.getClientRects().length > 0,
      );
      const saida = [`cabeçalho ${cabecalho}, ${visiveis.length} elementos`];
      for (const e of visiveis.reverse()) {
        const antes = e.getBoundingClientRect();
        const rolagem = window.scrollY;
        e.focus();
        const depois = e.getBoundingClientRect();
        const sob = depois.top < cabecalho + 6;
        saida.push(
          `${sob ? 'SOB' : 'ok '} <${e.tagName.toLowerCase()}${e.tabIndex < 0 ? ' tabindex=-1' : ''}> "${(e.textContent ?? '').slice(0, 18)}" altura ${antes.height.toFixed(1)} | antes ${antes.top.toFixed(1)} | depois ${depois.top.toFixed(1)} | rolou ${(window.scrollY - rolagem).toFixed(1)}`,
        );
      }
      return saida;
    }, FOCAVEIS);
    console.log(`M1 largura ${largura}\n  ${linhas.join('\n  ')}`);
  }
});

// Um link de teste, com a altura pedida, posto a T px do alto da tela antes de receber o foco.
test('M2: a fronteira entre rolar e não rolar, por altura do elemento', async ({ page }) => {
  for (const letra of ['16px', '32px']) {
    await abrir(page, 360, 568, letra);
    const linhas = await page.evaluate(() => {
      const saida: string[] = [];
      const depoisDe = document.querySelector('#habilidades') as HTMLElement;
      for (const altura of [24, 48, 84, 168]) {
        const alvo = document.createElement('a');
        alvo.href = '#prova';
        alvo.textContent = 'prova';
        alvo.style.display = 'block';
        alvo.style.height = `${altura}px`;
        depoisDe.after(alvo);
        const semRolar: number[] = [];
        const rolou: string[] = [];
        for (let t = -altura - 8; t <= 140; t += 4) {
          (document.activeElement as HTMLElement | null)?.blur();
          window.scrollTo(0, window.scrollY + alvo.getBoundingClientRect().top - t);
          const antes = alvo.getBoundingClientRect().top;
          alvo.focus();
          const depois = alvo.getBoundingClientRect().top;
          if (Math.abs(depois - antes) < 0.5) semRolar.push(Math.round(antes));
          else rolou.push(`${Math.round(antes)}→${Math.round(depois)}`);
        }
        saida.push(
          `altura ${altura}: sem rolar com o alto em [${semRolar.join(', ')}]; rolou: ${rolou.join(' ')}`,
        );
        // O mesmo elemento, pela âncora e pelo scrollIntoView mais próximo.
        (document.activeElement as HTMLElement | null)?.blur();
        window.scrollTo(0, window.scrollY + alvo.getBoundingClientRect().top - 20);
        alvo.scrollIntoView({ block: 'nearest' });
        saida.push(
          `altura ${altura}: scrollIntoView nearest, do alto em 20 → ${alvo.getBoundingClientRect().top.toFixed(1)}`,
        );
        alvo.remove();
      }
      return saida;
    });
    console.log(`M2 letra ${letra}\n  ${linhas.join('\n  ')}`);
  }
});

test('M3: o mesmo com a tecla Tab de verdade', async ({ page }) => {
  await abrir(page, 360, 568, '16px');
  await page.evaluate(() => {
    const depoisDe = document.querySelector('#habilidades') as HTMLElement;
    for (const nome of ['prova-b', 'prova-a']) {
      const alvo = document.createElement('a');
      alvo.id = nome;
      alvo.href = '#prova';
      alvo.textContent = nome;
      alvo.style.display = 'block';
      alvo.style.height = nome === 'prova-a' ? '24px' : '168px';
      depoisDe.after(alvo);
    }
  });
  const linhas: string[] = [];
  for (const t of [-120, -60, 0, 40, 80]) {
    await page.locator('#prova-a').focus();
    await page.evaluate((alto) => {
      const alvo = document.querySelector('#prova-b') as HTMLElement;
      window.scrollTo(0, window.scrollY + alvo.getBoundingClientRect().top - alto);
    }, t);
    const antes = (await page.locator('#prova-b').boundingBox())?.y;
    await page.keyboard.press('Tab');
    await expect(page.locator('#prova-b')).toBeFocused();
    await page.waitForTimeout(300);
    const depois = (await page.locator('#prova-b').boundingBox())?.y;
    linhas.push(`Tab para o link de 168 px: alto ${antes} → ${depois}`);
  }
  console.log(`M3\n  ${linhas.join('\n  ')}`);
});

test('M4: pela âncora, o título para sempre no mesmo lugar', async ({ page }) => {
  for (const letra of ['16px', '32px']) {
    await abrir(page, 360, 568, letra);
    const linhas: string[] = [];
    for (const t of [-40, 20, 60, 200]) {
      await page.evaluate((alto) => {
        const alvo = document.querySelector('#experiencia') as HTMLElement;
        window.scrollTo(0, window.scrollY + alvo.getBoundingClientRect().top - alto);
        location.hash = '';
        location.hash = '#experiencia';
      }, t);
      await page.waitForTimeout(300);
      const caixa = await page.locator('#experiencia').boundingBox();
      const focado = await page.evaluate(() => document.activeElement?.id);
      linhas.push(`do alto em ${t} → ${caixa?.y} (altura ${caixa?.height}, foco em "${focado}")`);
    }
    console.log(`M4 letra ${letra}\n  ${linhas.join('\n  ')}`);
  }
});

test('M5: o menu aberto numa tela baixa, link a link', async ({ page }) => {
  for (const [largura, letra] of [
    [360, '16px'],
    [360, '20px'],
    [360, '32px'],
    [768, '16px'],
  ] as const) {
    await abrir(page, largura, 300, letra);
    await page.getByRole('navigation', { name: 'Seções' }).getByRole('button').click();
    const linhas = await page.evaluate(() => {
      const lista = document.querySelector('.menu-lista') as HTMLElement;
      const links = [...lista.querySelectorAll('a')];
      const saida: string[] = [];
      for (const link of [...links, ...[...links].reverse()]) {
        link.focus();
        const caixa = lista.getBoundingClientRect();
        const dele = link.getBoundingClientRect();
        const inteiro = dele.top >= caixa.top + 5.5 && dele.bottom <= caixa.bottom - 5.5;
        saida.push(
          `${inteiro ? 'ok ' : 'CORTADO'} "${link.textContent}" de ${dele.top.toFixed(1)} a ${dele.bottom.toFixed(1)}, lista de ${caixa.top.toFixed(1)} a ${caixa.bottom.toFixed(1)}, rolada ${lista.scrollTop}`,
        );
      }
      return saida;
    });
    console.log(`M5 largura ${largura}, letra ${letra}\n  ${linhas.join('\n  ')}`);
  }
});

// O "nunca gruda" da saída (b): com a letra maior que 16 px, o top fica muito negativo.
test('M6: o cabeçalho que só é fixo com a letra normal', async ({ page }) => {
  const linhas: string[] = [];
  for (const letra of ['16px', '20px', '32px']) {
    await abrir(page, 360, 568, letra);
    await page.evaluate(() => {
      (document.querySelector('header') as HTMLElement).style.top = 'min(0px, (16px - 1rem) * 999)';
      window.scrollTo(0, 300);
    });
    const caixa = await page.getByRole('banner').boundingBox();
    const top = await page.getByRole('banner').evaluate((e) => getComputedStyle(e).top);
    linhas.push(`letra ${letra}: top calculado ${top}, cabeçalho em ${caixa?.y} com a página em 300`);
  }
  console.log(`M6\n  ${linhas.join('\n  ')}`);
});

// A proposta para o teste: quem se alcança com Tab recebe o foco por focus(); o título
// (tabindex=-1), pela âncora, que é como o site o foca. Mede todos, de baixo para cima.
for (const comJavaScript of [true, false])
  for (const [largura, altura, letra] of [
    [360, 568, '32px'],
    [768, 568, '32px'],
    [320, 568, '32px'],
    [360, 300, '16px'],
    [768, 300, '16px'],
    [1280, 300, '16px'],
  ] as const)
    test(`M7: ${comJavaScript ? 'com' : 'sem'} JavaScript, ${largura}x${altura}, letra ${letra}`, async ({
      page,
    }) => {
      if (!comJavaScript)
        await page.route(`${site()}/**`, (rota) =>
          rota.request().resourceType() === 'script'
            ? rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' })
            : rota.fallback(),
        );
      await page.setViewportSize({ width: largura, height: altura });
      await page.goto(`${site()}/pt/`);
      if (comJavaScript) await expect(page.locator('nav[data-estado="fechado"]')).toHaveCount(1);
      await page.evaluate((tamanho) => {
        document.documentElement.style.fontSize = tamanho;
      }, letra);
      await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
      const focaveis = await page.locator(FOCAVEIS).filter({ visible: true }).all();
      const linhas: string[] = [];
      let sob = 0;
      for (const elemento of focaveis.reverse()) {
        const ancora = await elemento.evaluate((e) =>
          (e as HTMLElement).tabIndex < 0 && e.id ? e.id : null,
        );
        const antes = (await elemento.boundingBox())?.y;
        if (ancora) {
          await page.evaluate((id) => {
            location.hash = `#${id}`;
          }, ancora);
          await expect(elemento).toBeFocused();
        } else await elemento.focus();
        await page.waitForTimeout(150);
        const cabecalho = await page.getByRole('banner').boundingBox();
        const pe = Math.max(0, (cabecalho?.y ?? 0) + (cabecalho?.height ?? 0));
        const caixa = await elemento.boundingBox();
        const ruim = (caixa?.y ?? 0) < pe + 6;
        if (ruim) sob += 1;
        linhas.push(
          `${ruim ? 'SOB' : 'ok '} ${ancora ? `âncora #${ancora}` : `focus() "${((await elemento.textContent()) ?? '').slice(0, 16)}"`} altura ${caixa?.height.toFixed(1)} | antes ${antes?.toFixed(1)} | depois ${caixa?.y.toFixed(1)} | pé do cabeçalho ${pe.toFixed(1)}`,
        );
      }
      console.log(
        `M7 ${comJavaScript ? 'com' : 'sem'} JS ${largura}x${altura} ${letra}: ${sob} sob o cabeçalho, de ${focaveis.length}\n  ${linhas.join('\n  ')}`,
      );
    });
