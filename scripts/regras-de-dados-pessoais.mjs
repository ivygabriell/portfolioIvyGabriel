// Regras de texto da linha "Sem telefone nem dado pessoal" do CONSTRAINTS.md. Mudar este
// arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// - As regras de contato são as de scripts/regras-do-piso.mjs, as mesmas do .gitleaks.toml.
// - Valem para todo arquivo de texto do repositório e do dist/, na árvore e no histórico,
//   com duas regras de alcance (decisão da Lead no PR #88):
//   - link-de-telefone acusa qualquer tel:, sms:, callto:, whatsapp:, wa.me/ ou whatsapp.com/
//     no que se publica como texto (as páginas e os SVG do dist/, os PDFs e conteudo/); nos
//     outros arquivos, só com seis dígitos ou mais, porque o bundle do React traz "tel:" e
//     testes e documentos citam o esquema;
//   - celular-sem-ddd e fixo-sem-ddd não valem em tests/fixtures/, que guarda de propósito
//     números assim. As outras regras valem lá também.
// - As regras:
//   - cpf: formatado (NNN.NNN.NNN-NN) sempre, mesmo colado a letras (issue #120); com
//     espaços (quantos forem entre os blocos e entre os dígitos, iguais dentro de cada
//     bloco, também só em alguns blocos), pontos e hífens misturados ou só dígitos, quando
//     os dígitos verificadores conferem (issues #121 e #132). Colado a uma letra, o número
//     com um ponto, hífen ou barra entre os blocos (a barra, só antes dos dois últimos
//     dígitos) acusa; o só de dígitos e espaços, só com o rótulo de um CPF na linha (CPF
//     colado, CPF nº, CPF/MF, C.P.F; ROTULO_DE_CPF), porque um id ou um hash traz onze
//     dígitos colados a letras (issue #120). Menos os onze dígitos juntos no id de um link de
//     certificado de um host de HOSTS_DE_CERTIFICADO, em link-de-certificado.mjs
//     (classificarLinkDeCertificado, só com a opção certificado), escrito inteiro e fora de
//     outro endereço na linha como veio e na lida (num atributo de uma página e num link de
//     PDF, o valor inteiro é o endereço, e o link precisa ser ele todo); num host fora da
//     lista, a regra diz que o host precisa entrar nela. O rótulo de um CPF desliga essa
//     exceção: na mesma linha, no par de linhas seguidas de um arquivo de texto (sem linha em
//     branco no meio) e, numa página, no mesmo bloco, para o texto dele e para os atributos
//     dos elementos dele;
//   - celular-sem-ddd: nove dígitos começando com 9, juntos ou como 9NNNN.NNNN, também
//     colados depois de um ponto ou de uma vírgula que não seguem um dígito;
//   - fixo-sem-ddd: NNNN-NNNN ou NNNN.NNNN começando com 2 a 5 (com espaço entre as metades
//     não, porque são dois números), menos um período de anos (2023-2024; ehPeriodo, em
//     regras-do-piso.mjs, aceita o fim até 40 anos depois do início) e uma faixa com hífen
//     (4000-5000 chamados, Portas 3000-3010; ehFaixa, abaixo);
//   - link-de-telefone: tel:, sms:, callto:, whatsapp:, wa.me/ e whatsapp.com/.
// - A exceção do telefone no currículo (decisão da pessoa em 2026-12-23, issue #166) não muda
//   nenhuma regra: as de telefone leem o texto com o número aceito trocado por uma palavra, e
//   as outras, também o texto como veio (dadosNoCurriculo).
// - Antes, o texto é normalizado: NFKC (dígitos e espaços de largura inteira), sem os
//   caracteres de formatação (Unicode Cf) e com os espaços especiais trocados por espaço. As
//   regras leem a linha como veio e com as formas codificadas trocadas (%XX, entidades HTML
//   e escapes \u e \x). As entidades com nome são as de ENTIDADES, as que formam um
//   telefone ou um e-mail; a regra cpf lê também uma variante com as de espaço, invisíveis
//   e de traço (ENTIDADES_DO_CPF, issue #132).
// - Um número quebrado em duas linhas seguidas é lido junto, com um espaço entre elas (o CPF
//   também com CRLF, espaço no fim ou recuo, e, para a quebra no meio de um bloco, sem eles
//   e com uma junção que vale qualquer espaço, quando há um dígito dos dois lados da quebra
//   em alguma variante: cpfNoParColado); numa linha em branco (parágrafo) e entre blocos de
//   uma página, não.
// - Limites conhecidos (aceitos pela Lead no PR #88): o celular sem DDD com pontos
//   (987.654.321), que é igual a um número com separador de milhar; o fixo sem DDD só com
//   dígitos (oito dígitos); o fixo sem DDD com a forma de uma faixa (o começo múltiplo de
//   100, o fim múltiplo de 10 e maior); o telefone de outro país com espaços ou traços
//   (+1 202 555 0100), que só acusa junto (E.164); os algarismos de outras escritas, como os
//   arábico-índicos, que o NFKC não troca; e os dígitos de emoji e com marcas combinantes.
// - Limites do CPF (PR #128 e issues #132 e #120):
//   - escapam o só de dígitos e espaços colado a uma letra sem o rótulo na linha (decisão
//     da issue #120: um id, um hash); outros separadores entre os dígitos (o ponto do meio,
//     a vírgula, o sublinhado), a pontuação dupla (.. e .-) e a barra entre os primeiros
//     blocos; o hífen U+2043, fora de HIFENS; as entidades com nome fora de ENTIDADES_DO_CPF
//     (&middot;, &bull;), as sem o ponto e vírgula (&nbsp), as referências numéricas com
//     zeros demais (&#x0000020;), os escapes do Markdown (\. e \-) e do CSS (\20 ) e o
//     número montado por partes no código; o invisível em forma numérica ou cru (&#8204;)
//     que cola o número a uma letra ou a um dígito, como na main; o formatado seguido de uma
//     nota sobrescrita (¹, que o NFKC lê como dígito); o par de linhas em que a segunda
//     começa com dois anos (ANOS_NO_COMECO);
//     o rótulo escrito com outras letras ou em outra língua; um espaço diferente em cada par
//     de dígitos de um bloco ("1 23" ou dois espaços num par e um no outro), porque é a
//     forma do traçado de um ícone SVG e de três anos num PDF com espaço entre as letras
//     (menos no par em que cai a quebra de linha ou um \n codificado, &NewLine; ou %0A); e
//     o número quebrado em três linhas ou com um prefixo em cada linha (citação "> ",
//     comentário "// " ou " * ", tabela "| "), que as issues não pedem;
//   - acusa, sem ser um CPF, uma sequência de números separados só por espaços com onze
//     dígitos seguidos que conferem, como antes: três anos num PDF com espaço entre as
//     letras (cerca de 2,8% dos trios, com um espaço entre os anos), uma linha de tabela
//     com números separados por espaços repetidos ou tabs (0,06%, antes 0,04%) e o resto de
//     um hash colado a um traço (sha256-, 0,005% dos hashes de 64 caracteres
//     hexadecimais); duas linhas seguidas, uma terminada e a outra começada por números,
//     lidas coladas (0,10% a 0,12% dos pares de tabelas, contagens e código, antes 0,02% a
//     0,04%); o rótulo de um CPF em qualquer lugar da linha também faz acusar onze
//     dígitos colados a letras nela, e numa linha longa de base64 ou de código minificado o
//     rótulo pode aparecer por acaso (c, p e f seguidos, também "c pf" entre palavras). A
//     verificação barra o arquivo, e nada vaza.
// - A exceção do link de certificado não vale num link com uma entidade de ENTIDADES_DO_CPF
//   no caminho ou no host (…/cursos&shy;java/verify/<id>), como já não valia com &nbsp; ou
//   &hyphen;: a variante da regra cpf lê o link de outro jeito que a linha como veio, e o
//   id acusa cpf; num host fora da lista, junto com a mensagem do host (PR #140). Na
//   leitura colada do par, o link como veio é o do par lido com um espaço: o id de um link
//   quebrado no meio de um bloco acusa, que a main não acusava.
// - Limites da exceção do link de certificado (PR #119): o rótulo do CPF é uma defesa a
//   mais (a proteção é a lista de hosts) e não desliga a exceção depois de uma linha em
//   branco, em outro bloco da página, de um atributo para o link em outro atributo, nem
//   escrito com outras letras (cirílicas), com separadores (C - P - F) ou em outra língua
//   (Taxpayer ID); o host das fixtures (certificados.test) fica na lista, e um link para ele
//   no que se publica passa (aceito pela Lead: .test é reservado e nunca resolve); num
//   texto (fora de um atributo e de um link de PDF), as aspas, a crase e o < fecham um
//   endereço, e o link logo depois deles não é visto como dentro do endereço anterior
//   (https://outro.test/p'https://...), porque o JSON e o código minificados põem um
//   endereço logo depois do outro; e o mesmo link, escrito de novo de forma codificada na
//   mesma linha, passa.
import { hostDaLista, linkDeCertificadoEm } from './link-de-certificado.mjs';
import { contatoNaLinha, ehPeriodo } from './regras-do-piso.mjs';

// Toda a categoria Unicode Cf (formatação: largura zero, marcas de direção, etiquetas) e o
// separador de vogal mongol, que já foi Zs.
const INVISIVEIS = /[\p{Cf}\u180e]/gu;
const ESPACOS_ESPECIAIS = /[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g;
const HIFENS = '\\u2010-\\u2015\\u2212\\-';

// Os onze dígitos de um CPF nos blocos 3, 3, 3 e 2 (issues #121, #132 e #120):
// - entre os dígitos de um bloco, qualquer quantidade de espaço (também nenhum), de qualquer
//   tipo (tab, CR, o espaço de uma entidade), em cada bloco por si: o espaço só em alguns
//   blocos e repetido. Nos dois últimos dígitos, qualquer quantidade. A regex aceita cada
//   par por si, e cpfNoTexto exige a mesma quantidade nos dois pares de cada bloco
//   (espacoIgualNosBlocos). O espaço igual no bloco evita o traçado de um ícone SVG
//   ("0.305 19 3.49 951": decimais e espaços), que com cada par por si acusava até 14% dos
//   traçados com cinco casas, e os três anos de um PDF com espaço entre as letras e espaço
//   largo entre os anos (code-reviewer e medida da Builder, PR #140); o número quebrado em
//   duas linhas no meio de um bloco é lido no par sem o fim e o recuo, colado e com um
//   espaço só (dadosNasLinhas);
// - entre os blocos, cada separador por si (misturados): espaços e, se houver um ponto ou
//   hífen, mais espaços depois dele; no último, também a barra;
// - antes e depois, nem dígito. A letra colada fica para cpfNoTexto: ela tira o achado só
//   de dígitos e espaços, menos com o rótulo do CPF na linha, e não tira o formatado.
// Sem retrocesso que cresça: cada separador casa um trecho de um só jeito (os espaços e, só
// depois de um ponto, hífen ou barra, mais espaços), e o que vem depois dele é sempre um
// dígito ou a pontuação, que um espaço nunca é. Ao falhar, cada trecho de espaços é
// devolvido uma vez, e um trecho só é lido pelos começos dos dez dígitos antes dele.
// A regex vai num lookahead, para achar também um CPF que começa dentro de outro achado
// ("7 1 2 3 ...": o primeiro começo pega o 7 e não confere).
const DIGITOS_DO_BLOCO = '[0-9]\\s*[0-9]\\s*[0-9]';
const SEPARADOR_DE_BLOCO = `\\s*(?:[.${HIFENS}]\\s*)?`;
const SEPARADOR_DO_FIM = `\\s*(?:[.${HIFENS}/]\\s*)?`;
const CPF = new RegExp(
  `(?<![0-9])(?=(` +
    `${DIGITOS_DO_BLOCO}${SEPARADOR_DE_BLOCO}` +
    `${DIGITOS_DO_BLOCO}${SEPARADOR_DE_BLOCO}` +
    `${DIGITOS_DO_BLOCO}${SEPARADOR_DO_FIM}` +
    `[0-9]\\s*[0-9](?![0-9])))`,
  'g',
);
// Depois de um ponto ou de uma vírgula também ("Cel." ou "nome," colados no número), menos
// quando um dígito vem antes deles: aí é um decimal.
const CELULAR_SEM_DDD = /(?<![0-9A-Za-z]|[0-9][.,])9[0-9]{4}\.?[0-9]{4}(?![0-9A-Za-z]|[.,][0-9])/;
// Só com hífen (ou traço) ou ponto entre as metades: "Porta 3000 5173" não é telefone.
const FIXO_SEM_DDD = new RegExp(
  `(?<![0-9A-Za-z])([2-5][0-9]{3})(\\s?[${HIFENS}]\\s?|\\.)([0-9]{4})(?![0-9A-Za-z])`,
  'g',
);
const LINK_DE_TELEFONE =
  /(?<![0-9A-Za-z+.-])(?:tel|sms|callto|whatsapp):|wa\.me\/|whatsapp\.com\//i;
// Fora do que se publica como texto, só o link com um número: seis dígitos ou mais depois
// do esquema, com ou sem separadores. O bundle do React traz "tel:" no mapa de tipos de
// campo, e testes e documentos citam o esquema sozinho. Sem retrocesso: o esquema é achado
// primeiro, e o número é conferido só nos caracteres logo depois dele.
const ESQUEMA_DE_TELEFONE =
  /(?<![0-9A-Za-z+.-])(?:tel|sms|callto|whatsapp):(?:\/\/)?|wa\.me\/|whatsapp\.com\//gi;
const NUMERO_NO_COMECO = /^\+?(?:[0-9][\s().-]{0,2}){6}/;
// No whatsapp.com, o número vem no parâmetro phone= do mesmo endereço.
const ENDERECO_NO_COMECO = /^[^\s"'<>]{0,300}/;
// As fixtures guardam de propósito números sem DDD que não acusam o resto do repositório;
// o CPF, o e-mail e o telefone com DDD continuam valendo nelas.
const FIXTURES = 'tests/fixtures/';

// Uma linha que começa com dois anos, como "2023 - 2024": é o período do item de cima.
const ANOS_NO_COMECO = new RegExp(`^\\s*([0-9]{4})\\s*[${HIFENS}]\\s*([0-9]{4})(?![0-9])`);

/**
 * Se o texto traz um link de telefone com número.
 * @param {string} texto
 */
function temLinkComNumero(texto) {
  for (const achado of texto.matchAll(ESQUEMA_DE_TELEFONE)) {
    const depois = texto.slice(achado.index + achado[0].length);
    if (!achado[0].toLowerCase().startsWith('whatsapp.com')) {
      if (NUMERO_NO_COMECO.test(depois.slice(0, 40))) return true;
      continue;
    }
    const endereco = ENDERECO_NO_COMECO.exec(depois)?.[0] ?? '';
    const telefone = endereco.indexOf('phone=');
    if (telefone >= 0 && NUMERO_NO_COMECO.test(endereco.slice(telefone + 'phone='.length)))
      return true;
  }
  return false;
}

// As entidades HTML com nome que formam um telefone ou um e-mail.
const ENTIDADES = new Map([
  ['commat', '@'],
  ['plus', '+'],
  ['period', '.'],
  ['colon', ':'],
  ['lpar', '('],
  ['rpar', ')'],
  ['hyphen', '-'],
  ['dash', '\u2010'],
  ['sol', '/'],
  ['nbsp', '\u00a0'],
  ['amp', '&'],
]);
// Mais as de espaço, invisíveis e de traço com que um CPF se escreve numa página (issue #132).
// Elas valem só numa variante lida pela regra cpf: na linha decodificada que as outras regras
// leem, um invisível colaria o número ao vizinho, e um traço ou uma quebra de linha o
// separaria do resto, e um achado da main sumiria (revisão adversária do PR #140).
const ENTIDADES_DO_CPF = new Map([
  ...ENTIDADES,
  ['tab', '\t'],
  ['newline', '\n'],
  ['ensp', '\u2002'],
  ['emsp', '\u2003'],
  ['emsp13', '\u2004'],
  ['emsp14', '\u2005'],
  ['numsp', '\u2007'],
  ['puncsp', '\u2008'],
  ['thinsp', '\u2009'],
  ['thinspace', '\u2009'],
  ['hairsp', '\u200a'],
  ['verythinspace', '\u200a'],
  ['mediumspace', '\u205f'],
  // Dois caracteres no HTML; aqui um, para valer um espaço como as outras no mesmo bloco.
  ['thickspace', '\u205f'],
  ['zerowidthspace', '\u200b'],
  ['negativeverythinspace', '\u200b'],
  ['negativethinspace', '\u200b'],
  ['negativemediumspace', '\u200b'],
  ['negativethickspace', '\u200b'],
  ['nobreak', '\u2060'],
  ['zwnj', '\u200c'],
  ['zwj', '\u200d'],
  ['shy', '\u00ad'],
  ['lrm', '\u200e'],
  ['rlm', '\u200f'],
  ['af', '\u2061'],
  ['applyfunction', '\u2061'],
  ['it', '\u2062'],
  ['invisibletimes', '\u2062'],
  ['ic', '\u2063'],
  ['invisiblecomma', '\u2063'],
  ['nonbreakingspace', '\u00a0'],
  ['minus', '\u2212'],
  ['ndash', '\u2013'],
  ['mdash', '\u2014'],
  ['horbar', '\u2015'],
]);

/**
 * O texto com as formas codificadas trocadas pelo caractere: %XX, entidades HTML (&#64;,
 * &#x40;, &commat;) e escapes (\u0040, \u{40}, \x40). As regras leem o texto como veio e
 * assim, para um "@" ou um "+" codificado não esconder o dado.
 * @param {string} texto
 */
export function decodificarFormas(texto) {
  return decodificarCom(texto, ENTIDADES);
}

/**
 * decodificarFormas com as entidades com nome dadas.
 * @param {string} texto
 * @param {Map<string, string>} entidades
 */
function decodificarCom(texto, entidades) {
  if (!/[%&\\]/.test(texto)) return texto;
  return texto
    .replace(/(?:%[0-9A-Fa-f]{2})+/g, (trecho) => {
      try {
        return decodeURIComponent(trecho);
      } catch {
        return Buffer.from(trecho.replace(/%/g, ''), 'hex').toString('latin1');
      }
    })
    .replace(/&#(?:[xX]([0-9A-Fa-f]{1,6})|([0-9]{1,7}));?/g, (trecho, hexa, decimal) => {
      const codigo = hexa ? Number.parseInt(hexa, 16) : Number(decimal);
      return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : trecho;
    })
    .replace(/&([a-z][a-z0-9]*);/gi, (trecho, nome) => entidades.get(nome.toLowerCase()) ?? trecho)
    .replace(
      /\\u\{([0-9A-Fa-f]{1,6})\}|\\u([0-9A-Fa-f]{4})|\\x([0-9A-Fa-f]{2})/g,
      (trecho, chaves, u, x) => {
        const codigo = Number.parseInt(chaves ?? u ?? x, 16);
        return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : trecho;
      },
    );
}

/**
 * O texto com as sequências de caracteres isolados juntadas: "T e l e f o n e" vira
 * "Telefone". É o que o pdfjs-dist extrai de um PDF com espaço entre as letras (Tc).
 * @param {string} texto
 */
export function juntarLetras(texto) {
  return texto.replace(/(?<!\S)\S(?: \S)+(?!\S)/g, (trecho) => trecho.replace(/ /g, ''));
}

// O telefone que o currículo pode trazer (issue #166), numa forma fechada: um celular daqui, com
// o DDD, com ou sem o +55 e os parênteses. Junto dos parênteses, o espaço é opcional. O espaço e
// o hífen valem também na forma que não quebra a linha. O DDD tem a forma das outras regras, e
// não a lista dos que existem: os testes usam um que não existe.
// Nas fronteiras, na dúvida o número não é trocado, e as regras o acusam:
// - nada colado que faça parte de outro dado: letra (menos antes do parêntese: "Fone(DD)"), dígito (também de largura inteira),
//   caractere invisível, "@" e o começo ou o fim de uma forma codificada (%XX, entidade, escape);
// - nenhum dígito separado dele só por espaços, um ponto, um hífen ou um traço, nem colado a uma
//   barra ou vírgula: pode ser o resto de um CPF ou de outro telefone, com quem ele dividiria
//   dígitos;
// - nenhum código de outro país antes.
const ESPACO_ACEITO = '[ \\u00a0]';
const COLADO = '\\p{N}\\p{Cf}@\\uff20%&\\\\';
const LIGA_DOIS_NUMEROS = `(?:\\s{0,3}[.${HIFENS}\\uff0d\\uff0e]?\\s{0,3}|\\s?[/\\uff0f,]|[/\\uff0f,]\\s?)`;
const TELEFONE_ACEITO = new RegExp(
  [
    `(?<!(?:[+\\uff0b]|(?<![0-9])00)\\s?[0-9][0-9\\s().,:;|\\]/${HIFENS}]{0,15})`,
    `(?<![${COLADO}+;]|\\p{N}${LIGA_DOIS_NUMEROS})(?:(?<![\\p{L}_])|(?=\\())`,
    `(?:\\+55(?:${ESPACO_ACEITO}{1,3}|(?=\\()))?`,
    `(?:\\([1-9][0-9]\\)${ESPACO_ACEITO}{0,3}|[1-9][0-9]${ESPACO_ACEITO}{1,3})9[0-9]{4}[-\\u2010\\u2011][0-9]{4}`,
    `(?![\\p{L}_${COLADO}]|${LIGA_DOIS_NUMEROS}\\p{N})`,
  ].join(''),
  'gu',
);
/** Como o telefone do currículo pode ser escrito, para as mensagens. */
export const FORMAS_DO_TELEFONE =
  '"(DD) 9NNNN-NNNN", "DD 9NNNN-NNNN", "+55 (DD) 9NNNN-NNNN" ou "+55 DD 9NNNN-NNNN", sem outro número encostado nele';
const NO_LUGAR_DO_TELEFONE = ' aceito ';
// O que sobra com a forma de um celular com o DDD depois da troca, sem olhar as fronteiras: um
// segundo número com uma letra encostada, ou o número com outro dado encostado nele (um CPF).
const SOBRA_DE_TELEFONE = new RegExp(`[1-9][0-9]\\)?\\s{0,3}9[0-9]{4}[${HIFENS}][0-9]{4}`);
// Os achados que podem ser o telefone do currículo.
const REGRAS_DE_TELEFONE = ['telefone-br', 'telefone-e164', 'celular-sem-ddd', 'fixo-sem-ddd'];

/** @param {string} regra */
export function ehRegraDeTelefone(regra) {
  return REGRAS_DE_TELEFONE.includes(regra);
}

/**
 * O texto com cada telefone na forma aceita trocado por uma palavra. O número, só com o DDD e
 * os dígitos, vai para `telefones`: quem chama confere se é um só.
 * @param {string} texto
 * @param {Set<string>} telefones
 */
export function trocarTelefones(texto, telefones) {
  return texto.replace(TELEFONE_ACEITO, (achado) => {
    telefones.add(achado.replace('+55', '').replace(/[^0-9]/g, ''));
    return NO_LUGAR_DO_TELEFONE;
  });
}

/**
 * O texto sem os telefones já aceitos, com espaços e parênteses no meio e com o hífen no lugar
 * dele. Só para a leitura que separa os itens de um PDF com um espaço, que parte um número
 * escrito em dois itens; a que os junta confere a forma.
 * @param {string} texto
 * @param {Set<string>} telefones
 */
function trocarConhecidos(texto, telefones) {
  let trocado = texto;
  for (const telefone of telefones) {
    const metade = (/** @type {string} */ digitos) => digitos.split('').join('[\\s()]{0,6}');
    const numero = `${metade(telefone.slice(0, 7))}\\s{0,6}[-\\u2010\\u2011]\\s{0,6}${metade(telefone.slice(7))}`;
    trocado = trocado.replace(
      new RegExp(`(?<![0-9])${numero}(?![0-9])`, 'g'),
      NO_LUGAR_DO_TELEFONE,
    );
  }
  return trocado;
}

/** @param {string} texto */
export function normalizar(texto) {
  return texto.normalize('NFKC').replace(INVISIVEIS, '').replace(ESPACOS_ESPECIAIS, ' ');
}

/**
 * O valor de um endereço ou atributo com os %XX decodificados, ou ele mesmo.
 * @param {string} valor
 */
export function decodificar(valor) {
  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}

/** @param {string} digitos Onze dígitos. */
function cpfValido(digitos) {
  if (/^([0-9])\1{10}$/.test(digitos)) return false;
  return [9, 10].every((n) => {
    let soma = 0;
    for (let i = 0; i < n; i += 1) soma += Number(digitos[i]) * (n + 1 - i);
    return ((soma * 10) % 11) % 10 === Number(digitos[n]);
  });
}

// O rótulo de um CPF em qualquer lugar da linha, mesmo dentro de uma palavra (titularCpf):
// com ele, a exceção não vale.
const ROTULO_DE_CPF = /c\.?\s?p\.?\s?f|cadastro\s+de\s+pessoas?\s+f[ií]sicas?/i;

export const CPF_EM_HOST_FORA_DA_LISTA =
  'cpf (num link de certificado: o host precisa estar em HOSTS_DE_CERTIFICADO, em scripts/link-de-certificado.mjs, e só entra com a aprovação da pessoa; se o número pode ser um CPF, tire o link)';

/**
 * Os links de certificado escritos assim na linha como veio, sem passar por %XX, entidades,
 * NFKC nem caracteres invisíveis: cada /verify/ seguido de um id que linkDeCertificadoEm
 * aceita na própria linha.
 * @param {string} linha
 * @param {boolean} endereco
 */
function linksNaLinhaComoVeio(linha, endereco) {
  const links = new Set();
  for (let i = linha.indexOf('/verify/'); i >= 0; i = linha.indexOf('/verify/', i + 1)) {
    const link = linkDeCertificadoEm(linha, i + '/verify/'.length, 11, endereco);
    if (link) links.add(link.link);
  }
  return links;
}

// A junção das duas linhas na leitura colada do par (cpfNoParColado): conta como espaço na
// regex e vale qualquer quantidade em espacoIgualNosBlocos, porque o espaço que havia na
// quebra se perdeu. As linhas chegam às regras já separadas, e um \n dentro de uma linha só
// vem de uma quebra codificada (&NewLine;, %0A), que vale o mesmo.
const JUNCAO = '\n';

/**
 * Se os dois pares de dígitos de cada um dos três blocos têm a mesma quantidade de espaço
 * (nada nos dois, ou um espaço, um tab, dois espaços nos dois...), ou se a JUNCAO cai num
 * deles. Os espaços entre dois dígitos de um bloco são só espaços (a regex CPF), e cada um
 * conta um.
 * @param {string} inteiro Um achado da regex CPF.
 */
function espacoIgualNosBlocos(inteiro) {
  const espacos = inteiro.split(/[0-9]/).slice(1, -1);
  return [0, 3, 6].every((par) => {
    const um = espacos[par] ?? '';
    const outro = espacos[par + 1] ?? '';
    return um.length === outro.length || um.includes(JUNCAO) || outro.includes(JUNCAO);
  });
}

/**
 * Classifica o achado de um CPF só de dígitos: 'aceito', quando é o id de um link de
 * certificado de um host da lista; 'host-fora-da-lista', quando é o id de um link de
 * certificado de outro host; null, quando não é um link de certificado.
 * O link precisa estar inteiro, com o mesmo contexto antes e depois, na variante lida e na
 * linha como veio (linksNaLinhaComoVeio): um id que só fica inteiro depois de decodificar
 * acusa. Um id de 11 dígitos tem a forma de um CPF em cerca de 0,9% dos casos (issue #103).
 * A regra telefone-br-certificado (regras-do-piso.mjs) usa o mesmo link
 * (link-de-certificado.mjs), sem o rótulo, a linha como veio nem a opção certificado.
 * Limite conhecido: a linha como veio é conferida sem a posição; o mesmo link escrito de
 * novo de outra forma (codificado) na mesma linha passa, porque o id já está nela em claro.
 * @param {string} texto A variante lida: a linha normalizada, e talvez decodificada.
 * @param {string} cpf Um achado da regex CPF em `texto`.
 * @param {number} indice Onde ele começa em `texto`.
 * @param {() => Set<string>} comoVeio Os links da linha como veio.
 * @param {boolean} endereco Se o texto inteiro é um endereço.
 * @returns {'aceito' | 'host-fora-da-lista' | null}
 */
function classificarLinkDeCertificado(texto, cpf, indice, comoVeio, endereco) {
  if (!/^[0-9]{11}$/.test(cpf)) return null;
  const link = linkDeCertificadoEm(texto, indice, 11, endereco);
  if (!link || !comoVeio().has(link.link)) return null;
  return hostDaLista(link.host) ? 'aceito' : 'host-fora-da-lista';
}

/**
 * A regra acionada por um CPF no texto, ou null. Um CPF fora de um link de certificado
 * ganha de tudo ('cpf'); depois, o id num link de um host fora da lista (a regra diz que o
 * host precisa entrar nela); o id num link de um host da lista não aciona nada.
 * @param {string} linha A linha como veio.
 * @param {string} texto A variante lida.
 * @param {boolean} certificado Se a exceção do link de certificado vale. O rótulo de um CPF
 *   na variante lida também a desliga.
 * @param {boolean} endereco Se o texto inteiro é um endereço.
 */
function cpfNoTexto(linha, texto, certificado, endereco) {
  let regra = null;
  const excecao = certificado && !ROTULO_DE_CPF.test(texto);
  /** @type {Set<string> | undefined} */
  let comoVeio;
  const linksComoVeio = () => (comoVeio ??= linksNaLinhaComoVeio(linha, endereco));
  /** @type {boolean | undefined} */
  let comRotulo;
  for (const achado of texto.matchAll(CPF)) {
    const inteiro = achado[1] ?? '';
    if (/^[0-9]{3}\.[0-9]{3}\.[0-9]{3}[^0-9.\s/][0-9]{2}$/.test(inteiro)) return 'cpf';
    if (!espacoIgualNosBlocos(inteiro) || !cpfValido(inteiro.replace(/[^0-9]/g, ''))) continue;
    // Só de dígitos e espaços, colado a uma letra (um id, um hash), não é um CPF, menos com
    // o rótulo dele na linha (CPF nº, CPF/MF, C.P.F colados). Com um ponto, hífen ou barra
    // entre os dígitos, é a forma de um CPF, e a letra colada não tira (issue #120).
    const colado = /[A-Za-z]/.test(
      `${texto[achado.index - 1] ?? ''}${texto[achado.index + inteiro.length] ?? ''}`,
    );
    const soDigitosEEspacos = !/[^0-9\s]/.test(inteiro);
    if (colado && soDigitosEEspacos && !(comRotulo ??= ROTULO_DE_CPF.test(texto))) continue;
    const link = excecao
      ? classificarLinkDeCertificado(texto, inteiro, achado.index, linksComoVeio, endereco)
      : null;
    if (link === null) return 'cpf';
    if (link === 'host-fora-da-lista') regra = CPF_EM_HOST_FORA_DA_LISTA;
  }
  return regra;
}

/**
 * Se dois números com hífen entre eles formam uma faixa, como "4000-5000 chamados" ou
 * "Portas 3000-3010": o começo redondo (múltiplo de 100), o fim múltiplo de 10 e maior que
 * o começo. Um fixo assim (um em cada 1.700, mais ou menos) passa: é um limite conhecido.
 * @param {string} inicio
 * @param {string} separador
 * @param {string} fim
 */
function ehFaixa(inicio, separador, fim) {
  return (
    separador !== '.' &&
    Number(inicio) % 100 === 0 &&
    Number(fim) % 10 === 0 &&
    Number(fim) > Number(inicio)
  );
}

/** @param {string} texto */
function temFixoSemDdd(texto) {
  return [...texto.matchAll(FIXO_SEM_DDD)].some(
    ([, inicio = '', separador = '', fim = '']) =>
      !ehPeriodo(inicio, fim) && !ehFaixa(inicio, separador, fim),
  );
}

/**
 * @typedef {{ publicado?: boolean, semDdd?: boolean, juntar?: boolean, decodificar?: boolean, certificado?: boolean, endereco?: boolean }} Opcoes
 * - publicado: a linha é texto que o site publica (as páginas, os PDFs e o conteúdo); nele,
 *   qualquer link de telefone acusa, e fora dele só o link com número.
 * - semDdd: aplica as regras do número sem DDD (padrão: sim). Os atributos numéricos de um
 *   desenho SVG ficam sem elas.
 * - juntar: em dadosNasLinhas, confere também cada par de linhas seguidas (padrão: sim).
 * - decodificar: lê também a linha com as formas codificadas trocadas (padrão: sim).
 * - certificado: aceita o id de um link de certificado com a forma de um CPF (padrão: não).
 *   Ligada só onde se lê o texto de um arquivo, de uma página ou de um PDF; nos caminhos,
 *   nos commits e no conteúdo de um data: em base64 (uma forma codificada), não.
 * - endereco: a linha inteira é um endereço (um atributo, a URI de um link de PDF), e o
 *   link de certificado precisa ser ela toda, depois de tab, quebra de linha ou espaço no
 *   máximo (padrão: não).
 */

/**
 * Se há o rótulo de um CPF no texto, depois de normalizado. Num bloco de uma página, o
 * rótulo desliga a exceção do link de certificado também para os atributos dos elementos
 * dele (conferirMarcacao, em dados-pessoais.mjs).
 * @param {string} texto
 */
export function temRotuloDeCpf(texto) {
  return ROTULO_DE_CPF.test(normalizar(texto));
}

/**
 * As regras acionadas por uma linha do arquivo `caminho`, sem o valor. A linha é lida como
 * veio e com as formas codificadas trocadas (decodificarFormas).
 * @param {string} caminho
 * @param {string} linha
 * @param {Opcoes} [opcoes]
 */
export function dadosNaLinha(
  caminho,
  linha,
  {
    publicado = false,
    semDdd = true,
    decodificar = true,
    certificado = false,
    endereco = false,
  } = {},
) {
  const regras = new Set();
  const decodificada = decodificar ? decodificarFormas(linha) : linha;
  for (const variante of decodificada === linha ? [linha] : [linha, decodificada]) {
    const texto = normalizar(variante);
    for (const regra of contatoNaLinha(caminho, texto)) regras.add(regra);
    const cpf = cpfNoTexto(linha, texto, certificado, endereco);
    if (cpf) regras.add(cpf);
    if (semDdd && !caminho.startsWith(FIXTURES)) {
      if (CELULAR_SEM_DDD.test(texto)) regras.add('celular-sem-ddd');
      if (temFixoSemDdd(texto)) regras.add('fixo-sem-ddd');
    }
    if (publicado ? LINK_DE_TELEFONE.test(texto) : temLinkComNumero(texto))
      regras.add('link-de-telefone');
  }
  // O CPF também com as entidades de espaço, invisíveis e de traço trocadas (issue #132).
  const doCpf = decodificar ? decodificarCom(linha, ENTIDADES_DO_CPF) : linha;
  if (doCpf !== decodificada) {
    const cpf = cpfNoTexto(linha, normalizar(doCpf), certificado, endereco);
    if (cpf) regras.add(cpf);
  }
  return [...regras];
}

/**
 * A regra cpf no par de linhas lido colado, para o CPF quebrado no meio de um bloco (issue
 * #132): em cada variante de dadosNaLinha (como veio, decodificada e com ENTIDADES_DO_CPF),
 * já normalizada, sem o espaço do fim da primeira linha (o \r do CRLF também) e sem o
 * recuo da segunda, com a JUNCAO entre elas. Só quando há um dígito dos dois lados da
 * quebra, como no meio de um bloco: colar outras linhas juntaria dois links de certificado
 * num endereço só. O link como veio é o do par lido com um espaço, e um link quebrado no
 * meio do id não vale como link de certificado.
 * @param {string} primeira
 * @param {string} segunda
 * @param {Opcoes} [opcoes]
 */
function cpfNoParColado(
  primeira,
  segunda,
  { decodificar = true, certificado = false, endereco = false } = {},
) {
  /** @type {Array<(texto: string) => string>} */
  const formas = [(texto) => texto];
  if (decodificar)
    formas.push(decodificarFormas, (texto) => decodificarCom(texto, ENTIDADES_DO_CPF));
  const coladas = new Set();
  for (const forma of formas) {
    const fim = normalizar(forma(primeira)).trimEnd();
    const comeco = normalizar(forma(segunda)).trimStart();
    if (/[0-9]$/.test(fim) && /^[0-9]/.test(comeco)) coladas.add(`${fim}${JUNCAO}${comeco}`);
  }
  const regras = new Set();
  for (const texto of coladas) {
    const cpf = cpfNoTexto(`${primeira} ${segunda}`, texto, certificado, endereco);
    if (cpf) regras.add(cpf);
  }
  return [...regras];
}

/**
 * As regras acionadas por cada linha e por cada par de linhas seguidas, para um número
 * quebrado em duas linhas. O par não atravessa uma linha em branco (um parágrafo), nem vale
 * quando a segunda linha começa com dois anos: "Java 21" e "2023 - 2024" juntos têm a forma
 * de um fixo com DDD.
 * Limite conhecido: um fixo cujas metades parecem dois anos, quebrado depois do DDD.
 * @param {string} caminho
 * @param {string[]} linhas
 * @param {Opcoes} [opcoes]
 * @returns {Array<{ indice: number, regra: string }>}
 */
export function dadosNasLinhas(caminho, linhas, opcoes = {}) {
  /** @param {string} linha */
  const regrasDe = (linha) => dadosNaLinha(caminho, linha, opcoes);
  const sozinhas = linhas.map((linha) => (linha.trim() ? regrasDe(linha) : []));
  const achados = sozinhas.flatMap((regras, indice) => regras.map((regra) => ({ indice, regra })));
  if (opcoes.juntar === false) return achados;
  for (let atual = 0; atual + 1 < linhas.length; atual += 1) {
    const seguinte = atual + 1;
    if (!linhas[atual]?.trim() || !linhas[seguinte]?.trim()) continue;
    const [, inicio = '', fim = ''] = ANOS_NO_COMECO.exec(normalizar(linhas[seguinte] ?? '')) ?? [];
    if (ehPeriodo(inicio, fim)) continue;
    const jaAchadas = new Set([...(sozinhas[atual] ?? []), ...(sozinhas[seguinte] ?? [])]);
    const juntas = regrasDe(`${linhas[atual]} ${linhas[seguinte]}`);
    const coladas = cpfNoParColado(linhas[atual] ?? '', linhas[seguinte] ?? '', opcoes);
    for (const regra of new Set([...juntas, ...coladas]))
      if (!jaAchadas.has(regra)) achados.push({ indice: atual, regra });
  }
  return achados;
}

/**
 * As regras acionadas no texto de um currículo, que pode trazer o telefone aceito (issue #166).
 * As de telefone leem o texto sem ele, e nada com a forma dele pode sobrar. As outras (CPF,
 * e-mail, link) leem também o texto como veio: um CPF ou um e-mail pode dividir dígitos com o
 * número, e sem ele ficaria pela metade.
 * @param {string} caminho
 * @param {string[]} linhas
 * @param {Set<string>} telefones Recebe cada telefone aceito.
 * @param {Opcoes & { separada?: boolean }} [opcoes] separada: a leitura que separa os itens do
 *   PDF, depois das que os juntam (trocarConhecidos).
 */
export function dadosNoCurriculo(caminho, linhas, telefones, { separada = false, ...opcoes } = {}) {
  const semTelefone = linhas.map((linha) => {
    const resto = trocarTelefones(linha, telefones);
    return separada ? trocarConhecidos(resto, telefones) : resto;
  });
  return [
    ...dadosNasLinhas(caminho, linhas, opcoes).filter(({ regra }) => !ehRegraDeTelefone(regra)),
    ...dadosNasLinhas(caminho, semTelefone, opcoes),
    ...semTelefone.flatMap((linha, indice) =>
      SOBRA_DE_TELEFONE.test(normalizar(linha)) ? [{ indice, regra: 'telefone-br' }] : [],
    ),
  ];
}

/**
 * O caminho com cada parte que traz um dado trocada por "***". Se o dado atravessa a "/" e
 * nenhuma parte sozinha o traz, fica só a primeira pasta.
 * @param {string} caminho
 */
export function mascarar(caminho) {
  const partes = caminho.split('/');
  const mascaradas = partes.map((parte) => (dadosNaLinha(caminho, parte).length ? '***' : parte));
  return mascaradas.includes('***') ? mascaradas.join('/') : `${partes[0]}/***`;
}

/**
 * Um caminho numa mensagem de erro: mascarado, se traz um dado pessoal. Com oito dígitos ou mais,
 * que as regras não acusam colados a uma letra (cvNNNNNNNN.pdf), sai toda parte com dígito.
 * @param {string} caminho
 */
export function caminhoParaMostrar(caminho) {
  const semDado = dadosNaLinha(caminho, caminho).length > 0 ? mascarar(caminho) : caminho;
  if ((caminho.match(/\p{N}/gu) ?? []).length < 8) return semDado;
  return semDado
    .split('/')
    .map((parte) => (/\p{N}/u.test(parte) ? '***' : parte))
    .join('/');
}
