// Testes da política de integração para a stack do site (T00, issue #19).
// Rode com: node --test .github/scripts/politica-de-integracao.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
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
    "else if (process.argv[2] === 'issue' && (pr.falhaNaIssue || process.argv[4] !== '7')) process.exit(1);",
    "else if (process.argv[2] === 'issue') process.stdout.write(JSON.stringify({ number: Number(process.argv[4]), state: pr.estado, body: pr.issue || '' }));",
    'else process.stdout.write(JSON.stringify(pr));',
  ].join('\n'));
  chmodSync(gh, 0o755);
  return gh;
}

function prFalso({ base, aprovacao, etiqueta, head = 't99/exemplo', fork = false, arquivos = [{ f: 'src/x.ts' }], total = arquivos.length, fecha = null, issue = '', estado = 'OPEN', falhaNaIssue = false, trilha = 'Profundo', extraNoCorpo = '' }) {
  return {
    number: 999, headRefOid: 'a'.repeat(40), headRefName: head, baseRefName: base, isCrossRepository: fork,
    body: `**Sua aprovação:** ${aprovacao}\n\nImpacto e motivo: ${trilha}. Exemplo.\n\nPapel: lead\n\nCenários: Documentação\n${fecha ? `\nCloses #${fecha}\n` : ''}${extraNoCorpo}`,
    issue, estado, falhaNaIssue,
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
  'tasks/plan.md',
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
const issueCom = ({ pode = '- `wrangler.jsonc`\n- src/**', naoPode = '_No response_', efeito = 'Não', quem = 'a tarefa' } = {}) =>
  `### Arquivos que ${quem} PODE tocar\n\n${pode}\n\n### O merge publica ou faz algo sem volta?\n\n${efeito}\n\n### Arquivos que ${quem} NÃO pode tocar\n\n${naoPode}\n`;
const WRANGLER = [{ f: 'wrangler.jsonc' }];
const SEGURANCA = [{ f: 'tests/seguranca/cabecalhos.test.ts' }];
// Todo caso declara "não precisa": assim, quem pede a pessoa é a política, e não a declaração do PR.
const comIssue = (extra) => rodar(['--pr', '999'], {
  POLITICA_GH: ghFalso(prFalso({ base: 'main', fecha: 7, issue: issueCom(), aprovacao: 'não precisa', etiqueta: 'lead-integra', arquivos: WRANGLER, ...extra })),
});
function coberto(r) {
  assert.equal(r.status, 0, JSON.stringify(r.erros));
  assert.equal(r.requer_aprovacao, false);
  assert.equal(r.plano.issue, 7);
}
function pedeAPessoa(r, motivo) {
  assert.equal(r.status, 1);
  assert.equal(r.requer_aprovacao, true);
  assert.equal(r.plano, null);
  assert.ok(r.motivos.some((m) => m.includes(motivo)), JSON.stringify(r.motivos));
}

test('plano: o PR que fecha a issue e fica nos arquivos dela é coberto', () => {
  const r = comIssue({});
  coberto(r);
  assert.match(r.plano.hash, /^[0-9a-f]{16}$/);
});

test('plano: a issue de bug também cobre', () => coberto(comIssue({ issue: issueCom({ quem: 'a correção' }) })));

// Os títulos vêm dos formulários de verdade: mudar o rótulo de um deles sem mudar a política falha aqui.
for (const formulario of ['tarefa', 'bug'])
  test(`plano: a política lê os títulos do formulário ${formulario}.yml`, () => {
    const texto = readFileSync(join(dirname(SCRIPT), '..', 'ISSUE_TEMPLATE', `${formulario}.yml`), 'utf8');
    const rotulos = [...texto.matchAll(/^ {6}label: (.*(?:PODE|NÃO pode) tocar.*)$/gm)].map((m) => m[1]);
    assert.equal(rotulos.length, 2);
    const [pode, naoPode] = rotulos;
    const efeito = texto.match(/^ {6}label: (O merge publica.*)$/m)[1];
    const issue = `### ${pode}\n\n- tests/**\n\n### ${efeito}\n\nNão\n\n### ${naoPode}\n\n- tests/seguranca/**\n`;
    coberto(comIssue({ issue, arquivos: [{ f: 'tests/metas/piso.test.ts' }] }));
    pedeAPessoa(comIssue({ issue, arquivos: SEGURANCA }), 'desvio do plano');
  });

test('plano: textos diferentes dão assinaturas diferentes', () => {
  const [a, b] = ['- `wrangler.jsonc`', '- `wrangler.jsonc`\n- src/**'].map((pode) => comIssue({ issue: issueCom({ pode }) }).plano.hash);
  assert.notEqual(a, b);
});

test('plano: a issue aprovada não baixa a trilha, e a área sensível continua no Profundo', () => {
  const r = comIssue({ trilha: 'Padrão' });
  assert.equal(r.status, 1);
  assert.ok(r.erros.some((e) => e.includes('Área sensível pede Profundo')), JSON.stringify(r.erros));
});

test('plano: pasta terminada em barra cobre o que está dentro', () => coberto(comIssue({ issue: issueCom({ pode: '- tests/seguranca/' }), arquivos: SEGURANCA })));

const NAO_COBRE = [
  ['sem "Closes #N"', { fecha: null }, 'sem "Closes #N"'],
  ['"Closes #N" escondido num comentário HTML', { fecha: null, extraNoCorpo: '<!-- Closes #7 -->' }, 'sem "Closes #N"'],
  ['um arquivo comum fora da issue', { arquivos: [...WRANGLER, { f: 'docs/a.md' }] }, '(desvio do plano): docs/a.md'],
  ['um arquivo fora da issue', { arquivos: [...WRANGLER, { f: 'package.json' }] }, '(desvio do plano): package.json'],
  ['o caminho antigo de um renomeado fora da issue', { arquivos: [{ f: 'src/a.test.ts', p: 'tests/seguranca/a.test.ts' }] }, '(desvio do plano): tests/seguranca/a.test.ts'],
  ['um arquivo permitido que também está na lista proibida', { issue: issueCom({ pode: '- tests/**', naoPode: '- tests/seguranca/**' }), arquivos: SEGURANCA }, 'desvio do plano'],
  ['a issue sem lista de arquivos', { issue: issueCom({ pode: '_No response_' }) }, 'não lista os arquivos'],
  ['a issue ilegível', { falhaNaIssue: true }, 'a issue #7 não cobre o PR: não consegui ler'],
  ['a issue já fechada', { estado: 'CLOSED' }, 'não está aberta'],
  ['a lista escondida num comentário HTML', { issue: `<!--\n${issueCom({ pode: '- **' })}-->\n${issueCom({ pode: '- src/**' })}` }, 'comentário HTML'],
  ['o glob escondido num comentário dentro da seção', { issue: issueCom({ pode: '- src/**\n<!--\n- **\n-->' }) }, 'comentário HTML'],
  ['a proibição anotada na mesma linha', { issue: issueCom({ pode: '- tests/**', naoPode: '- tests/seguranca/** (outra tarefa)' }), arquivos: SEGURANCA }, 'não é um caminho'],
  ['dois caminhos na mesma linha', { issue: issueCom({ pode: '- tests/**', naoPode: '- docs/**, tests/seguranca/**' }), arquivos: SEGURANCA }, 'não é um caminho'],
  ['o título da lista proibida em outro nível', { issue: issueCom({ pode: '- tests/**' }).replace('### Arquivos que a tarefa NÃO', '## Arquivos que a tarefa NÃO').replace(/### O merge[^#]*/, '') + '\n### O merge publica ou faz algo sem volta?\n\nNão\n', arquivos: SEGURANCA }, 'não é um caminho'],
  ['a segunda lista proibida, de outro formulário', { issue: `${issueCom({ pode: '- tests/**', naoPode: '- docs/**' })}\n### Arquivos que a correção NÃO pode tocar\n\n- tests/seguranca/**\n`, arquivos: SEGURANCA }, 'desvio do plano'],
  ['a issue que não responde se publica', { issue: issueCom({ efeito: '_No response_' }) }, 'não diz se o merge publica'],
  ['o título da seção repetido', { issue: `${issueCom()}\n${issueCom({ pode: '- **' })}` }, 'repete o título'],
  ['a issue que declara ação sem volta', { issue: issueCom({ efeito: 'Faz algo sem volta (descrito no objetivo)' }) }, 'ação sem volta'],
  ['a ação sem volta, mesmo fora das áreas', { issue: issueCom({ efeito: 'Faz algo sem volta (descrito no objetivo)' }), arquivos: [{ f: 'src/a.ts' }] }, 'ação sem volta'],
  ['a publicação', { base: 'producao', head: 'main' }, 'o PR publica'],
];
for (const [caso, extra, motivo] of NAO_COBRE) test(`plano: não cobre ${caso}`, () => pedeAPessoa(comIssue(extra), motivo));

// O que sustenta "a publicação sempre pede a pessoa" e o dado pessoal que o Git não desfaz.
for (const f of ['processo/aprovacoes.json', '.github/scripts/politica-de-integracao.mjs', '.github/workflows/politica.yml', '.claude/settings.json', 'public/curriculo/pt.pdf', 'public/midia/retrato.webp'])
  test(`plano: não cobre ${f}, mesmo listado na issue`, () => pedeAPessoa(comIssue({ issue: issueCom({ pode: '- **' }), arquivos: [{ f }] }), 'o plano não cobre'));

test('plano: o modo --issue, que o hook da aprovação usa, dá a assinatura e recusa a issue fechada', () => {
  const issue = (estado) => {
    const gh = ghFalso(prFalso({ base: 'main', aprovacao: '', etiqueta: '', issue: issueCom(), estado }));
    const r = spawnSync(process.execPath, [SCRIPT, '--issue', '7'], { encoding: 'utf8', env: { ...process.env, POLITICA_GH: gh } });
    return { status: r.status, ...JSON.parse(r.stdout) };
  };
  assert.deepEqual([issue('OPEN').status, issue('OPEN').hash.length], [0, 16]);
  assert.deepEqual([issue('CLOSED').status, issue('CLOSED').hash], [2, undefined]);
});

// O tee sai com 0: sem o PIPESTATUS, o check ficaria sempre verde.
test('politica.yml: roda a política da base, lê a issue e devolve a saída dela', () => {
  const fluxo = readFileSync(join(dirname(SCRIPT), '..', 'workflows', 'politica.yml'), 'utf8');
  assert.match(fluxo, /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
  assert.match(fluxo, /^ {2}issues: read$/m);
  assert.ok(fluxo.trimEnd().endsWith('node "$politica" --pr "$PR" --resumo | tee -a "$GITHUB_STEP_SUMMARY"; exit "${PIPESTATUS[0]}"'));
});

test('o nome de arquivo com quebra de linha não escapa das áreas', () => {
  const r = rodar(['--pr', '999'], { POLITICA_GH: ghFalso(prFalso({ base: 'main', aprovacao: 'não precisa', etiqueta: 'lead-integra', arquivos: [{ f: '.github/workflows/a\nb.yml' }] })) });
  assert.equal(r.requer_aprovacao, true);
});
