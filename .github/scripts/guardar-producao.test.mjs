// Testes da guarda deste projeto para push e merge (T00, issue #19, revisão de segurança do PR #40).
// Rode com: node --test .github/scripts/guardar-producao.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HOOK = join(dirname(fileURLToPath(import.meta.url)), 'guardar-producao.mjs');

function guardar(command) {
  const r = spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8' });
  return r.status;
}

const BLOQUEIA = [
  'git push origin main',
  'git push origin HEAD:main',
  'git push origin producao',
  'git push origin main:producao',
  'git push origin HEAD:refs/heads/main',
  'git push origin HEAD:refs/heads/producao',
  "gh api graphql --field query='mutation { mergePullRequest(input: {pullRequestId: \"x\"}) { clientMutationId } }'",
  "gh api graphql --field query='mutation { enablePullRequestAutoMerge(input: {pullRequestId: \"x\"}) { clientMutationId } }'",
  'gh api -X PUT repos/o/r/pulls/40/merge',
];

for (const cmd of BLOQUEIA) {
  test(`bloqueia: ${cmd}`, () => assert.equal(guardar(cmd), 2));
}

const DEIXA_PASSAR = [
  'git push -u origin t00/politica-da-stack',
  'git push origin fase-2/producao-roteiro',
  "gh api graphql --field query='{ viewer { login } }'",
  'git status',
];

for (const cmd of DEIXA_PASSAR) {
  test(`controle, deixa passar: ${cmd}`, () => assert.equal(guardar(cmd), 0));
}
