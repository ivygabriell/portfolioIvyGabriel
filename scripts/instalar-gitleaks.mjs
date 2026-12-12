#!/usr/bin/env node
// Instala o gitleaks numa versão fixa, conferida pela soma SHA-256 publicada na
// release, em .ferramentas/gitleaks. O check:tarefa e o CI usam este binário.
// Somas: https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_checksums.txt
//
// Uso: node scripts/instalar-gitleaks.mjs   (não baixa de novo se a versão certa já estiver lá)
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSAO = '8.30.1';
const SOMAS = {
  darwin_arm64: 'b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5',
  darwin_x64: 'dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709',
  linux_arm64: 'e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080',
  linux_x64: '551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb',
};

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = join(RAIZ, '.ferramentas');
const BINARIO = join(DESTINO, 'gitleaks');

function versaoInstalada() {
  if (!existsSync(BINARIO)) return null;
  try {
    return execFileSync(BINARIO, ['version'], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

async function instalar() {
  const arquitetura = { arm64: 'arm64', x64: 'x64' }[process.arch];
  const plataforma = `${process.platform}_${arquitetura}`;
  const soma = SOMAS[plataforma];
  if (!soma) throw new Error(`plataforma sem binário conferido: ${plataforma}`);

  const pacote = `gitleaks_${VERSAO}_${plataforma}.tar.gz`;
  const url = `https://github.com/gitleaks/gitleaks/releases/download/v${VERSAO}/${pacote}`;
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`download falhou (${resposta.status}): ${url}`);
  const bytes = Buffer.from(await resposta.arrayBuffer());

  const obtida = createHash('sha256').update(bytes).digest('hex');
  if (obtida !== soma) throw new Error(`soma SHA-256 não confere para ${pacote}: ${obtida}`);

  const temporario = mkdtempSync(join(tmpdir(), 'gitleaks-'));
  try {
    writeFileSync(join(temporario, pacote), bytes);
    execFileSync('tar', ['-xzf', join(temporario, pacote), '-C', temporario, 'gitleaks']);
    mkdirSync(DESTINO, { recursive: true });
    execFileSync('cp', [join(temporario, 'gitleaks'), BINARIO]);
    chmodSync(BINARIO, 0o755);
  } finally {
    rmSync(temporario, { recursive: true, force: true });
  }
}

try {
  if (versaoInstalada() !== VERSAO) await instalar();
  const instalada = versaoInstalada();
  if (instalada !== VERSAO) throw new Error(`versão instalada inesperada: ${instalada}`);
  console.log(`gitleaks ${VERSAO} em ${BINARIO}`);
} catch (erro) {
  console.error(`Instalar o gitleaks: ${erro.message}`);
  process.exit(2);
}
