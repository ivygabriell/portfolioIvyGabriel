// O gitleaks fixado do projeto: a versão, as somas SHA-256 do pacote da release e
// do binário extraído de cada plataforma, e o caminho do binário. O instalador e
// o scripts/segredos.mjs conferem a soma do binário antes de usá-lo.
// Somas dos pacotes: https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_checksums.txt
// Somas dos binários: calculadas sobre o "gitleaks" extraído de cada pacote conferido.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VERSAO = '8.30.1';

/** @type {Record<string, { pacote: string, binario: string }>} */
export const SOMAS = {
  darwin_arm64: {
    pacote: 'b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5',
    binario: 'ba52fb1bfabbcde42f032afad3d6e0b19dff8ed105229a16e7caa338bbc0e84f',
  },
  darwin_x64: {
    pacote: 'dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709',
    binario: 'cee01fea7173f1b779dff188e1c26ecbcb4027d394acc573b23aaf0be260e291',
  },
  linux_arm64: {
    pacote: 'e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080',
    binario: '00e91bbe655bd7c47753e8cfe61cb76ea1a5d7e7702fe161ee40102b46b3823b',
  },
  linux_x64: {
    pacote: '551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb',
    binario: '88f91962aa2f93ac6ab281d553b9e125f5197bbbce38f9f2437f7299c32e5509',
  },
};

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const BINARIO = join(RAIZ, '.ferramentas', 'gitleaks');

export function plataforma() {
  return `${process.platform}_${process.arch}`;
}

/** @param {Uint8Array} bytes */
export function somaDe(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/**
 * Confere a soma do binário com a fixada para esta plataforma. Devolve o motivo
 * da recusa, ou null quando o binário é o fixado.
 * @param {string} caminho
 */
export function motivoParaRecusar(caminho) {
  const esperada = SOMAS[plataforma()]?.binario;
  if (!esperada) return `plataforma sem binário conferido: ${plataforma()}`;
  if (!existsSync(caminho))
    return `gitleaks ausente em ${caminho}; rode node scripts/instalar-gitleaks.mjs`;
  const obtida = somaDe(readFileSync(caminho));
  if (obtida !== esperada)
    return `a soma SHA-256 de ${caminho} não confere com a do gitleaks ${VERSAO} fixado`;
  return null;
}
