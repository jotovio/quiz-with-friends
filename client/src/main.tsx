import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import './realtime/clock';
import './features/board/boardStore';
import './styles.css';
import { lastTheme } from './features/themes/theme';

// O último tema usado já vale desde o primeiro desenho da página (sem piscar o caderno).
document.documentElement.dataset.theme = lastTheme();

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root não encontrado.');

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
