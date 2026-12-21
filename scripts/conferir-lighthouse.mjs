#!/usr/bin/env node
// Confere se as medições do Lighthouse CI valem (CONSTRAINTS.md, "Acessibilidade e
// desempenho"). Os limites são afirmados pelo "lhci assert"; este script garante que ele
// mediu o que devia, porque ele passa com zero relatórios. Mudar este arquivo para uma meta
// passar vale como mudar o CONSTRAINTS.md.
//
// Uso: npm run lhci, com as mesmas variáveis do build que gerou o dist/. No CI, este script
// e o lighthouserc.mjs rodam da cópia feita antes do código do PR.
// Código 0: as medições valem, e a saída traz os números. Código 2: não valem.
//
// - Três medições de /, de /pt/ e de /en/, e nenhuma de outra página, no perfil de celular.
// - O script do site carregou, comprimido. Na produção, o da medição também: código 200 e
//   tamanho acima de zero. Na prévia, nenhum script de fora do site.
// - A soma dos scripts que carregaram é a que o Lighthouse comparou com os 100 KB.
// - Os números mostrados são os da medição que o "lhci assert" afirmou (median-run): a
//   representativa de cada endereço, escolhida pela mesma função do lhci.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { lerAmbiente } from './ambiente.mjs';
import { mensagem } from './apoio.mjs';
import { SCRIPT_DA_MEDICAO } from './conferir-medicao.mjs';

const PASTA = '.lighthouseci';
// As do lighthouserc.mjs. A raiz salta para o idioma do navegador (R-02) e não é medida: uma
// medição dela é "página inesperada".
const PAGINAS = ['/pt/', '/en/'];
const MEDICOES_POR_PAGINA = 3;
// Abaixo disto, os cabeçalhos da resposta podem pesar mais que o que a compressão economiza,
// e um script comprimido chega com mais bytes que o arquivo. O tamanho medido conta os
// cabeçalhos, então um script pequeno sem compressão não esconde nada do limite.
const MENOR_COMPRIMIVEL = 4096;

// A função que o "lhci assert" usa para escolher a medição de cada endereço, do projeto (a
// pasta atual), porque no CI este script roda de uma cópia fora do repositório.
const { computeRepresentativeRuns } = createRequire(join(process.cwd(), 'package.json'))(
  '@lhci/utils/src/representative-runs.js',
);

/**
 * @typedef {{ url: string, statusCode: number, transferSize: number, resourceSize: number, resourceType: string }} Pedido
 * @typedef {{
 *   requestedUrl: string,
 *   finalDisplayedUrl: string,
 *   runtimeError?: { message: string },
 *   configSettings: { formFactor: string, throttlingMethod: string },
 *   audits: Record<string, {
 *     numericValue?: number,
 *     details?: { items?: Array<Record<string, unknown>> },
 *   } | undefined>,
 * }} Relatorio
 */

/** @returns {Relatorio[]} */
function lerRelatorios() {
  return readdirSync(PASTA)
    .filter((arquivo) => /^lhr-.+\.json$/.test(arquivo))
    .map((arquivo) => {
      const relatorio = JSON.parse(readFileSync(join(PASTA, arquivo), 'utf8'));
      if (!relatorio.requestedUrl || !relatorio.audits || !relatorio.configSettings)
        throw new Error(`${arquivo} não é um relatório do Lighthouse.`);
      return relatorio;
    });
}

/** @param {string} url */
function caminhoDe(url) {
  return new URL(url).pathname;
}

/**
 * @param {Relatorio} relatorio
 * @param {string} auditoria
 * @returns {Array<Record<string, unknown>>}
 */
function itensDe(relatorio, auditoria) {
  return relatorio.audits[auditoria]?.details?.items ?? [];
}

/**
 * Os scripts que a página pediu.
 * @param {Relatorio} relatorio
 */
function scriptsDe(relatorio) {
  return /** @type {Pedido[]} */ (itensDe(relatorio, 'network-requests')).filter(
    ({ resourceType }) => resourceType === 'Script',
  );
}

/** @param {Pedido[]} scripts */
function somar(scripts) {
  return scripts.reduce((soma, { transferSize }) => soma + transferSize, 0);
}

/**
 * O que faz uma medição não valer.
 * @param {Relatorio} relatorio
 * @param {import('./ambiente.mjs').Ambiente} ambiente
 */
function problemasDe(relatorio, ambiente) {
  const { requestedUrl, finalDisplayedUrl, runtimeError, configSettings } = relatorio;
  const { formFactor, throttlingMethod } = configSettings;
  /** @type {string[]} */
  const problemas = [];
  if (runtimeError) problemas.push(`o Lighthouse não terminou: ${runtimeError.message}`);
  if (finalDisplayedUrl !== requestedUrl)
    problemas.push(`a página terminou em ${caminhoDe(finalDisplayedUrl)}`);
  if (formFactor !== 'mobile' || throttlingMethod !== 'simulate')
    problemas.push(`medido com o perfil ${formFactor} e a rede ${throttlingMethod}`);

  const scripts = scriptsDe(relatorio);
  const { origin } = new URL(requestedUrl);
  const doSite = scripts.filter(({ url }) => new URL(url).origin === origin);
  const deFora = scripts.filter(({ url }) => new URL(url).origin !== origin);
  if (doSite.length === 0) problemas.push('nenhum script do site carregou');
  if (ambiente === 'producao' && !deFora.some(({ url }) => url === SCRIPT_DA_MEDICAO))
    problemas.push('sem o script da medição');

  for (const { url, statusCode, transferSize, resourceSize } of scripts) {
    if (statusCode !== 200) problemas.push(`${url} não carregou (código ${statusCode})`);
    else if (!(transferSize > 0)) problemas.push(`${url} veio com zero bytes`);
    else if (transferSize >= resourceSize && resourceSize >= MENOR_COMPRIMIVEL)
      problemas.push(`${url} veio sem compressão`);
  }
  for (const { url } of deFora)
    if (ambiente !== 'producao' || url !== SCRIPT_DA_MEDICAO)
      problemas.push(`script de fora do site: ${url}`);

  const comparada = itensDe(relatorio, 'resource-summary').find(
    ({ resourceType }) => resourceType === 'script',
  )?.transferSize;
  if (comparada !== somar(scripts))
    problemas.push(`a soma dos scripts é ${somar(scripts)}, e o Lighthouse comparou ${comparada}`);
  return problemas;
}

/**
 * Os números da medição que o "lhci assert" afirmou para o endereço.
 * @param {string} pagina
 * @param {Relatorio[]} relatorios
 */
function resumo(pagina, relatorios) {
  /** @type {[Relatorio]} */
  const [representativa] = computeRepresentativeRuns([
    relatorios.map((relatorio) => [relatorio, relatorio]),
  ]);
  /** @param {string} auditoria */
  const valor = (auditoria) => representativa.audits[auditoria]?.numericValue ?? Number.NaN;
  const total = itensDe(representativa, 'resource-summary').find(
    ({ resourceType }) => resourceType === 'total',
  )?.transferSize;
  return [
    `  ${pagina}`,
    `LCP ${Math.round(valor('largest-contentful-paint'))} ms`,
    `CLS ${valor('cumulative-layout-shift').toFixed(3)}`,
    `TBT ${Math.round(valor('total-blocking-time'))} ms`,
    `JavaScript ${somar(scriptsDe(representativa))} bytes`,
    `página ${Number(total)} bytes`,
  ].join(' · ');
}

try {
  const { ambiente } = lerAmbiente(process.env);
  const relatorios = lerRelatorios();
  const contagem = PAGINAS.map((pagina) => ({
    pagina,
    doEndereco: relatorios.filter(({ requestedUrl }) => caminhoDe(requestedUrl) === pagina),
  }));
  const problemas = [
    ...contagem
      .filter(({ doEndereco }) => doEndereco.length !== MEDICOES_POR_PAGINA)
      .map(
        ({ pagina, doEndereco }) =>
          `esperava ${MEDICOES_POR_PAGINA} medições de ${pagina} e veio ${doEndereco.length}`,
      ),
    ...relatorios
      .map(({ requestedUrl }) => caminhoDe(requestedUrl))
      .filter((caminho) => !PAGINAS.includes(caminho))
      .map((caminho) => `página inesperada: ${caminho}`),
    ...relatorios.flatMap((relatorio) =>
      problemasDe(relatorio, ambiente).map(
        (problema) => `${caminhoDe(relatorio.requestedUrl)}: ${problema}`,
      ),
    ),
  ];
  if (problemas.length > 0)
    throw new Error(`as medições não valem:\n${problemas.map((p) => `  ${p}`).join('\n')}`);
  console.log(
    `Lighthouse conferido (AMBIENTE=${ambiente}), a medição representativa de ${MEDICOES_POR_PAGINA}:\n${contagem
      .map(({ pagina, doEndereco }) => resumo(pagina, doEndereco))
      .join('\n')}`,
  );
} catch (erro) {
  console.error(`Lighthouse: não deu para conferir, ${mensagem(erro)}`);
  process.exitCode = 2;
}
