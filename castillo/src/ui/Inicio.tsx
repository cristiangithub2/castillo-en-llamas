import { useState } from 'react';

function Escudo() {
  return (
    <svg width="132" height="132" viewBox="0 0 160 160" aria-hidden="true">
      <circle cx="80" cy="80" r="74" fill="#121014" stroke="#8c6a3e" strokeWidth="2" />
      <circle cx="80" cy="80" r="64" fill="none" stroke="#c99a5c" strokeOpacity="0.6" strokeWidth="1" strokeDasharray="3 4" />
      <g transform="translate(36 34)" fill="none" stroke="#e8613c" strokeWidth="2.6">
        <path d="M44 10c10 14 22 22 22 40a22 22 0 0 1-44 0c0-10 6-16 10-22 2 8 6 12 10 12 0-12-2-20 2-30z" />
        <path d="M44 50c5 5 8 9 8 14a8 8 0 0 1-16 0c0-5 3-9 8-14z" />
      </g>
    </svg>
  );
}

/** Pantalla de entrada: ser Dios, unirse a una sala o leer las reglas. */
export function Inicio(p: { hayPartida: boolean; onContinuar: () => void; onSerDios: () => void; onReglas: () => void }) {
  const [unirse, setUnirse] = useState(false);
  const [codigo, setCodigo] = useState('');

  if (unirse) {
    return (
      <div className="pantalla">
        <div className="eti">Unirse a una partida</div>
        <h1 className="medio">Código de la sala</h1>
        <label>
          <span className="suave chico">Pedile el código al Dios</span>
          <input
            className="input"
            style={{ marginTop: 6, fontSize: 24, letterSpacing: '0.2em', textTransform: 'uppercase', textAlign: 'center' }}
            maxLength={4}
            value={codigo}
            onChange={(ev) => setCodigo(ev.target.value.toUpperCase())}
            placeholder="K7Q2"
          />
        </label>
        <div className="panel chico">
          Muy pronto: en la próxima versión cada jugador va a entrar con este código y ver su carta en su propio celular. Por ahora el Dios
          maneja todo desde un solo celular.
        </div>
        <div className="pie">
          <button className="btn primario" disabled>Entrar</button>
          <button className="btn fantasma" onClick={() => setUnirse(false)}>Volver</button>
        </div>
      </div>
    );
  }

  return (
    <div className="pantalla" style={{ justifyContent: 'center', gap: 22 }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
        <Escudo />
        <h1 className="grande" style={{ fontSize: 36 }}>Castillo en Llamas</h1>
        <p className="suave" style={{ maxWidth: 300 }}>Roles ocultos con la baraja española. Asesinos, pueblo y saboteadores: ¿quién queda en pie?</p>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {p.hayPartida && (
          <button className="btn primario" onClick={p.onContinuar}>Continuar la partida</button>
        )}
        <button className={`btn ${p.hayPartida ? '' : 'primario'}`} onClick={p.onSerDios}>Ser Dios · crear partida</button>
        <button className="btn" onClick={() => setUnirse(true)}>Unirme con un código</button>
        <button className="btn fantasma" onClick={p.onReglas}>Reglas del juego</button>
      </div>
    </div>
  );
}
