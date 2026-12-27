#!/usr/bin/env node
// Hook PreToolUse deste projeto, somado à guarda do plugin metodo. Cobre o que a guarda do plugin
// (33.5.0) não cobre: push para a producao ou por refs/heads/, e merge pela API GraphQL. A main e o merge
// pela API REST se repetem de propósito, para esta guarda valer também numa sessão sem o plugin.
// Quando o plugin cobrir os três, este arquivo, o teste e o .claude/settings.json saem.
// Código 2 bloqueia a ação e devolve o motivo à sessão. Testes: node --test .github/scripts/guardar-producao.test.mjs
import { readFileSync } from 'node:fs';

let entrada = {};
try {
  entrada = JSON.parse(readFileSync(0, 'utf8') || '{}');
} catch {
  // Sem entrada legível não há comando a conferir.
}
const cmd = String(entrada.tool_input?.command || '');

function bloquear(motivo) {
  process.stderr.write(`Política de integração: ${motivo}\n`);
  process.exit(2);
}

for (const trecho of cmd.split(/&&|\|\||;|\n|\|/)) {
  if (!/\bgit\s+push\b/.test(trecho)) continue;
  if (/\s\+?(\S*:)?(refs\/heads\/)?(main|master|producao)(\s|$)/.test(trecho.replace(/\bgit\s+push\b/, '')))
    bloquear('nada vai direto para a main nem para a producao. Abra um PR.');
}

const PELA_POLITICA = 'integre com gh pr merge N --merge --match-head-commit <SHA>, para a política conferir o PR.';
if (/\bgh\s+api\b[^;&|\n]*\/pulls\/\d+\/merge/.test(cmd)) bloquear(PELA_POLITICA);
if (/\bgh\s+api\s+graphql\b/.test(cmd) && /\b(mergePullRequest|enablePullRequestAutoMerge|mergeBranch)\b/.test(cmd)) bloquear(PELA_POLITICA);
