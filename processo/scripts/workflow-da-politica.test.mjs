// O workflow da política (issue #107). Ele roda também no pull_request_target, em que a definição
// vem da base e o token pode ler o repositório: por isso nunca faz checkout do código do PR.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const texto = readFileSync(new URL('../../.github/workflows/politica.yml', import.meta.url), 'utf8');
const semComentarios = texto
  .split('\n')
  .filter((linha) => !linha.trimStart().startsWith('#'))
  .join('\n');

test('roda no pull_request_target, com os mesmos tipos do pull_request', () => {
  const tipos = 'types: [opened, edited, synchronize, reopened, labeled, unlabeled]';
  assert.match(semComentarios, new RegExp(`\\n  pull_request:\\n    ${escapar(tipos)}`));
  assert.match(semComentarios, new RegExp(`\\n  pull_request_target:\\n    ${escapar(tipos)}`));
});

test('o checkout é da ponta da base, nunca do head do PR', () => {
  assert.match(semComentarios, /ref: \$\{\{ github\.event\.pull_request\.base\.ref \}\}/);
  assert.doesNotMatch(semComentarios, /head\.(sha|ref)|github\.head_ref|refs\/pull\//);
  assert.equal((semComentarios.match(/actions\/checkout@/g) ?? []).length, 1);
});

test('o checkout não guarda o token, e as permissões só leem', () => {
  assert.match(semComentarios, /persist-credentials: false/);
  assert.match(semComentarios, /\npermissions:\n  contents: read\n  pull-requests: read\n\n/);
  assert.doesNotMatch(semComentarios, /secrets\./);
});

test('os dois eventos não se cancelam: o grupo de concorrência leva o nome do evento', () => {
  assert.match(
    semComentarios,
    /group: politica-\$\{\{ github\.event_name \}\}-\$\{\{ github\.event\.pull_request\.number \}\}/,
  );
});

function escapar(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
