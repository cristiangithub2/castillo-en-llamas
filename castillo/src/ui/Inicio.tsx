import { useState } from 'react';
import { ElegirJugador } from '../red/sala';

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

/** Pantalla de entrada: ser Dios (con sala o con un solo celular), unirse a una sala o leer las reglas. */
export function Inicio(p: {
  hayPartida: boolean;
  salaJugador: string | null;
  onContinuar: () => void;
  onVolverASala: () => void;
  onCrearSala: () => Promise<void>;
  onSoloDios: () => void;
  onUnirse: (codigo: string, nombre: string, jidElegido?: string) => Promise<void>;
  onReglas: () => void;
}) {
  const [vista, setVista] = useState<'MENU' | 'DIOS' | 'UNIRSE'>('MENU');
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [candidatos, setCandidatos] = useState<ElegirJugador['candidatos'] | null>(null);

  if (vista === 'DIOS') {
    return (
      <div className="pantalla">
        <div className="eti">Ser Dios</div>
        <h1 className="medio">¿Cómo van a jugar?</h1>
        <button
          className="btn primario"
          style={{ minHeight: 72, textAlign: 'left', padding: '10px 16px' }}
          disabled={cargando}
          onClick={async () => {
            setCargando(true);
            await p.onCrearSala();
            setCargando(false);
          }}
        >
          {cargando ? 'Creando sala…' : 'Crear sala: cada uno con su celular'}
          <span style={{ display: 'block', fontSize: 13, fontWeight: 500 }}>Te doy un código para que entren. También podés sumar jugadores sin celular.</span>
        </button>
        <button className="btn" style={{ minHeight: 72, textAlign: 'left', padding: '10px 16px' }} onClick={p.onSoloDios}>
          Solo con mi celular
          <span style={{ display: 'block', fontSize: 13, fontWeight: 500 }} className="suave">Vos cargás todo y pasás el celular para ver las cartas.</span>
        </button>
        <div className="pie">
          <button className="btn fantasma" onClick={() => setVista('MENU')}>Volver</button>
        </div>
      </div>
    );
  }

  if (vista === 'UNIRSE') {
    const listo = codigo.trim().length === 4 && nombre.trim().length > 0;
    return (
      <form
        className="pantalla"
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (!listo) return;
          setError(null);
          setCandidatos(null);
          setCargando(true);
          try {
            await p.onUnirse(codigo, nombre);
          } catch (err) {
            if (err instanceof ElegirJugador) setCandidatos(err.candidatos);
            setError(err instanceof Error ? err.message : 'No se pudo entrar. ¿Hay internet?');
          }
          setCargando(false);
        }}
      >
        <div className="eti">Unirse a una partida</div>
        <h1 className="medio">Entrar a la sala</h1>
        <label>
          <span className="suave chico">Código que te pasó el Dios</span>
          <input
            id="codigo"
            className="input"
            style={{ marginTop: 6, fontSize: 26, letterSpacing: '0.2em', textTransform: 'uppercase', textAlign: 'center' }}
            maxLength={4}
            autoCapitalize="characters"
            value={codigo}
            onChange={(ev) => {
              setCodigo(ev.target.value.toUpperCase());
              setError(null);
              setCandidatos(null);
            }}
            placeholder="ABCD"
          />
        </label>
        <label>
          <span className="suave chico">Tu nombre</span>
          <input id="nombre" className="input" style={{ marginTop: 6 }} maxLength={20} value={nombre} onChange={(ev) => setNombre(ev.target.value)} placeholder="Cómo te conocen en la mesa" />
        </label>
        {error && <div className="alerta">{error}</div>}
        {candidatos && (
          <div className="lista">
            {candidatos.map((c) => (
              <button
                key={c.jid}
                type="button"
                className="renglon"
                style={{ minHeight: 56 }}
                disabled={cargando}
                onClick={async () => {
                  setCargando(true);
                  try {
                    await p.onUnirse(codigo, c.nombre, c.jid);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'No se pudo entrar. ¿Hay internet?');
                  }
                  setCargando(false);
                }}
              >
                <span className="nom" style={{ flex: 1, textAlign: 'left' }}>{c.nombre}</span>
                <span className="nota">{c.conectado ? 'conectado' : 'desconectado'}</span>
              </button>
            ))}
          </div>
        )}
        <div className="pie">
          <button className="btn primario" type="submit" disabled={!listo || cargando}>{cargando ? 'Entrando…' : 'Entrar'}</button>
          <button className="btn fantasma" type="button" onClick={() => setVista('MENU')}>Volver</button>
        </div>
      </form>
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
        {p.salaJugador && (
          <button className="btn primario" onClick={p.onVolverASala}>Volver a la sala {p.salaJugador}</button>
        )}
        {p.hayPartida && (
          <button className="btn primario" onClick={p.onContinuar}>Continuar la partida (Dios)</button>
        )}
        <button className={`btn ${p.hayPartida || p.salaJugador ? '' : 'primario'}`} onClick={() => setVista('DIOS')}>Ser Dios · crear partida</button>
        <button className="btn" onClick={() => setVista('UNIRSE')}>Unirme con un código</button>
        <button className="btn fantasma" onClick={p.onReglas}>Reglas del juego</button>
      </div>
    </div>
  );
}
