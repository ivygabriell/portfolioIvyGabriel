// A "rede de fora" dos testes de tela: um proxy local que recebe todo pedido do navegador
// que não é do site, registra o endereço e responde com uma página fixa (HTTP) ou recusa o
// túnel com 502 (HTTPS), sem sair da máquina. O route do
// Playwright não pega o destino de um redirecionamento (issue #54); o proxy pega, porque é
// a rede do próprio navegador. Os três motores aceitam o proxy por contexto:
// https://playwright.dev/docs/api/class-browser#browser-new-context-option-proxy
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface RedeDeFora {
  /** O endereço do proxy, como http://127.0.0.1:porta. */
  endereco: string;
  /** Cada pedido que chegou: a URL inteira, ou "CONNECT host:porta" no HTTPS. */
  pedidos: string[];
  fechar: () => Promise<void>;
}

export async function abrirRedeDeFora(): Promise<RedeDeFora> {
  const pedidos: string[] = [];
  const servidor = createServer((pedido, resposta) => {
    pedidos.push(pedido.url ?? '(sem endereço)');
    // Uma página fixa, e não um erro: um 4xx ou 5xx iria ao console, e a guarda o acusaria
    // antes de o teste afirmar o registro. Ela vem com a CSP, como todo documento de topo que a
    // guarda aceita. O ícone vazio em data: evita que o Firefox peça o /favicon.ico, que a CSP
    // bloquearia (uma violação) e que chegaria aqui como outro pedido. O HTTPS continua recusado
    // no CONNECT.
    resposta
      .writeHead(200, {
        'content-type': 'text/html',
        'content-security-policy': "default-src 'none'; img-src data:",
      })
      .end('<!doctype html><title>fora do site</title><link rel="icon" href="data:,">');
  });
  servidor.on('connect', (pedido, socket) => {
    pedidos.push(`CONNECT ${pedido.url ?? '(sem endereço)'}`);
    socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
  });
  await new Promise<void>((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  const { port } = servidor.address() as AddressInfo;
  return {
    endereco: `http://127.0.0.1:${port}`,
    pedidos,
    fechar: () => fecharServidor(servidor),
  };
}

// Fecha uma vez só: o teste do erro da ferramenta fecha a rede antes do fim.
function fecharServidor(servidor: Server): Promise<void> {
  if (!servidor.listening) return Promise.resolve();
  return new Promise<void>((pronto, falhar) => {
    servidor.closeAllConnections();
    servidor.close((erro) => (erro ? falhar(erro) : pronto()));
  });
}

/** A configuração do proxy: tudo vai à rede de fora, menos o próprio site. */
export function proxyPara(rede: RedeDeFora, site: string) {
  return { server: rede.endereco, bypass: new URL(site).hostname };
}

/**
 * Para os controles: um site local que responde a qualquer caminho com um 302 para o
 * destino, como faria um redirecionamento aberto. O route do WebKit não responde com 3xx.
 */
export interface SiteQueSai {
  /** O endereço do site, como http://127.0.0.1:porta. */
  endereco: string;
  /** O caminho de cada pedido que o site respondeu com o 302. */
  redirecionados: string[];
  fechar: () => Promise<void>;
}

export async function abrirSiteQueSai(destino: string): Promise<SiteQueSai> {
  const redirecionados: string[] = [];
  const servidor = createServer((pedido, resposta) => {
    resposta.writeHead(302, { location: destino }).end();
    redirecionados.push(pedido.url ?? '(sem endereço)');
  });
  await new Promise<void>((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  const { port } = servidor.address() as AddressInfo;
  return {
    endereco: `http://127.0.0.1:${port}`,
    redirecionados,
    fechar: () => fecharServidor(servidor),
  };
}
