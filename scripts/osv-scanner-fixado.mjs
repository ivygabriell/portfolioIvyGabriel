// O osv-scanner fixado do projeto: a versão e a soma SHA-256 do binário de cada plataforma.
// O instalador e o scripts/vulnerabilidades.mjs conferem a soma antes de usá-lo.
// Somas: https://github.com/google/osv-scanner/releases/download/v2.7.1/osv-scanner_SHA256SUMS
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { plataforma, RAIZ, somaDe } from './gitleaks-fixado.mjs';

export const VERSAO = '2.7.1';

/** @type {Record<string, { arquivo: string, soma: string }>} */
export const BINARIOS = {
  darwin_arm64: {
    arquivo: 'osv-scanner_darwin_arm64',
    soma: 'b22c02877a811c8f78956e8643efa554932b7378f590d13f8e97d4e9448a29f3',
  },
  darwin_x64: {
    arquivo: 'osv-scanner_darwin_amd64',
    soma: 'b8420d5485ba792626315f1bf9a5a2046e971d38eea75bf9090c38852dbc3b1b',
  },
  linux_arm64: {
    arquivo: 'osv-scanner_linux_arm64',
    soma: '983d22fbad9724514e3fcc6acc83b5fa64c5ffa6b0d9f510028f22c1b223ff81',
  },
  linux_x64: {
    arquivo: 'osv-scanner_linux_amd64',
    soma: 'fb7dab19a8bd9bbe5c3189f09d4b7ee1820c9553a23bac202648a56efd2f6ee8',
  },
};

export const BINARIO = join(RAIZ, '.ferramentas', 'osv-scanner');

/**
 * O motivo para não usar o binário, ou null quando ele é o fixado.
 * @param {string} caminho
 */
export function motivoParaRecusar(caminho) {
  const esperada = BINARIOS[plataforma()]?.soma;
  if (!esperada) return `plataforma sem binário conferido: ${plataforma()}`;
  if (!existsSync(caminho))
    return `osv-scanner ausente em ${caminho}; rode node scripts/instalar-osv-scanner.mjs`;
  return somaDe(readFileSync(caminho)) === esperada
    ? null
    : `a soma SHA-256 de ${caminho} não confere com a do osv-scanner ${VERSAO} fixado`;
}
