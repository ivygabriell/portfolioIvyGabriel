// O currículo em PDF no build (R-12): um arquivo por idioma, com nome fixo, pt.pdf e en.pdf. O
// endereço do botão nunca vem do conteúdo, só do arquivo que existe; sem o arquivo de um
// idioma, o botão some só nele. A pasta acompanha a do conteúdo: o PDF falso das fixtures nunca
// vai para o build do repositório, e o PDF real nunca vai para os builds das fixtures. Mudar
// este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, posix, relative, sep } from 'node:path';
import { caminhoParaMostrar } from './regras-de-dados-pessoais.mjs';

/**
 * Os bytes do PDF de cada idioma que tem um.
 * @typedef {{ pt?: Buffer, en?: Buffer }} Curriculos
 */

/** A pasta do PDF real. O Vite copia public/ inteiro: o build a confere sempre, antes dele. */
export const PASTA_DO_REPOSITORIO = 'public/curriculo';

const NOMES = ['pt.pdf', 'en.pdf'];
const INICIO_DE_PDF = '%PDF-';

/**
 * A pasta do currículo: public/curriculo/ com o conteúdo do repositório; com outra pasta de
 * conteúdo, como a das fixtures, a "curriculo" ao lado dela.
 * @param {string} conteudo a pasta do conteúdo, já conferida pelo pastaDoConteudo (src/conteudo/ler.ts).
 */
export function pastaDoCurriculo(conteudo) {
  if (conteudo === 'conteudo') return PASTA_DO_REPOSITORIO;
  if (conteudo.toLowerCase().startsWith('public/'))
    throw new Error(
      `CONTEUDO="${conteudo}": a pasta do conteúdo não pode ficar em public/, que vai inteira para o site. Mude a pasta de lugar.`,
    );
  return posix.join(posix.dirname(conteudo), 'curriculo');
}

/**
 * Falha se houver, ao lado, uma pasta "Curriculo" ou "currículo". No Mac, a de outra caixa
 * abriria do mesmo jeito; no CI, seria outra pasta, publicada sem botão e sem conferência.
 * @param {string} raiz
 * @param {string} pasta
 */
function conferirNomeDaPasta(raiz, pasta) {
  const ondeFica = dirname(join(raiz, pasta));
  if (!existsSync(ondeFica)) return;
  const errado = readdirSync(ondeFica).find(
    (nome) =>
      nome !== 'curriculo' &&
      nome
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase() === 'curriculo',
  );
  if (errado)
    throw new Error(
      `${posix.join(posix.dirname(pasta), errado.normalize('NFC'))}: a pasta do currículo se chama "curriculo", em minúsculas e sem acento. Troque o nome.`,
    );
}

/**
 * Por que um item da pasta não serve, ou null.
 * @param {string} caminho
 * @param {import('node:fs').Dirent} item
 */
function problemaDe(caminho, item) {
  if (!NOMES.includes(item.name))
    return 'a pasta do currículo só aceita os arquivos pt.pdf e en.pdf. Troque o nome ou apague.';
  if (!item.isFile())
    return 'não é um arquivo comum (é uma pasta ou um link simbólico). Ponha o PDF de verdade no lugar.';
  if (!readFileSync(caminho).subarray(0, INICIO_DE_PDF.length).equals(Buffer.from(INICIO_DE_PDF)))
    return `não começa com ${INICIO_DE_PDF}. Exporte o PDF de novo e troque o arquivo.`;
  return null;
}

/**
 * Os PDFs da pasta, já conferidos. Sem a pasta, ou com ela vazia, nenhum. Qualquer outra coisa
 * nela é um erro, com a lista inteira: um nome errado publicaria um arquivo sem botão. Os
 * escondidos, como o .DS_Store do Finder, ficam de fora, e não vão para o dist/.
 * @param {string} raiz
 * @param {string} pasta
 * @returns {Curriculos}
 */
export function lerCurriculos(raiz, pasta) {
  conferirNomeDaPasta(raiz, pasta);
  const caminho = join(raiz, pasta);
  const info = lstatSync(caminho, { throwIfNoEntry: false });
  if (!info) return {};
  if (!info.isDirectory() || realpathSync(caminho) !== join(realpathSync(raiz), pasta))
    throw new Error(`${pasta}: precisa ser uma pasta de verdade, sem link simbólico no caminho.`);

  const itens = readdirSync(caminho, { withFileTypes: true })
    .filter((item) => !item.name.startsWith('.'))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
  const problemas = itens.flatMap((item) => {
    const problema = problemaDe(join(caminho, item.name), item);
    return problema ? [`${caminhoParaMostrar(`${pasta}/${item.name}`)}: ${problema}`] : [];
  });
  if (problemas.length > 0) throw new Error(`o currículo tem problemas:\n${problemas.join('\n')}`);
  return Object.fromEntries(
    itens.map(({ name }) => [basename(name, '.pdf'), readFileSync(join(caminho, name))]),
  );
}

/**
 * Os únicos arquivos com um telefone permitido, e só no texto das páginas (decisão da pessoa em
 * 2026-12-23, issue #166).
 */
export const COM_TELEFONE = [`${PASTA_DO_REPOSITORIO}/pt.pdf`, `${PASTA_DO_REPOSITORIO}/en.pdf`];

/**
 * O que há numa pasta e nas subpastas dela, sem seguir os links simbólicos.
 * @param {string} pasta
 * @returns {import('node:fs').Dirent[]}
 */
function itensSemSeguirLinks(pasta) {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((item) =>
    item.isDirectory() ? [item, ...itensSemSeguirLinks(join(pasta, item.name))] : [item],
  );
}

/**
 * Os leitores de PDF aceitam o cabeçalho em qualquer lugar do primeiro quilobyte.
 * @param {Buffer} bytes
 */
export function ehPdf(bytes) {
  return bytes.subarray(0, 1024).includes(INICIO_DE_PDF);
}

/**
 * Os PDFs de public/ fora de curriculo/ (issue #159), pela extensão ou pelo conteúdo: o Vite os
 * copiaria para o site sem botão e sem a conferência do currículo. Um link simbólico também
 * entra, porque o Vite copia o que está do outro lado dele.
 * @param {string} raiz
 * @returns {string[]}
 */
export function pdfsForaDoCurriculo(raiz) {
  const publica = join(raiz, 'public');
  if (!existsSync(publica)) return [];
  return itensSemSeguirLinks(publica)
    .map((item) => ({ item, caminho: join(item.parentPath, item.name) }))
    .filter(
      ({ item, caminho }) =>
        item.isSymbolicLink() ||
        (item.isFile() && (/\.pdf$/i.test(item.name) || ehPdf(readFileSync(caminho)))),
    )
    .map(({ caminho }) => relative(raiz, caminho).split(sep).join('/'))
    .filter((caminho) => !caminho.startsWith(`${PASTA_DO_REPOSITORIO}/`))
    .sort();
}

/**
 * Falha se houver em public/ um PDF fora da pasta do currículo.
 * @param {string} raiz
 */
export function recusarPdfsForaDoCurriculo(raiz) {
  const fora = pdfsForaDoCurriculo(raiz);
  if (fora.length > 0)
    throw new Error(
      `PDF (ou link simbólico) fora de ${PASTA_DO_REPOSITORIO}/, que iria para o site sem conferência. Tire de public/:\n${fora.map(caminhoParaMostrar).join('\n')}`,
    );
}

/**
 * O endereço de cada PDF no site.
 * @param {Curriculos} curriculos
 * @returns {{ pt?: string, en?: string }}
 */
export function enderecosDosCurriculos(curriculos) {
  return Object.fromEntries(
    Object.keys(curriculos).map((idioma) => [idioma, `/curriculo/${idioma}.pdf`]),
  );
}

/**
 * Põe no dist/ só os PDFs conferidos. O Vite já copiou public/ inteiro para lá, com o currículo
 * que houver: a pasta sai antes. Só se apaga dentro do dist/ de verdade, e não de um link que
 * leve a outro lugar.
 * @param {string} raiz
 * @param {Curriculos} curriculos
 */
export function gravarCurriculos(raiz, curriculos) {
  const dist = realpathSync(join(raiz, 'dist'));
  if (dist !== join(realpathSync(raiz), 'dist'))
    throw new Error('o dist/ não é a pasta do build: é um link simbólico. Apague e rode de novo.');
  const destino = join(dist, 'curriculo');
  rmSync(destino, { recursive: true, force: true });
  const pdfs = Object.entries(curriculos);
  if (pdfs.length > 0) mkdirSync(destino);
  for (const [idioma, bytes] of pdfs) writeFileSync(join(destino, `${idioma}.pdf`), bytes);
}
