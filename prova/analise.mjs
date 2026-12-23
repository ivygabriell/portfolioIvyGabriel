// Das linhas do tempo: em quantas execuções uma letra foi pedida, chegou ou mudou a altura depois de prontas.
import { readFileSync } from 'node:fs';
const c = { n: 0, loadAntesDaChegada: 0, letraPedidaDepoisDoLoad: 0, pedeDepoisDePronta: 0, chegaDepoisDePronta: 0, naoCarregadaEmPronta: 0, alturaDepoisDePronta: 0, chegadaDepoisDePronta: 0, falhas: 0 };
for (const l of readFileSync(process.argv[2], 'utf8').split('\n')) {
  if (!l.startsWith('LINHA|')) continue;
  const [, status, projeto, ...r] = l.split('|');
  const d = JSON.parse(r.join('|'));
  const i = (n) => d.L.findIndex((e) => e[1] === n);
  const p = i('pronta');
  const depois = p < 0 ? [] : d.L.slice(p + 1);
  c.n++;
  if (i('load') < i('foco')) c.loadAntesDaChegada++;
  if (i('pede') > i('load')) c.letraPedidaDepoisDoLoad++;
  const pede = depois.some((e) => e[1] === 'pede'), altura = depois.some((e) => e[1] === 'altura' && e[4] !== 96);
  if (pede) c.pedeDepoisDePronta++;
  if (p < 0 || d.L[p][3] !== 'llll') c.naoCarregadaEmPronta++;
  if (depois.some((e) => e[1] === 'fontes' && e[0] - d.L[p][0] > 2)) c.chegaDepoisDePronta++;
  if (altura) c.alturaDepoisDePronta++;
  if (i('foco') > p) c.chegadaDepoisDePronta++;
  if (status !== 'passed') c.falhas++;
  if (status !== 'passed' || pede || c.n <= 2) console.log(`EXEMPLO|${status}|${projeto}|${JSON.stringify(d)}`.slice(0, 1500));
}
console.log('ANALISE|' + JSON.stringify(c));
