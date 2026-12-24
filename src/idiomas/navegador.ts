// Ponto de entrada do navegador para o idioma (R-02), sem React: na raiz, leva ao idioma do
// navegador; nas outras páginas, faz o link do outro idioma levar à mesma seção. Sem
// JavaScript, os links do HTML continuam funcionando: a raiz mostra os dois idiomas, e o
// link leva ao início do outro.
import { comASecao, idiomaDoNavegador } from './escolher';
import { INICIO } from './textos';

/** O que o script usa da janela: injetado, para o teste trocar a navegação de verdade. */
export interface Janela {
  readonly navigator: { readonly languages: readonly string[] };
  readonly location: { hash: string; replace: (destino: string) => void };
  addEventListener: (tipo: 'hashchange', ouvinte: () => void) => void;
}

export function iniciar(documento: Document, janela: Janela): void {
  if (documento.querySelector('[data-escolher-idioma]')) {
    const idioma = idiomaDoNavegador(janela.navigator.languages);
    if (idioma) janela.location.replace(INICIO[idioma]);
    // Só a raiz que fica pede as fontes (fontes.css): o salto cancelaria os pedidos.
    else documento.documentElement.dataset.parada = '';
    return;
  }

  const links = [...documento.querySelectorAll<HTMLAnchorElement>('a[data-trocar-idioma]')];
  const acompanhar = () => {
    for (const link of links)
      link.setAttribute('href', comASecao(link.getAttribute('href') ?? '', janela.location.hash));
  };
  acompanhar();
  janela.addEventListener('hashchange', acompanhar);
}

iniciar(document, window);
