import { ROLES, TODOS_LOS_ROLES, cartaDe, type Palo } from '../engine/roles';
import { COLOR_PALO } from './comunes';

const PALOS: { palo: Palo; titulo: string; bando: string }[] = [
  { palo: 'ESPADAS', titulo: 'Espadas · Asesinos', bando: 'Los malos. Se conocen entre ellos y de noche eligen a quién matar.' },
  { palo: 'COPAS', titulo: 'Copas · Pueblo', bando: 'Los buenos. No saben quién es quién: tienen que descubrir a los asesinos.' },
  { palo: 'OROS', titulo: 'Oros · Realeza (juega con el Pueblo)', bando: 'También son del Pueblo y ganan con él.' },
  { palo: 'BASTOS', titulo: 'Bastos · Saboteadores', bando: 'No son de ningún bando: cada uno gana solo, con su propio objetivo.' },
];

/** Reglas completas, para quien nunca jugó (como Dios o como jugador). */
export function Reglas({ onVolver }: { onVolver: () => void }) {
  return (
    <div className="pantalla reglas">
      <div>
        <div className="eti">Cómo se juega</div>
        <h1 className="grande">Reglas de Castillo en Llamas</h1>
      </div>
      <p>
        Es un juego de roles ocultos con la baraja española, para 4 jugadores o más. Cada uno recibe una carta en secreto: algunos son
        <b> asesinos</b>, la mayoría son del <b>pueblo</b> y unos pocos juegan solos. Uno de los presentes es el <b>Dios</b>: no juega, narra
        y dirige la partida con esta app.
      </p>

      <details open>
        <summary>Cómo se gana</summary>
        <ul>
          <li><b>Pueblo (Copas y Oros):</b> gana si eliminan a todos los asesinos.</li>
          <li>
            <b>Asesinos (Espadas):</b> ganan si sus votos igualan o superan a los del resto. Se cuentan los vivos (el Aristócrata vale 2) y
            también los votos fantasma que les quedan a los muertos de cada bando. Si ya no queda vivo nadie que no sea asesino, ganan
            igual.
          </li>
          <li><b>Solitario (3 de Espadas):</b> solo gana si queda como único asesino vivo y se da esa misma condición.</li>
          <li><b>Bufón:</b> gana al instante (y todos pierden) si lo ejecutan por votación de día.</li>
          <li><b>Cazarrecompensas:</b> gana si todos sus objetivos son ejecutados por votación de día.</li>
          <li><b>Usurpador:</b> gana si queda último con vida.</li>
          <li>Nunca hay empate: si mueren todos a la vez y entre los últimos había un asesino, ganan los asesinos; si no, el pueblo.</li>
        </ul>
      </details>

      <details>
        <summary>Cómo es una ronda</summary>
        <h3>1 · La noche</h3>
        <ol>
          <li>Todos cierran los ojos. Primero despiertan <b>los asesinos juntos</b>: cada uno señala a quién quiere matar y muere el más señalado. Si hay empate, tienen que volver a señalar.</li>
          <li>Después el Dios llama por <b>número</b>: “Que abra los ojos el N° 3”. Cada jugador tiene un número secreto que vio junto con su carta.</li>
          <li>El que abre los ojos lee en la pantalla qué tiene que hacer (señalar, asentir o negar) y lo hace en silencio. Si su rol recibe información, se la muestran en pantalla.</li>
          <li>Todos los números se llaman siempre, aunque ese jugador no tenga nada que hacer o esté muerto: así nadie adivina los roles por cómo se mueve el Dios.</li>
        </ol>
        <h3>2 · El amanecer</h3>
        <p>El Dios anuncia quién murió. <b>No se revela su rol.</b></p>
        <h3>3 · El día</h3>
        <ul>
          <li>Se debate libremente. Cualquiera vivo puede <b>nominar</b> a otro (una nominación por persona por día).</li>
          <li>Por cada nominado se vota a mano alzada. Muere el más votado si llega al mínimo de votos (el Dios lo configura). Si hay empate, no muere nadie. Hay <b>una sola ejecución por día</b>.</li>
          <li>Los muertos no pueden nominar, pero cada uno tiene <b>1 voto fantasma</b> para usar en una sola votación de toda la partida. Una vez usado, se pierde aunque el nominado no muera.</li>
        </ul>
      </details>

      <details>
        <summary>Los roles</summary>
        {PALOS.map(({ palo, titulo, bando }) => (
          <div key={palo} style={{ marginBottom: 14 }}>
            <h3 style={{ color: COLOR_PALO[palo] }}>{titulo}</h3>
            <p className="suave chico">{bando}</p>
            <ul>
              {TODOS_LOS_ROLES.filter((r) => ROLES[r].palo === palo).map((r) => (
                <li key={r}>
                  <b>{ROLES[r].nombre}</b> <span className="suave">({cartaDe(r)})</span>: {ROLES[r].descripcion}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="chico">
          <b>Aldeano (sin carta):</b> si hay más de 21 jugadores, los que sobran son Aldeanos del pueblo. No tienen habilidad ni número de
          noche: votan de día y, si mueren, tienen su voto fantasma.
        </p>
      </details>

      <details>
        <summary>Reglas especiales</summary>
        <ul>
          <li><b>Orden de la noche:</b> Tramposo → Envenenador → Líder → Guardián → Cazador → Superviviente → Alquimista → se calculan las muertes → Espía, Adivina, Criacuervos, Rey, Duquesa, Enterrador.</li>
          <li><b>Bloqueado (Tramposo):</b> su habilidad no funciona esa noche. Si es de información, no recibe nada. No puede frenar el ataque de los asesinos, pero sí la perforación del Líder.</li>
          <li><b>Envenenado o Borracho:</b> la información sale falsa. La Adivina recibe lo contrario; la Duquesa, otro número; el Rey, una pareja con alguien malo; el Espía y similares, otro rol. El Guardián envenenado protege a alguien al azar. El Borracho no sabe que lo es.</li>
          <li><b>Morir de noche:</b> quien muere de noche no se entera hasta el amanecer, así que su habilidad de esa misma noche funciona igual.</li>
          <li><b>Santo:</b> no muere de noche. La perforación del Líder sí lo mata, salvo que el Dios desactive esa opción (en ese caso el Líder no gasta su carga). Si el Cazador le dispara, no muere y el Cazador conserva el disparo.</li>
          <li><b>Virgen:</b> si la nomina alguien de Copas u Oros, el que nomina muere en el acto. A los de Espadas y Bastos no les pasa nada.</li>
          <li><b>Vengador:</b> si lo ejecutan de día, la noche siguiente los asesinos eligen 2 víctimas.</li>
          <li><b>Cazador, Criacuervos y Alquimista:</b> si mueren de noche, actúan la noche siguiente. Si mueren de día, no.</li>
          <li><b>Alquimista:</b> si nombra a un asesino vivo, revive al amanecer. Si votó con su voto fantasma antes de revivir, ya lo gastó.</li>
          <li><b>Cazarrecompensas:</b> cada noche ve su lista de objetivos. Si uno muere de otra forma que no sea votación, recibe un objetivo nuevo al azar.</li>
          <li><b>Superviviente:</b> desde la noche 4 y una sola vez: primero ve el rol de 2 personas y después elige a quién eliminar.</li>
        </ul>
      </details>

      <details>
        <summary>Si sos el Dios</summary>
        <ol>
          <li>Tocá <b>Ser Dios</b>, cargá los jugadores en el orden en que están sentados y elegí los roles (al azar o a mano). Mantené presionado un rol para ver qué hace.</li>
          <li>Repartí: la app sortea las cartas, o cargás qué carta física le tocó a cada uno.</li>
          <li>Pasá el celular para que cada uno vea su carta y su número (manteniendo presionado).</li>
          <li>De noche seguí la app: te dice a qué número llamar, qué rol es y qué mostrarle. Nunca digas en voz alta qué tiene que hacer: mostrale la pantalla.</li>
          <li>De día cargá nominaciones y votos tocando nombres. La app suma sola (Aristócrata, votos fantasma) y aplica la Virgen.</li>
          <li>Si algo sale mal, tenés <b>Deshacer</b>. En el <b>Grimorio</b> ves todos los roles y lo que pasó.</li>
        </ol>
      </details>

      <details>
        <summary>Si sos jugador</summary>
        <ul>
          <li>Mirá tu carta sin que nadie la vea. Recordá tu <b>número de noche</b>.</li>
          <li>De noche, cuando el Dios diga tu número, abrí los ojos, leé la pantalla y hacé lo que dice en silencio.</li>
          <li>De día, debatí, nominá y votá. Si morís, guardá tu voto fantasma para el momento justo.</li>
          <li>Si sos asesino, que no te descubran. Si sos del pueblo, encontralos.</li>
        </ul>
      </details>

      <div className="pie">
        <button className="btn claro" onClick={onVolver}>Volver</button>
      </div>
    </div>
  );
}
