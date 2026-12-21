// Lighthouse CI (CONSTRAINTS.md, "Carregamento", "Estabilidade", "Resposta" e "JavaScript na
// abertura"): perfil de celular, três medições de /pt/ e de /en/, no dist/ servido
// pelo wrangler dev. Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
// O scripts/conferir-lighthouse.mjs confere depois se as medições valem, porque o
// "lhci assert" passa quando não há nenhuma.
// Referência: https://googlechrome.github.io/lighthouse-ci/docs/configuration.html
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

// Uma porta livre, para duas cópias do projeto medirem ao mesmo tempo, ou a de
// PORTA_DO_LIGHTHOUSE. O lhci lê este arquivo com require(), que não espera uma promessa:
// por isso a porta vem de outro processo.
function porta() {
  const pedida = process.env.PORTA_DO_LIGHTHOUSE;
  if (pedida) {
    if (!/^[1-9][0-9]{3,4}$/.test(pedida) || Number(pedida) > 65_535)
      throw new Error(`PORTA_DO_LIGHTHOUSE="${pedida}" não é uma porta.`);
    return Number(pedida);
  }
  return Number(
    execFileSync(process.execPath, [
      '-e',
      "const s = require('node:net').createServer().listen(0, '127.0.0.1', () => { console.log(s.address().port); s.close(); });",
    ]).toString(),
  );
}

const PORTA = porta();
// O scripts/servidor-do-lighthouse.mjs, ao lado deste arquivo na cópia dos verificadores do
// CI, ou em scripts/ no repositório.
const AO_LADO = fileURLToPath(new URL('servidor-do-lighthouse.mjs', import.meta.url));
const NO_REPOSITORIO = fileURLToPath(
  new URL('scripts/servidor-do-lighthouse.mjs', import.meta.url),
);
const SERVIDOR_DA_COLETA = existsSync(AO_LADO) ? AO_LADO : NO_REPOSITORIO;
const SERVIDOR = `http://127.0.0.1:${PORTA}`;

/** @param {number} limite */
function ate(limite) {
  return ['error', { maxNumericValue: limite, aggregationMethod: 'median-run' }];
}

export default {
  ci: {
    collect: {
      // O npm run servir, que só deixa medir depois do "Ready on". Com a porta ocupada, o
      // wrangler sai com erro e a coleta para: nunca mede outro site.
      startServerCommand: `"${process.execPath}" "${SERVIDOR_DA_COLETA}" ${PORTA}`,
      startServerReadyPattern: 'Ready on',
      startServerReadyTimeout: 30_000,
      // A raiz não: ela salta para o idioma do navegador (R-02), e a medição terminaria em
      // /en/. Ela fica com os testes de tela (axe, rastro e CSP).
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
