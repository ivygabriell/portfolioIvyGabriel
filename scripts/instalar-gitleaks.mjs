#!/usr/bin/env node
// Instala o gitleaks fixado (scripts/gitleaks-fixado.mjs) em .ferramentas/gitleaks:
// confere a soma SHA-256 do pacote da release e a do binário extraído. Se o
// binário já instalado tiver a soma fixada, não baixa de novo; se não tiver,
// substitui.
//
// Uso: node scripts/instalar-gitleaks.mjs
// Código 0: binário fixado instalado. Código 2: falhou (rede, soma, plataforma).
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { mensagem } from './apoio.mjs';
import {
  BINARIO,
  SOMAS,
  VERSAO,
  motivoParaRecusar,
  plataforma,
  somaDe,
} from './gitleaks-fixado.mjs';

const TEMPO_LIMITE_DO_DOWNLOAD_MS = 60_000;

async function instalar() {
  const somas = SOMAS[plataforma()];
  if (!somas) throw new Error(`plataforma sem binário conferido: ${plataforma()}`);

  const pacote = `gitleaks_${VERSAO}_${plataforma()}.tar.gz`;
  const url = `https://github.com/gitleaks/gitleaks/releases/download/v${VERSAO}/${pacote}`;
  const resposta = await fetch(url, { signal: AbortSignal.timeout(TEMPO_LIMITE_DO_DOWNLOAD_MS) });
  if (!resposta.ok) throw new Error(`download falhou (${resposta.status}): ${url}`);
  const bytes = Buffer.from(await resposta.arrayBuffer());
  if (somaDe(bytes) !== somas.pacote)
    throw new Error(`a soma SHA-256 do pacote ${pacote} não confere`);

  const temporario = mkdtempSync(join(tmpdir(), 'gitleaks-'));
  try {
    writeFileSync(join(temporario, pacote), bytes);
    execFileSync('tar', ['-xzf', join(temporario, pacote), '-C', temporario, 'gitleaks']);
    const extraido = readFileSync(join(temporario, 'gitleaks'));
    if (somaDe(extraido) !== somas.binario)
      throw new Error('a soma SHA-256 do binário extraído não confere');
    mkdirSync(dirname(BINARIO), { recursive: true });
    rmSync(BINARIO, { force: true });
    writeFileSync(BINARIO, extraido);
    chmodSync(BINARIO, 0o755);
  } finally {
    rmSync(temporario, { recursive: true, force: true });
  }
}

try {
  if (motivoParaRecusar(BINARIO)) await instalar();
  const motivo = motivoParaRecusar(BINARIO);
  if (motivo) throw new Error(motivo);
  console.log(`gitleaks ${VERSAO} instalado, soma SHA-256 conferida`);
} catch (erro) {
  console.error(`Instalar o gitleaks: ${mensagem(erro)}`);
  process.exit(2);
}
