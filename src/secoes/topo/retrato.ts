// O arquivo do retrato (R-01), achado no build: public/midia/retrato.webp. O Vite copia public/
// inteiro para o site; aqui se confere se ele existe e se serve. Como pôr a foto está em
// docs/conteudo.md.
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PASTA = 'public/midia';
const NOME = 'retrato.webp';
// A foto é a maior coisa da primeira tela: pesada, ela atrasa o LCP (CONSTRAINTS.md).
const MAXIMO_DE_KB = 150;

/** Todo WebP começa com "RIFF", quatro bytes de tamanho e "WEBP". */
function ehWebp(bytes: Buffer): boolean {
  return bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP';
}

/** O endereço do retrato no site, ou undefined sem o arquivo. Um arquivo que não serve é um erro. */
export function lerRetrato(raiz: string): string | undefined {
  const pasta = join(raiz, PASTA);
  const nomes = existsSync(pasta)
    ? readdirSync(pasta).filter((nome) => /^retrato\./i.test(nome))
    : [];
  const errado = nomes.find((nome) => nome !== NOME);
  if (errado)
    throw new Error(
      `${PASTA}/${errado}: o retrato é um arquivo só, ${NOME}, em minúsculas. Exporte a foto em WebP com esse nome e apague este.`,
    );
  if (nomes.length === 0) return undefined;

  const arquivo = join(pasta, NOME);
  if (!lstatSync(arquivo).isFile())
    throw new Error(`${PASTA}/${NOME}: não é um arquivo comum. Ponha a foto de verdade no lugar.`);
  const bytes = readFileSync(arquivo);
  if (!ehWebp(bytes))
    throw new Error(
      `${PASTA}/${NOME}: não é uma imagem WebP. Exporte a foto de novo em WebP; trocar só a extensão não basta.`,
    );
  if (bytes.length > MAXIMO_DE_KB * 1024)
    throw new Error(
      `${PASTA}/${NOME}: passa de ${MAXIMO_DE_KB} KB e atrasaria a abertura do site. Exporte com 800 × 800 px e qualidade menor.`,
    );
  return `/midia/${NOME}`;
}
