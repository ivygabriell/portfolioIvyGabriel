// As fontes do site (processo/telas/design-system.md, "Letras"): só as duas famílias e os
// pesos do catálogo, em woff2, cada família com a licença SIL Open Font License junto.
// Como os arquivos foram gerados (origem, commit do google/fonts e comandos) está no PR #133.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const PASTA = 'public/fontes';

// Fora desta condição, a raiz de quem navega sem JavaScript ficaria sempre com a letra do sistema.
it('a letra do sistema na raiz vale só com JavaScript, e até ela ser marcada como parada', () => {
  expect(readFileSync('src/estilos/fontes.css', 'utf8')).toMatch(
    /@media \(scripting: enabled\) \{\s*html:not\(\[data-parada\]\) body:has\(> \.raiz\) \{/,
  );
});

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

// Nenhuma verificação lê o que há dentro de uma fonte. O resumo prende cada arquivo ao que foi
// gerado e conferido na T09: trocar um deles pede refazer a conferência e mudar esta lista.
it.each([
  [
    'bricolage-grotesque/700.woff2',
    '328994d5bc1ed9faac9031bf3068e6eb1ccf85724808e783d5b112463ba0b7e2',
  ],
  [
    'bricolage-grotesque/800.woff2',
    '2508c87692ab34bbe21e458876657007916edebf0e699eee1495a9cacaa0f561',
  ],
  [
    'atkinson-hyperlegible-next/400.woff2',
    '276dde128452881903d25b8d97c8a51b4f3cba216f99cd1fb30d8c189422c140',
  ],
  [
    'atkinson-hyperlegible-next/700.woff2',
    'bd95e3029f0408f8c4e02c07ef1c46b5eb2bde5e7ed420e0ee146fdd82a966ae',
  ],
])('%s é o woff2 conferido', (arquivo, sha256) => {
  const conteudo = readFileSync(`${PASTA}/${arquivo}`);

  // A assinatura do formato: https://www.w3.org/TR/WOFF2/#woff20Header
  expect(conteudo.subarray(0, 4).toString('latin1')).toBe('wOF2');
  expect(createHash('sha256').update(conteudo).digest('hex')).toBe(sha256);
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

it('cada arquivo tem uma @font-face, com a família e o peso dele, que não segura o texto', () => {
  const css = readFileSync('src/estilos/fontes.css', 'utf8');
  const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map(([, face = '']) => ({
    familia: /font-family: '([^']+)'/.exec(face)?.[1],
    endereco: /url\('([^']+)'\) format\('woff2'\)/.exec(face)?.[1],
    peso: /font-weight: (\d+)/.exec(face)?.[1],
    troca: /font-display: (\w+)/.exec(face)?.[1],
  }));

  expect(faces).toEqual(
    [
      ['Bricolage Grotesque', 'bricolage-grotesque', '700'],
      ['Bricolage Grotesque', 'bricolage-grotesque', '800'],
      ['Atkinson Hyperlegible Next', 'atkinson-hyperlegible-next', '400'],
      ['Atkinson Hyperlegible Next', 'atkinson-hyperlegible-next', '700'],
    ].map(([familia, pasta, peso]) => ({
      familia,
      endereco: `/fontes/${pasta}/${peso}.woff2`,
      peso,
      troca: 'swap',
    })),
  );
});
