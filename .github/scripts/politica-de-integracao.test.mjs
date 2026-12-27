// Testes da política de integração para a stack do site (T00, issue #19).
// Rode com: node --test .github/scripts/politica-de-integracao.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'politica-de-integracao.mjs');

function rodar(args, env = {}) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
  assert.ok(r.status === 0 || r.status === 1, `saída inesperada ${r.status}: ${r.stderr}`);
  return { status: r.status, ...JSON.parse(r.stdout) };
}

const avaliar = (arquivos, trilha, extra = []) => rodar(['--arquivos', arquivos.join(','), '--trilha', trilha, ...extra]);

// Um gh falso que devolve um PR fixo: exercita o caminho --pr, que é o do CI e do guarda local.
function ghFalso(pr) {
  const pasta = mkdtempSync(join(tmpdir(), 'gh-falso-'));
  const dados = join(pasta, 'pr.json');
  writeFileSync(dados, JSON.stringify(pr));
  const gh = join(pasta, 'gh');
  // `gh pr view` devolve o PR; `gh api .../files` devolve um arquivo por linha, como o --jq do script.
  writeFileSync(gh, [
    '#!/usr/bin/env node',
    `const pr = JSON.parse(require('node:fs').readFileSync(${JSON.stringify(dados)}, 'utf8'));`,
    "if (process.argv[2] === 'api' && !(process.argv.includes('--paginate') && process.argv.some((a) => a.endsWith('/pulls/999/files')))) process.exit(9);",
    "if (process.argv[2] === 'api') process.stdout.write(pr.arquivos.map((a) => JSON.stringify(a)).join('\\n') + '\\n');",
    "else if (process.argv[2] === 'issue') process.stdout.write(JSON.stringify({ number: Number(process.argv[4]), state: 'OPEN', body: pr.issue || '' }));",
    'else process.stdout.write(JSON.stringify(pr));',
  ].join('\n'));
  chmodSync(gh, 0o755);
  return gh;
}

function prFalso({ base, aprovacao, etiqueta, head = 't99/exemplo', fork = false, arquivos = [{ f: 'src/x.ts' }], total = arquivos.length, fecha = null, issue = '' }) {
  return {
    number: 999, headRefOid: 'a'.repeat(40), headRefName: head, baseRefName: base, isCrossRepository: fork,
    body: `**Sua aprovação:** ${aprovacao}\n\nImpacto e motivo: Profundo. Exemplo.\n\nPapel: lead\n\nCenários: Documentação\n${fecha ? `\nCloses #${fecha}\n` : ''}`,
    issue,
    changedFiles: total, arquivos, additions: 10, deletions: 0, labels: [{ name: etiqueta }],
  };
}

const SUSTENTAM_AS_METAS = [
  // a própria política e as regras
  'processo/aprovacoes.json',
  '.github/scripts/politica-de-integracao.mjs',
  '.github/scripts/papeis.json',
  '.github/scripts/guardar-producao.mjs',
  '.claude/settings.json',
  'CLAUDE.md',
  'processo/memoria-do-projeto.md',
  'processo/scripts/conferir-tokens.mjs',
  '.github/workflows/politica.yml',
  '.github/workflows/ci.yml',
  '.github/actions/preparar/action.yml',
  'CONSTRAINTS.md',
  // publicação e cabeçalhos
  'public/_headers',
  'public/_redirects',
  'wrangler.json',
  'wrangler.jsonc',
  'wrangler.toml',
  'wrangler.yaml',
  // dependências
  'package.json',
  'package-lock.json',
  'apps/site/package.json',
  '.npmrc',
  // configuração das ferramentas
  'tsconfig.json',
  'tsconfig.app.json',
  'eslint.config.js',
  '.prettierrc.json',
  'prettier.config.js',
  '.prettierignore',
  '.gitignore',
  '.gitattributes',
  '.github/CODEOWNERS',
  '.github/dependabot.yml',
  'vitest.config.ts',
  'vitest.workspace.ts',
  'vite.config.ts',
  'playwright.config.ts',
  'lighthouserc.json',
  '.lighthouserc.json',
  '.gitleaks.toml',
  '.gitleaksignore',
  'osv-scanner.toml',
  // scripts e testes de segurança
  'scripts/cobertura-do-diff.mjs',
  'tests/seguranca/cabecalhos.test.ts',
  '.claude/agents/qualquer.md',
  '.mcp.json',
  // a versão do Node e as fixtures falsas, que sustentam a exceção do piso (issue #43)
  '.nvmrc',
  'tests/fixtures/contato.ts',
  'tests/fixtures/pdf/curriculo.pdf',
  // a guarda dos testes de tela, o relator e as provas das metas (T05, decisão da pessoa)
  'tests/apoio/tela.ts',
  'tests/apoio/relator-da-tela.ts',
  'tests/metas/piso.test.ts',
  'tests/tela/guarda.spec.ts',
  'tests/tela/acessibilidade.spec.ts',
];

for (const arquivo of SUSTENTAM_AS_METAS) {
  test(`${arquivo} pede a aprovação da pessoa (área regras)`, () => {
    const r = avaliar([arquivo], 'Profundo');
    assert.equal(r.requer_aprovacao, true);
    assert.ok(r.areas.some((a) => a.area === 'regras'), JSON.stringify(r.areas));
  });
}

// Controles: caminhos parecidos que NÃO sustentam as metas. Pegam um glob largo demais.
const FORA_DAS_REGRAS = [
  'src/components/topo/Topo.astro',
  'src/packages.json',
  'src/scripts/rolagem.ts',
  'apps/site/tsconfig.json',
  'docs/CONSTRAINTS.md',
  'tests/unit/montar-envio.test.ts',
  'tests/seguranca-extra/a.ts',
  'tests/e2e/conversa.spec.ts',
  'tests/fixtures-extra/a.ts',
  'src/fixtures/a.ts',
  '.nvmrc.bak',
  // os testes de tela de cada seção ficam com a Lead (decisão da pessoa)
  'tests/tela/topo.spec.ts',
  'tests/apoio-extra/a.ts',
  'tests/metas-antigas/a.ts',
  // o Astro saiu do projeto (issue #43, revisão do PR #76)
  'astro.config.mjs',
];

// Dados pessoais publicados: o currículo e as mídias da pessoa (T05, issue #56).
const DADOS_PESSOAIS = [
  'public/curriculo/cv-pt.pdf',
  'public/curriculo/en/cv.pdf',
  'public/midia/foto.webp',
  'public/midia/fotos/perfil.webp',
];

for (const arquivo of DADOS_PESSOAIS) {
  test(`${arquivo} pede a aprovação da pessoa (área dados)`, () => {
    const r = avaliar([arquivo], 'Profundo');
    assert.equal(r.requer_aprovacao, true);
    assert.ok(r.areas.some((a) => a.area === 'dados'), JSON.stringify(r.areas));
  });
}

// Controles da área dados: caminhos parecidos que não são o currículo nem as mídias.
const FORA_DOS_DADOS = [
  'public/favicon.svg',
  'public/curriculo-modelo.txt',
  'public/fontes/inter.woff2',
  'public/midia-antiga/x.webp',
  'src/midia/icone.ts',
  'src/curriculo/a.ts',
];

for (const arquivo of FORA_DOS_DADOS) {
  test(`controle: ${arquivo} não cai na área dados`, () => {
    const r = avaliar([arquivo], 'Padrão', ['--base', 'main']);
    assert.ok(!r.areas.some((a) => a.area === 'dados'), JSON.stringify(r.areas));
  });
}

for (const arquivo of FORA_DAS_REGRAS) {
  test(`controle: ${arquivo} não pede a pessoa`, () => {
    const r = avaliar([arquivo], 'Padrão', ['--base', 'main']);
    assert.equal(r.requer_aprovacao, false, JSON.stringify(r.areas));
    assert.deepEqual(r.erros, []);
  });
}

test('sem --base, código do site não pede a pessoa', () => {
  const r = avaliar(['src/index.ts'], 'Padrão');
  assert.equal(r.requer_aprovacao, false);
});

test('PR com base producao publica e pede a pessoa, mesmo só com código do site', () => {
  const r = avaliar(['src/components/topo/Topo.astro'], 'Profundo', ['--base', 'producao']);
  assert.equal(r.requer_aprovacao, true);
  assert.ok(r.motivos.some((m) => m.includes('publica')), JSON.stringify(r.motivos));
  assert.deepEqual(r.erros, []);
});

test('PR com base producao que declara Padrão é recusado: publicação pede Profundo', () => {
  const r = avaliar(['src/index.ts'], 'Padrão', ['--base', 'producao']);
  assert.equal(r.status, 1);
  assert.ok(r.erros.some((e) => e.includes('Publicação pede Profundo')), JSON.stringify(r.erros));
});

test('PR com base producao que declara "não precisa" é recusado', () => {
  const r = avaliar(['src/index.ts'], 'Profundo', ['--base', 'producao', '--aprovacao', 'nao']);
  assert.equal(r.status, 1);
  assert.ok(r.erros.some((e) => e.includes('Corrija para "precisa"')), JSON.stringify(r.erros));
});

test('caminho feliz: base producao, "precisa" e a etiqueta certa passam sem erro', () => {
  const r = avaliar(['src/index.ts'], 'Profundo', ['--base', 'producao', '--aprovacao', 'sim', '--etiquetas', 'precisa-da-sua-aprovacao']);
  assert.equal(r.status, 0, JSON.stringify(r.erros));
  assert.equal(r.requer_aprovacao, true);
});

test('o nome da base é comparado ao pé da letra (o GitHub devolve o nome exato)', () => {
  for (const base of ['Producao', 'produção', 'producao-teste']) {
    const r = avaliar(['src/index.ts'], 'Padrão', ['--base', base]);
    assert.equal(r.requer_aprovacao, false, base);
  }
});

test('--aprovacao com valor inválido sai com código 2', () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--arquivos', 'src/x.ts', '--trilha', 'Padrão', '--aprovacao', 'precisa'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
});

test('--pr: a base producao vem do gh pr view e reprova o "não precisa"', () => {
  const gh = ghFalso(prFalso({ base: 'producao', aprovacao: 'não precisa', etiqueta: 'lead-integra' }));
  const r = rodar(['--pr', '999'], { POLITICA_GH: gh });
  assert.equal(r.status, 1);
  assert.equal(r.base, 'producao');
  assert.equal(r.requer_aprovacao, true);
  assert.ok(r.erros.some((e) => e.includes('Corrija para "precisa"')), JSON.stringify(r.erros));
  assert.ok(r.erros.some((e) => e.includes('precisa-da-sua-aprovacao')), JSON.stringify(r.erros));
});

test('--pr: o mesmo PR com base main passa como "não precisa"', () => {
  const gh = ghFalso(prFalso({ base: 'main', aprovacao: 'não precisa', etiqueta: 'lead-integra' }));
  const r = rodar(['--pr', '999'], { POLITICA_GH: gh });
  assert.equal(r.status, 0, JSON.stringify(r.erros));
  assert.equal(r.requer_aprovacao, false);
});

test('--pr: base producao a partir de uma branch que não é a main é recusado', () => {
  const gh = ghFalso(prFalso({ base: 'producao', aprovacao: 'precisa', etiqueta: 'precisa-da-sua-aprovacao' }));
  const r = rodar(['--pr', '999'], { POLITICA_GH: gh });
  assert.equal(r.status, 1);
  assert.ok(r.erros.some((e) => e.includes('Só a main vai para a produção')), JSON.stringify(r.erros));
});

test('--pr: caminho feliz da publicação, da main para a producao', () => {
  const gh = ghFalso(prFalso({ base: 'producao', head: 'main', aprovacao: 'precisa', etiqueta: 'precisa-da-sua-aprovacao' }));
  const r = rodar(['--pr', '999'], { POLITICA_GH: gh });
  assert.equal(r.status, 0, JSON.stringify(r.erros));
  assert.equal(r.requer_aprovacao, true);
});

test('--pr: um arquivo das metas renomeado para fora da área continua pedindo a pessoa', () => {
  const arquivos = [{ f: 'tests/outros/cabecalhos.test.ts', p: 'tests/seguranca/cabecalhos.test.ts' }];
  const gh = ghFalso(prFalso({ base: 'main', aprovacao: 'não precisa', etiqueta: 'lead-integra', arquivos }));
  const r = rodar(['--pr', '999'], { POLITICA_GH: gh });
  assert.equal(r.requer_aprovacao, true);
  assert.ok(r.erros.some((e) => e.includes('Corrija para "precisa"')), JSON.stringify(r.erros));
});

test('--pr: PR com mais de 100 arquivos é lido inteiro (o arquivo 150 conta)', () => {
  const arquivos = Array.from({ length: 150 }, (_, i) => ({ f: `src/gerado/${i}.ts` }));
  arquivos[149] = { f: 'public/_headers' };
  const gh = ghFalso(prFalso({ base: 'main', aprovacao: 'não precisa', etiqueta: 'lead-integra', arquivos }));
  const r = rodar(['--pr', '999'], { POLITICA_GH: gh });
  assert.equal(r.requer_aprovacao, true);
});

test('--pr: lista de arquivos incompleta falha fechada (código 2)', () => {
  const gh = ghFalso(prFalso({ base: 'main', aprovacao: 'não precisa', etiqueta: 'lead-integra', total: 5 }));
  const r = spawnSync(process.execPath, [SCRIPT, '--pr', '999'], { encoding: 'utf8', env: { ...process.env, POLITICA_GH: gh } });
  assert.equal(r.status, 2, r.stdout);
  assert.match(r.stderr, /incompleto/);
});

test('--pr: a main de um fork não publica', () => {
  const gh = ghFalso(prFalso({ base: 'producao', head: 'main', fork: true, aprovacao: 'precisa', etiqueta: 'precisa-da-sua-aprovacao' }));
  const r = rodar(['--pr', '999'], { POLITICA_GH: gh });
  assert.equal(r.status, 1);
  assert.ok(r.erros.some((e) => e.includes('Só a main deste repositório')), JSON.stringify(r.erros));
});

// Aprovação pelo plano (decisão 041 do método): a issue que o PR fecha cobre a área que pediria a pessoa.
const ISSUE = '### Arquivos que a tarefa PODE tocar\n\n- `wrangler.jsonc`\n- src/**\n\n### O merge publica ou faz algo sem volta?\n\nPublica em produção\n';
const PRECISA = { aprovacao: 'precisa', etiqueta: 'precisa-da-sua-aprovacao' };
const NAO_PRECISA = { aprovacao: 'não precisa', etiqueta: 'lead-integra' };
const comIssue = (extra) => rodar(['--pr', '999'], { POLITICA_GH: ghFalso(prFalso({ base: 'main', fecha: 7, issue: ISSUE, ...extra })) });

test('--pr: o PR que fecha a issue e fica nos arquivos dela é coberto pelo plano', () => {
  const r = comIssue({ ...NAO_PRECISA, arquivos: [{ f: 'wrangler.jsonc' }] });
  assert.equal(r.status, 0, JSON.stringify(r.erros));
  assert.equal(r.requer_aprovacao, false);
  assert.equal(r.plano.issue, 7);
  assert.match(r.plano.hash, /^[0-9a-f]{16}$/);
});

test('--pr: controle, o mesmo PR sem "Closes #N" pede a pessoa', () => {
  const r = comIssue({ ...PRECISA, arquivos: [{ f: 'wrangler.jsonc' }], fecha: null });
  assert.equal(r.requer_aprovacao, true);
  assert.equal(r.plano, null);
});

test('--pr: um arquivo fora da issue é desvio do plano e pede a pessoa', () => {
  const r = comIssue({ ...PRECISA, arquivos: [{ f: 'wrangler.jsonc' }, { f: 'package.json' }] });
  assert.equal(r.requer_aprovacao, true);
  assert.equal(r.plano, null);
  assert.ok(r.motivos.some((m) => m.includes('desvio do plano') && m.includes('package.json')), JSON.stringify(r.motivos));
});

test('--pr: o caminho antigo de um arquivo renomeado também precisa estar na issue', () => {
  const r = comIssue({ ...PRECISA, arquivos: [{ f: 'src/cabecalhos.test.ts', p: 'tests/seguranca/cabecalhos.test.ts' }] });
  assert.equal(r.requer_aprovacao, true);
  assert.equal(r.plano, null);
});

test('--pr: a issue aprovada não cobre a publicação, mesmo quando a declara', () => {
  const r = comIssue({ ...NAO_PRECISA, base: 'producao', head: 'main', arquivos: [{ f: 'wrangler.jsonc' }] });
  assert.equal(r.status, 1);
  assert.equal(r.requer_aprovacao, true);
  assert.ok(r.erros.some((e) => e.includes('Corrija para "precisa"')), JSON.stringify(r.erros));
});
