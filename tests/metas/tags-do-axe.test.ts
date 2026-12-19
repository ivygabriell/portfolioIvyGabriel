// Prova de que o axe dos testes de tela usa exatamente as tags da linha "Acessibilidade"
// do CONSTRAINTS.md: com menos tags, os testes passariam medindo menos.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { TAGS_DO_AXE } from '../apoio/axe';

function tagsDoConstraints(texto: string): string[] {
  const linha = texto.split('\n').find((l) => l.startsWith('| Acessibilidade |')) ?? '';
  const numero = linha.split('|')[2] ?? '';
  return [...numero.matchAll(/`(wcag[\w]+)`/g)].map((m) => m[1] ?? '');
}

it('o axe usa as tags da linha "Acessibilidade" do CONSTRAINTS.md', () => {
  const tags = tagsDoConstraints(readFileSync('CONSTRAINTS.md', 'utf8'));

  expect(tags).toEqual(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
  expect(TAGS_DO_AXE).toEqual(tags);
});

it('controle: a leitura acusa uma tag a menos na linha', () => {
  const texto = readFileSync('CONSTRAINTS.md', 'utf8').replace(', `wcag21a`,', ',');

  expect(tagsDoConstraints(texto)).not.toContain('wcag21a');
  expect(tagsDoConstraints(texto)).toHaveLength(4);
});
