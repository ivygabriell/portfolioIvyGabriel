// Conta as execuções e as falhas de cada caso, pelo JSON do Playwright.
import { readFileSync } from 'node:fs';
const dados = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const casos = new Map();
const visitar = (suite, caminho) => {
  for (const s of suite.suites ?? []) visitar(s, [...caminho, s.title]);
  for (const spec of suite.specs ?? [])
    for (const t of spec.tests)
      for (const r of t.results) {
        const nome = [...caminho.slice(1), spec.title].join(' › ');
        const c = casos.get(nome) ?? { n: 0, falhas: new Map() };
        c.n += 1;
        if (r.status !== 'passed') {
          const m = (r.errors ?? [])
            .map((e) => (e.message ?? '').replace(/\u001b\[[0-9;]*m/g, '').replace(/127\.0\.0\.1:\d+/g, 'SITE').split('\n').slice(0, 5).join(' | '))
            .join(' ## ');
          const chave = `${t.projectName}: ${m}`.slice(0, 700);
          c.falhas.set(chave, (c.falhas.get(chave) ?? 0) + 1);
        }
        casos.set(nome, c);
      }
};
for (const s of dados.suites) visitar(s, [s.title]);
let total = 0, ruins = 0;
for (const [nome, { n, falhas }] of casos) {
  const f = [...falhas.values()].reduce((a, b) => a + b, 0);
  total += n; ruins += f;
  console.log(`RESUMO|${n}|${f}|${nome}`);
  for (const [m, q] of falhas) console.log(`FALHA|${q}|${nome}|${m}`);
}
console.log(`TOTAL|${total}|${ruins}`);
if (total === 0) process.exit(1);
// O intervalo entre a carga e a marca, por projeto (#208).
const medidas = new Map();
const lerSaida = (suite) => {
  for (const s of suite.suites ?? []) lerSaida(s);
  for (const spec of suite.specs ?? [])
    for (const t of spec.tests)
      for (const r of t.results)
        for (const o of r.stdout ?? [])
          for (const l of (o.text ?? '').split('\n'))
            if (l.startsWith('INTERVALO|')) {
              const [, p, ms, ja] = l.split('|');
              medidas.set(p, [...(medidas.get(p) ?? []), [Number(ms), ja]]);
            }
};
for (const s of dados.suites) lerSaida(s);
for (const [p, m] of medidas) {
  const v = m.map(([ms]) => ms).sort((a, b) => a - b);
  console.log(`INTERVALO|${p}|n ${v.length}|mediana ${v[v.length >> 1]} ms|p95 ${v[Math.floor(v.length * 0.95)]} ms|máx ${v.at(-1)} ms|leituras auto ${m.filter(([, j]) => j !== 'smooth').length}`);
}
