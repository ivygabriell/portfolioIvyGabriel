// Testes da política de integração para a stack do site (T00, issue #19).
// Rode com: node --test processo/scripts/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'politica-de-integracao.mjs');

function avaliar(arquivos, trilha, extra = []) {
  const r = spawnSync(process.execPath, [SCRIPT, '--arquivos', arquivos.join(','), '--trilha', trilha, ...extra], { encoding: 'utf8' });
  assert.ok(r.status === 0 || r.status === 1, `saída inesperada ${r.status}: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

const SUSTENTAM_AS_METAS = [
  'public/_headers',
  'public/_redirects',
  'wrangler.jsonc',
  'package.json',
  '.github/workflows/ci.yml',
  'eslint.config.js',
  '.prettierignore',
  'tsconfig.json',
  'vitest.config.ts',
  'playwright.config.ts',
  'lighthouserc.json',
  'astro.config.mjs',
  '.gitleaks.toml',
  '.gitleaksignore',
  'osv-scanner.toml',
  'scripts/cobertura-do-diff.mjs',
  'tests/seguranca/cabecalhos.test.ts',
  '.claude/agents/qualquer.md',
  '.mcp.json',
];

for (const arquivo of SUSTENTAM_AS_METAS) {
  test(`${arquivo} pede a aprovação da pessoa (área regras)`, () => {
    const r = avaliar([arquivo], 'Profundo');
    assert.equal(r.requer_aprovacao, true);
    assert.ok(r.areas.some((a) => a.area === 'regras'), JSON.stringify(r.areas));
  });
}

test('código do site, com base main, não pede a pessoa', () => {
  const r = avaliar(['src/components/topo/Topo.astro'], 'Padrão', ['--base', 'main']);
  assert.equal(r.requer_aprovacao, false);
  assert.deepEqual(r.erros, []);
});

test('controle: um teste comum fora de tests/seguranca não pede a pessoa', () => {
  const r = avaliar(['tests/unit/montar-envio.test.ts'], 'Padrão');
  assert.equal(r.requer_aprovacao, false);
});

test('PR com base producao publica e pede a pessoa, mesmo só com código do site', () => {
  const r = avaliar(['src/components/topo/Topo.astro'], 'Padrão', ['--base', 'producao']);
  assert.equal(r.requer_aprovacao, true);
  assert.ok(r.motivos.some((m) => m.includes('publica')), JSON.stringify(r.motivos));
});

test('PR com base producao que declara "não precisa" é recusado', () => {
  const r = avaliar(['src/index.ts'], 'Padrão', ['--base', 'producao', '--aprovacao', 'nao']);
  assert.ok(r.erros.some((e) => e.includes('Corrija para "precisa"')), JSON.stringify(r.erros));
});
