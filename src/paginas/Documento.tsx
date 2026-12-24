// O <html> comum a todas as páginas (Composição): o cabeçalho do documento, o estilo e a
// medição. Cada página põe dentro dele o próprio corpo e o que diz aos buscadores.
import type { ReactNode } from 'react';
import { ScriptDaMedicao } from './ScriptDaMedicao';

interface Propriedades {
  lang: 'pt-BR' | 'en';
  titulo: string;
  /** A prévia do link e os dados estruturados, nas páginas que têm (R-07). */
  cabeca?: ReactNode;
  estilos: string;
  token: string | null;
  /** Só a página não encontrada fica fora dos buscadores (R-30). */
  foraDosBuscadores?: boolean;
  children: ReactNode;
}

export function Documento({
  lang,
  titulo,
  cabeca,
  estilos,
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
        {cabeca}
      </head>
      <body>
        {children}
        {token && <ScriptDaMedicao token={token} />}
      </body>
    </html>
  );
}
