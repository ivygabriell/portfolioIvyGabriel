// Lighthouse CI (CONSTRAINTS.md, "Carregamento", "Estabilidade", "Resposta" e "JavaScript na
// abertura"): perfil de celular, três medições de /pt/ e de /en/, no dist/ servido pelo
// wrangler dev. Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
// O scripts/conferir-lighthouse.mjs confere depois se as medições valem, porque o
// "lhci assert" passa quando não há nenhuma.
// Referência: https://googlechrome.github.io/lighthouse-ci/docs/configuration.html

const SERVIDOR = 'http://127.0.0.1:8917';

/** @param {number} limite */
function ate(limite) {
  return ['error', { maxNumericValue: limite, aggregationMethod: 'median-run' }];
}

export default {
  ci: {
    collect: {
      // Com a porta ocupada, o wrangler sai com erro e a coleta para: nunca mede outro site.
      startServerCommand: 'npm run servir -- --ip 127.0.0.1 --port 8917 --inspector-port 0',
      startServerReadyPattern: 'Ready on',
      startServerReadyTimeout: 30_000,
      url: [`${SERVIDOR}/pt/`, `${SERVIDOR}/en/`],
      numberOfRuns: 3,
      settings: {
        formFactor: 'mobile',
        throttlingMethod: 'simulate',
        onlyCategories: ['performance'],
        // O script da medição carrega e conta no limite, mas o envio dele não sai daqui.
        blockedUrlPatterns: ['https://cloudflareinsights.com/*'],
      },
    },
    assert: {
      assertions: {
        'largest-contentful-paint': ate(2500),
        'cumulative-layout-shift': ate(0.1),
        'total-blocking-time': ate(200),
        // Bytes que passaram pela rede, já comprimidos: 100 KB são 102.400 bytes.
        'resource-summary:script:size': ate(102_400),
      },
    },
  },
};
