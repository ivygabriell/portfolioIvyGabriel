// As fontes do site (processo/telas/design-system.md, "Letras"): só as duas famílias e os
// pesos do catálogo, em woff2, cada família com a licença SIL Open Font License junto.
// Como os arquivos foram gerados está no PR da T09 (#60).
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const PASTA = 'public/fontes';

it('tem só as duas famílias do catálogo', () => {
  expect(readdirSync(PASTA).sort()).toEqual(['atkinson-hyperlegible-next', 'bricolage-grotesque']);
});

it('Bricolage Grotesque tem só os pesos 700 e 800, com a licença', () => {
  expect(readdirSync(`${PASTA}/bricolage-grotesque`).sort()).toEqual([
    '700.woff2',
    '800.woff2',
    'OFL.txt',
  ]);
});

it('Atkinson Hyperlegible Next tem só os pesos 400 e 700, com a licença', () => {
  expect(readdirSync(`${PASTA}/atkinson-hyperlegible-next`).sort()).toEqual([
    '400.woff2',
    '700.woff2',
    'OFL.txt',
  ]);
});

it.each([
  'bricolage-grotesque/700.woff2',
  'bricolage-grotesque/800.woff2',
  'atkinson-hyperlegible-next/400.woff2',
  'atkinson-hyperlegible-next/700.woff2',
])('%s é um woff2', (arquivo) => {
  // A assinatura do formato: https://www.w3.org/TR/WOFF2/#woff20Header
  expect(readFileSync(`${PASTA}/${arquivo}`).subarray(0, 4).toString('latin1')).toBe('wOF2');
});

it.each(['bricolage-grotesque', 'atkinson-hyperlegible-next'])(
  'a licença de %s é a SIL Open Font License 1.1, sem nome reservado',
  (familia) => {
    const licenca = readFileSync(`${PASTA}/${familia}/OFL.txt`, 'utf8');

    expect(licenca).toContain('SIL Open Font License, Version 1.1');
    // Com um nome reservado, a cópia recortada não poderia usar o nome da fonte (cláusula 3).
    expect(licenca.split('\n')[0]).not.toMatch(/Reserved Font Name/i);
  },
);

it('cada arquivo de fonte tem uma @font-face, com o peso do nome, que não segura o texto', () => {
  const css = readFileSync('src/estilos/fontes.css', 'utf8');
  const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map(([, face = '']) => ({
    endereco: /url\('([^']+)'\) format\('woff2'\)/.exec(face)?.[1],
    peso: /font-weight: (\d+)/.exec(face)?.[1],
    troca: /font-display: (\w+)/.exec(face)?.[1],
  }));

  expect(faces).toEqual(
    [
      ['/fontes/bricolage-grotesque/700.woff2', '700'],
      ['/fontes/bricolage-grotesque/800.woff2', '800'],
      ['/fontes/atkinson-hyperlegible-next/400.woff2', '400'],
      ['/fontes/atkinson-hyperlegible-next/700.woff2', '700'],
    ].map(([endereco, peso]) => ({ endereco, peso, troca: 'swap' })),
  );
});
