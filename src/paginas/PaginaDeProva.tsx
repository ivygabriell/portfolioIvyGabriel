// Página mínima que prova a geração, os cabeçalhos e a ilha. Sem estilo e sem texto real:
// as páginas do site entram a partir da T08.
import { IlhaDeProva } from '../ilhas/IlhaDeProva';
import { DadosEstruturados } from './DadosEstruturados';
import { ScriptDaMedicao } from './ScriptDaMedicao';

interface Propriedades {
  idioma: 'pt-BR' | 'en';
  titulo: string;
  estilos: string;
  siteUrl: string;
  token: string | null;
}

export function PaginaDeProva({ idioma, titulo, estilos, siteUrl, token }: Propriedades) {
  return (
    <html lang={idioma}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{titulo}</title>
        <link rel="stylesheet" href={estilos} />
        <DadosEstruturados
          dados={{
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: titulo,
            url: siteUrl,
          }}
        />
      </head>
      <body>
        <main>
          <h1>{titulo}</h1>
          <div data-ilha="prova">
            <IlhaDeProva />
          </div>
        </main>
        {token && <ScriptDaMedicao token={token} />}
      </body>
    </html>
  );
}
