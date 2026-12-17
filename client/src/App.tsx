import { Route, Routes } from 'react-router-dom';
import { CreateRoom } from './pages/CreateRoom';
import { Display } from './pages/Display';
import { Home } from './pages/Home';
import { HostConsole } from './pages/HostConsole';
import { JoinRoom } from './pages/JoinRoom';
import { NotFound } from './pages/NotFound';
import { PlayerRoom } from './pages/PlayerRoom';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/criar" element={<CreateRoom />} />
      <Route path="/host" element={<HostConsole />} />
      <Route path="/entrar/:code" element={<JoinRoom />} />
      <Route path="/sala/:code" element={<PlayerRoom />} />
      <Route path="/tela" element={<Display />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
