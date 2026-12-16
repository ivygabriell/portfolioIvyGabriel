import { createRoot } from 'react-dom/client';
import { PaginaProvisoria } from './PaginaProvisoria';

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('O index.html não tem o elemento #raiz.');
createRoot(raiz).render(<PaginaProvisoria />);
