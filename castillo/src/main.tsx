import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './ui/estilos.css';

createRoot(document.getElementById('root')!).render(<App />);

// App instalada: buscar una versión nueva cada vez que se vuelve a abrir, y recargar cuando llega.
// La partida no se pierde porque está guardada en el celular.
if ('serviceWorker' in navigator) {
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recargando) return;
    recargando = true;
    window.location.reload();
  });
  const buscar = () => navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') buscar();
  });
  window.setInterval(buscar, 5 * 60 * 1000);
}
