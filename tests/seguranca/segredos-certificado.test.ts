// Prova da linha "Segredos" do CONSTRAINTS.md para o telefone em link de certificado (issue
// #122): o gitleaks, com o .gitleaks.toml do projeto, só aceita o id de um link de um host de
// HOSTS_DE_CERTIFICADO (scripts/link-de-certificado.mjs), com https://, o /verify/, o id
// inteiro e o fim do caminho. O gitleaks lê o arquivo inteiro, e não linha a linha: um link
// no começo de uma linha passa. O script roda uma vez, com um arquivo por caso. Apagar ou
// enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TELEFONE_SO_DIGITOS } from '../fixtures/contato';
import { limparPastas, pasta, varrer } from './segredos-apoio';

const ID = TELEFONE_SO_DIGITOS;
const LINK = 'https://certificados.test/verify/';

// [caso, arquivo, conteúdo]: passam.
const ACEITOS: Array<[string, string, string]> = [
  ['o link no começo de uma linha', 'conteudo/comeco.md', `Certificados\n${LINK}${ID}\n`],
  ['o link no começo do arquivo', 'conteudo/arquivo.md', `${LINK}${ID}\n`],
  ['num link do Markdown', 'conteudo/markdown.md', `[Certificado](${LINK}${ID})\n`],
  ['no fim de uma frase', 'conteudo/frase.md', `Veja em ${LINK}${ID}.\n`],
  ['com parâmetro', 'conteudo/parametro.md', `Veja ${LINK}${ID}?ref=1\n`],
  ['num texto do código', 'conteudo/certificados.ts', `export const url = '${LINK}${ID}';\n`],
  [
    'com um caminho antes do verify',
    'conteudo/idioma.md',
    `https://certificados.test/pt/verify/${ID}\n`,
  ],
];

// [caso, arquivo, conteúdo]: acusam telefone-br.
const ACUSADOS: Array<[string, string, string]> = [
  ['outro host', 'conteudo/outro-host.md', `https://outro.test/verify/${ID}\n`],
  ['um subdomínio', 'conteudo/subdominio.md', `https://www.certificados.test/verify/${ID}\n`],
  ['uma porta', 'conteudo/porta.md', `https://certificados.test:443/verify/${ID}\n`],
  ['o host em maiúsculas', 'conteudo/maiusculo.md', `https://Certificados.test/verify/${ID}\n`],
  ['o link com http://', 'conteudo/http.md', `http://certificados.test/verify/${ID}\n`],
  ['só o caminho, sem https://', 'conteudo/caminho.md', `/verify/${ID}\n`],
  [
    'o link num parâmetro de outro',
    'conteudo/parametro-de-outro.md',
    `https://outro.test/r?u=${LINK}${ID}\n`,
  ],
  ['uma letra antes do link', 'conteudo/letra.md', `x${LINK}${ID}\n`],
  ['outro segmento depois do id', 'conteudo/segmento.md', `${LINK}${ID}/pdf\n`],
  ['uma extensão depois do id', 'conteudo/extensao.md', `${LINK}${ID}.pdf\n`],
  ['um traço depois do id', 'conteudo/traco.md', `${LINK}${ID}-x\n`],
];

let resultado = { codigo: null as number | null, saida: '' };

beforeAll(() => {
  const arquivos = Object.fromEntries(
    [...ACEITOS, ...ACUSADOS].map(([, arquivo, conteudo]) => [arquivo, conteudo]),
  );
  resultado = varrer(pasta(arquivos));
}, 60_000);

afterAll(limparPastas);

describe('segredos: telefone em link de certificado (issue #122)', () => {
  it.each(ACEITOS)('aceita o id %s', (_caso, arquivo) => {
    expect(resultado.saida).not.toContain(`${arquivo}:`);
  });

  it.each(ACUSADOS)('acusa o id %s', (_caso, arquivo) => {
    expect(resultado.codigo, resultado.saida).toBe(1);
    expect(resultado.saida).toMatch(
      new RegExp(`telefone-br em ${arquivo.replace('.', '\\.')}:[0-9]+`),
    );
  });
});
