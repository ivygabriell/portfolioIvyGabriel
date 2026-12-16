// Regras comuns às buscas do piso e aos segredos (CONSTRAINTS.md, "Segredos" e piso).
// Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// - As expressões de contato são as mesmas do .gitleaks.toml; um teste compara o
//   texto das duas, para não divergirem. Elas cobrem o que o gitleaks pula por
//   padrão (.svg, o lockfile, certos .js, node_modules/ aninhado, o próprio
//   .gitleaks.toml) e o histórico desses arquivos.
// - Os caminhos gerados são os que o [[allowlists]] do .gitleaks.toml deixa de fora;
//   outro teste confere que cada caminho de lá está coberto aqui.

// Telefone brasileiro. Formatado (com o DDD entre parênteses ou não, o +55 ou 55 na
// frente, separador antes dos últimos quatro dígitos, inclusive " - "), com o DDD
// separado e o número inteiro, sem DDD (9NNNN-NNNN, 9NNNN NNNN, 9 NNNN-NNNN) e só com
// dígitos (celular com o 9 ou fixo de 2 a 5). O hífen vale também nas formas
// tipográficas: U+2010 a U+2015 e o sinal de menos, U+2212.
// Só com dígitos:
// - um "." com dígito antes indica casa decimal e não acusa; a vírgula é separador
//   (CSV) e acusa;
// - depois de "/palavra/" é um trecho do caminho de um endereço, como o número de um
//   certificado, e não acusa; acusa depois de outra barra e quando a palavra diz que
//   é telefone ("/tel/", "/whatsapp/").
const TELEFONE_BR = String.raw`(?:(?:^|[^0-9A-Za-z])(?:(?:\+?55[\s.‐-―−-]?)?(?:\(\s*[1-9][0-9]\s*\)|[1-9][0-9])[\s.‐-―−-]?(?:9[\s.]?)?[0-9]{4}(?:\s*[‐-―−-]\s*|[\s.])[0-9]{4}|(?:\+?55[\s.‐-―−-]?)?(?:\(\s*[1-9][0-9]\s*\)\s?(?:9[0-9]{8}|[2-5][0-9]{7})|[1-9][0-9][\s.‐-―−-]9[0-9]{8})|9[\s.]?[0-9]{4}(?:\s*[‐-―−-]\s*|\s)[0-9]{4})|(?:^\.?|[^0-9A-Za-z./]|[^0-9]\.|(?:^|[^0-9A-Za-z_/-])[0-9A-Za-z_-]{0,64}/|//|/(?:tel|telefone|fone|phone|cel|celular|whatsapp|send)/)(?:55)?[1-9][0-9](?:9[0-9]{8}|[2-5][0-9]{7}))(?:[^0-9A-Za-z]|$)`;

// Mês e anos, como "10.2023-2024" num currículo: só com ponto e de 10 a 12, os meses que
// parecem um DDD. Espelha a lista permitida da regra telefone-br no .gitleaks.toml.
const PERIODO =
  /^[^0-9A-Za-z]?1[0-2]\.(?:19|20)[0-9]{2}\s*[‐-―−-]\s*(?:19|20)[0-9]{2}[^0-9A-Za-z]?$/;

const TELEFONE_E164 = String.raw`(\+[1-9][0-9]{7,14})(?:[^0-9]|$)`;

const WHATSAPP = String.raw`(?:wa\.me/|whatsapp\.com/send/?\?phone=)\+?([0-9]{6,})`;

// Quantificadores limitados: sem eles, uma linha longa leva segundos.
const EMAIL = String.raw`([A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){0,8}\.[A-Za-z]{2,24})`;

const NAS_FIXTURES = /^tests\/fixtures\//;

/**
 * id e fonte, como no .gitleaks.toml; permitido(valor, caminho) espelha as
 * [[rules.allowlists]] de cada regra; marca é um texto sem o qual a regra não casa.
 * @type {Array<{
 *   id: string,
 *   fonte: string,
 *   marca?: string,
 *   permitido: (valor: string, caminho: string) => boolean,
 * }>}
 */
const REGRAS = [
  { id: 'telefone-br', fonte: TELEFONE_BR, permitido: (valor) => PERIODO.test(valor) },
  {
    id: 'telefone-e164',
    fonte: TELEFONE_E164,
    permitido: (valor, caminho) => NAS_FIXTURES.test(caminho) && /^\+5500[0-9]+$/.test(valor),
  },
  {
    id: 'whatsapp-com-numero',
    fonte: WHATSAPP,
    permitido: (valor, caminho) => NAS_FIXTURES.test(caminho) && /^5500[0-9]+$/.test(valor),
  },
  {
    id: 'email-fora-da-lista',
    fonte: EMAIL,
    marca: '@',
    permitido: (valor) =>
      /@(?:[A-Za-z0-9-]+\.)*test$/.test(valor) ||
      /@example\.com$/.test(valor) ||
      /@[0-9]+(?:\.[0-9]+)?x\.(?:png|jpe?g|webp|avif|gif|svg)$/.test(valor),
  },
];

export const REGRAS_DE_CONTATO = REGRAS.map((regra) => ({
  ...regra,
  padrao: new RegExp(regra.fonte, 'g'),
}));

/**
 * As regras de contato acionadas por uma linha do arquivo `caminho`, sem o valor.
 * @param {string} caminho
 * @param {string} linha
 */
export function contatoNaLinha(caminho, linha) {
  /** @type {string[]} */
  const acionadas = [];
  for (const regra of REGRAS_DE_CONTATO) {
    if (regra.marca && !linha.includes(regra.marca)) continue;
    regra.padrao.lastIndex = 0;
    for (let achado = regra.padrao.exec(linha); achado; achado = regra.padrao.exec(linha)) {
      if (!regra.permitido(achado[1] ?? achado[0], caminho)) {
        acionadas.push(regra.id);
        break;
      }
      // O separador do fim do achado permitido pode ser o começo do próximo.
      regra.padrao.lastIndex -= 1;
    }
  }
  return acionadas;
}

// As pastas e os arquivos gerados que o .gitleaks.toml deixa de fora.
export const GERADOS = [
  'node_modules/',
  'dist/',
  'dist-ssr/',
  'coverage/',
  'test-results/',
  'playwright-report/',
  '.lighthouseci/',
  '.ferramentas/',
  '.eslintcache',
];

/** @param {string} caminho */
export function ehGerado(caminho) {
  if (/(^|\/)node_modules\//.test(caminho)) return true;
  return GERADOS.some((gerado) =>
    gerado.endsWith('/') ? caminho.startsWith(gerado) : caminho === gerado,
  );
}

/** @param {string} caminho */
function nome(caminho) {
  return caminho.slice(caminho.lastIndexOf('/') + 1);
}

/** @param {string} caminho */
function aninhado(caminho) {
  return caminho.includes('/');
}

// Configurações que mudam uma verificação quando ficam numa subpasta: o ESLint, o
// Prettier (inclusive o .editorconfig) e o TypeScript as procuram a partir do
// arquivo, e o .gitattributes aninhado esconde o diff ("-diff", "binary").
const CONFIGURACAO =
  /^(?:eslint\.config\..+|prettier\.config\..+|\.prettierrc.*|tsconfig.*\.json|\.npmrc|\.gitleaksignore|vite\.config\..+|vitest\.config\..+|\.gitattributes|\.editorconfig)$/;

/** @param {string} caminho */
export function ehConfiguracaoAninhada(caminho) {
  return aninhado(caminho) && CONFIGURACAO.test(nome(caminho));
}

/**
 * Caminhos que não podem aparecer nem no histórico do PR.
 * @param {string} caminho
 */
export function motivoNoHistorico(caminho) {
  if (ehGerado(caminho)) return 'pasta ou arquivo gerado, que o gitleaks não varre';
  if (nome(caminho) === '.gitleaksignore') return 'entradas para o gitleaks ignorar';
  if (nome(caminho) === '.gitattributes' && aninhado(caminho))
    return '.gitattributes aninhado, que pode esconder o diff';
  return null;
}
