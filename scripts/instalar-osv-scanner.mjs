#!/usr/bin/env node
// Instala o osv-scanner fixado (scripts/osv-scanner-fixado.mjs) em .ferramentas/osv-scanner,
// depois de conferir a soma SHA-256. Se o instalado já for o fixado, não baixa de novo.
//
// Uso: node scripts/instalar-osv-scanner.mjs
// Código 0: binário fixado instalado. Código 2: falhou (rede, soma, plataforma).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { mensagem } from './apoio.mjs';
import { plataforma, somaDe } from './gitleaks-fixado.mjs';
import { BINARIO, BINARIOS, VERSAO, motivoParaRecusar } from './osv-scanner-fixado.mjs';

const TEMPO_LIMITE_DO_DOWNLOAD_MS = 60_000;

async function instalar() {
  const fixado = BINARIOS[plataforma()];
  if (!fixado) throw new Error(`plataforma sem binário conferido: ${plataforma()}`);

  const url = `https://github.com/google/osv-scanner/releases/download/v${VERSAO}/${fixado.arquivo}`;
  const resposta = await fetch(url, { signal: AbortSignal.timeout(TEMPO_LIMITE_DO_DOWNLOAD_MS) });
  if (!resposta.ok) throw new Error(`download falhou (${resposta.status}): ${url}`);
  const bytes = Buffer.from(await resposta.arrayBuffer());
  if (somaDe(bytes) !== fixado.soma)
    throw new Error(`a soma SHA-256 de ${fixado.arquivo} não confere`);

  mkdirSync(dirname(BINARIO), { recursive: true });
  rmSync(BINARIO, { force: true });
  writeFileSync(BINARIO, bytes, { mode: 0o755 });
}

try {
  if (motivoParaRecusar(BINARIO)) await instalar();
  console.log(`osv-scanner ${VERSAO} instalado, soma SHA-256 conferida`);
} catch (erro) {
  console.error(`Instalar o osv-scanner: ${mensagem(erro)}`);
  process.exit(2);
}
