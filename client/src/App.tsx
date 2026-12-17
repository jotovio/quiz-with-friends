import { Route, Routes } from 'react-router-dom';
import { ComingSoon } from './pages/ComingSoon';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/criar" element={<ComingSoon title="Criar uma sala" stage={4} />} />
      <Route path="/entrar/:code" element={<ComingSoon title="Entrar na sala" stage={3} />} />
      <Route path="/host" element={<ComingSoon title="Console do administrador" stage={5} />} />
      <Route path="/tela" element={<ComingSoon title="Tela da TV" stage={5} />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
