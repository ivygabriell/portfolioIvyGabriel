// Ponto de entrada do navegador: hidrata só as ilhas, e não a página inteira.
// https://react.dev/reference/react-dom/client/hydrateRoot
import { hydrateRoot } from 'react-dom/client';
import { Menu, type PropriedadesDoMenu } from './Menu';

// As propriedades vêm do HTML gerado (LugarDoMenu.tsx): a hidratação pede as mesmas do build.
for (const lugar of document.querySelectorAll<HTMLElement>('[data-ilha="menu"]')) {
  const menu = JSON.parse(lugar.dataset.propriedades ?? '') as PropriedadesDoMenu;
  hydrateRoot(
    lugar,
    <Menu rotulo={menu.rotulo} abrir={menu.abrir} fechar={menu.fechar} itens={menu.itens} />,
  );
}
