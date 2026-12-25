// A letra do site (processo/telas/design-system.md, "Letra"): a Figtree variável, em woff2, com a
// licença SIL Open Font License junto. É o arquivo latino do pacote @fontsource-variable/figtree
// 5.3.1, sem mudança nenhuma.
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

it('tem só a Figtree, num arquivo com os pesos de 300 a 900, e a licença', () => {
  expect(readdirSync(PASTA)).toEqual(['figtree']);
  expect(readdirSync(`${PASTA}/figtree`).sort()).toEqual(['300-900.woff2', 'OFL.txt']);
});

// Nenhuma verificação lê o que há dentro de uma fonte. O resumo prende o arquivo ao que foi
// conferido na T24: trocá-lo pede refazer a conferência e mudar esta linha.
it('a Figtree é o woff2 conferido', () => {
  const conteudo = readFileSync(`${PASTA}/figtree/300-900.woff2`);

  // A assinatura do formato: https://www.w3.org/TR/WOFF2/#woff20Header
  expect(conteudo.subarray(0, 4).toString('latin1')).toBe('wOF2');
  expect(createHash('sha256').update(conteudo).digest('hex')).toBe(
    '4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd',
  );
});

it('a licença da Figtree é a SIL Open Font License 1.1, sem nome reservado', () => {
  const licenca = readFileSync(`${PASTA}/figtree/OFL.txt`, 'utf8');

  expect(licenca).toContain('SIL Open Font License, Version 1.1');
  // Com um nome reservado, a cópia recortada não poderia usar o nome da fonte (cláusula 3).
  expect(licenca.split('\n')[0]).not.toMatch(/Reserved Font Name/i);
});

it('a @font-face aponta para o arquivo, diz os pesos dele e não segura o texto', () => {
  const css = readFileSync('src/estilos/fontes.css', 'utf8');
  const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map(([, face = '']) => ({
    familia: /font-family: '([^']+)'/.exec(face)?.[1],
    endereco: /url\('([^']+)'\) format\('woff2'\)/.exec(face)?.[1],
    pesos: /font-weight: ([\d ]+)/.exec(face)?.[1],
    troca: /font-display: (\w+)/.exec(face)?.[1],
  }));

  expect(faces).toEqual([
    {
      familia: 'Figtree',
      endereco: '/fontes/figtree/300-900.woff2',
      pesos: '300 900',
      troca: 'swap',
    },
  ]);
});

// A letra do sistema precisa chegar a todo token de letra que o site usa: com um nome antigo, a
// raiz pediria a Figtree e o salto a cancelaria (#153).
it('a raiz que salta troca todos os tokens de letra pela do sistema', () => {
  const daRaiz = /@media \(scripting: enabled\) \{[^}]*\}/.exec(
    readFileSync('src/estilos/fontes.css', 'utf8'),
  )?.[0];
  const trocados = [...(daRaiz ?? '').matchAll(/(--fonte-[\w-]+): system-ui, sans-serif;/g)];
  const tokens = [...readFileSync('src/estilos/tokens.css', 'utf8').matchAll(/(--fonte-[\w-]+):/g)];

  expect(tokens.length).toBeGreaterThan(0);
  expect(trocados.map(([, nome]) => nome)).toEqual(tokens.map(([, nome]) => nome));
});
