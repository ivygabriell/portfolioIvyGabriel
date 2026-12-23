// Ponto de entrada do navegador: hidrata só as ilhas, e não a página inteira.
// https://react.dev/reference/react-dom/client/hydrateRoot
import { createRoot, hydrateRoot } from 'react-dom/client';
import { CopiarEmail, type PropriedadesDoCopiarEmail } from './CopiarEmail';
import { Menu, type PropriedadesDoMenu } from './Menu';

// As propriedades vêm do HTML gerado (LugarDoMenu.tsx): a hidratação pede as mesmas do build.
for (const lugar of document.querySelectorAll<HTMLElement>('[data-ilha="menu"]')) {
  const menu = JSON.parse(lugar.dataset.propriedades ?? '') as PropriedadesDoMenu;
  hydrateRoot(
    lugar,
    <Menu
      rotulo={menu.rotulo}
      abrir={menu.abrir}
      fechar={menu.fechar}
      itens={menu.itens}
      curriculo={menu.curriculo}
    />,
  );
}

// O lugar vem vazio, porque sem JavaScript o botão não existe: a ilha monta do zero, sem hidratar.
for (const lugar of document.querySelectorAll<HTMLElement>('[data-ilha="copiar-email"]')) {
  const textos = JSON.parse(lugar.dataset.propriedades ?? '') as PropriedadesDoCopiarEmail;
  createRoot(lugar).render(
    <CopiarEmail copiar={textos.copiar} copiado={textos.copiado} naoCopiado={textos.naoCopiado} />,
  );
}

// Só depois da carga a rolagem fica suave (base.css): quem chega por um link com âncora já
// encontra a página na seção, em vez de ver tudo passar.
addEventListener('load', () => {
  document.documentElement.dataset.carregada = '';
});
