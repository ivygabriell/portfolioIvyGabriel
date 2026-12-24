// O tamanho do nome na imagem de prévia, o mesmo do topo no visual da Bancada, até a imagem nova
// (issue #202). A regra fluida do design-system.md ("O nome é fluido") foi medida
// com o nome real; um nome mais largo diminui até caber. O que conta é a largura das letras, e
// não quantas são: um "m" ocupa o mesmo que três "i".
const PASSOS = [100, 85, 70, 55, 40, 25] as const;
export type Escala = (typeof PASSOS)[number];

// O que cabe com a escala em 100%, em milésimos do tamanho da letra: a largura do h1 dividida
// pelo tamanho do nome no topo daquele desenho, na largura de tela em que sobra menos. No celular,
// 301 / 88 px (tela de 349 px). Numa linha só, 1155 / 232 px (tela de 1290 px): o h1 tem
// 1152 px, e o nome pode passar 3 px dele, na margem antes do trilho.
const CABE = { celular: 3420, desktop: 4978 };

// A largura de cada letra na Bricolage Grotesque 800, em milésimos do tamanho da letra, já com o
// espaço entre letras do nome (-0,03em), medida no Chromium. O acento não muda a largura.
const LARGURAS: Readonly<Record<string, string>> = {
  157: "'",
  189: '’',
  193: ' ',
  222: '.',
  253: 'l',
  256: 'i',
  258: 'j',
  273: 'I',
  329: '-',
  352: 'J',
  376: 't',
  378: 'f',
  416: 'r',
  479: 'L',
  507: 'z',
  519: 's',
  549: 'cTZ',
  555: 'v',
  557: 'ex',
  565: 'a',
  571: 'F',
  578: 'gky',
  582: 'o',
  604: 'Eu',
  613: 'hn',
  619: 'bdpq',
  632: 'PSY',
  658: 'CRV',
  667: 'BK',
  682: 'AD',
  700: 'GHOQX',
  703: 'U',
  760: 'N',
  851: 'w',
  933: 'Mm',
  971: 'W',
};
const LARGURA_DA_LETRA = new Map(
  Object.entries(LARGURAS).flatMap(([largura, letras]) =>
    [...letras].map((letra) => [letra, Number(largura)] as const),
  ),
);
// Uma letra fora da tabela conta como a mais larga da tabela: na dúvida, o nome diminui.
const MAIS_LARGA = Math.max(...LARGURA_DA_LETRA.values());

function largura(texto: string): number {
  const semAcento = texto.normalize('NFD').replace(/\p{Mn}/gu, '');
  return [...semAcento].reduce(
    (soma, letra) => soma + (LARGURA_DA_LETRA.get(letra) ?? MAIS_LARGA),
    0,
  );
}

// O maior passo em que o nome cabe. Um nome que não cabe nem em 25% (mais de quatro vezes a
// largura do real) fica em 25% e transborda: é o limite conhecido desta regra.
function passo(doNome: number, cabe: number): Escala {
  return PASSOS.find((escala) => escala * doNome <= cabe * 100) ?? 25;
}

/**
 * As duas linhas do nome no celular: a primeira palavra e o resto. O nome sai com cada acento
 * junto da letra dele (NFC), porque cada caractere vai para uma caixa, e com um espaço só.
 */
export function linhasDoNome(nome: string): [string, string] {
  const [primeira = '', ...resto] = nome.normalize('NFC').trim().split(/\s+/);
  return [primeira, resto.join(' ')];
}

/** A escala do nome, em %, no celular e a partir de 768 px. */
export function escalaDoNome(nome: string): { celular: Escala; desktop: Escala } {
  const [primeira, resto] = linhasDoNome(nome);
  return {
    celular: passo(Math.max(largura(primeira), largura(resto)), CABE.celular),
    desktop: passo(largura(`${primeira} ${resto}`.trim()), CABE.desktop),
  };
}
