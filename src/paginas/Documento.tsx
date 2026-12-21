// O <html> comum a todas as páginas (Composição): o cabeçalho do documento, o estilo, os
// dados estruturados e a medição. Cada página põe o próprio corpo dentro dele.
import type { ReactNode } from 'react';
import { DadosEstruturados } from './DadosEstruturados';
import { ScriptDaMedicao } from './ScriptDaMedicao';

interface Propriedades {
  lang: 'pt-BR' | 'en';
  titulo: string;
  nome: string;
  estilos: string;
  siteUrl: string;
  token: string | null;
  /** Só a página não encontrada fica fora dos buscadores (R-30). */
  foraDosBuscadores?: boolean;
  children: ReactNode;
}

export function Documento({
  lang,
  titulo,
  nome,
  estilos,
  siteUrl,
  token,
  foraDosBuscadores = false,
  children,
}: Propriedades) {
  return (
    <html lang={lang}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {foraDosBuscadores && <meta name="robots" content="noindex" />}
        <title>{titulo}</title>
        <link rel="stylesheet" href={estilos} />
        <DadosEstruturados
          dados={{ '@context': 'https://schema.org', '@type': 'WebSite', name: nome, url: siteUrl }}
        />
      </head>
      <body>
        {children}
        {token && <ScriptDaMedicao token={token} />}
      </body>
    </html>
  );
}
