import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  Search,
  UsersRound,
  X,
} from "lucide-react";
import DialogoSolicitud from "../../componentes/aplicacion/DialogoSolicitud.jsx";
import DialogoConfirmacion from "../../componentes/aplicacion/DialogoConfirmacion.jsx";
import RotuloModulo from "../../componentes/aplicacion/RotuloModulo.jsx";
import {
  actualizarEstadoSolicitud,
  observarSolicitudes,
} from "../../servicios/solicitudes.js";

const TAMANO_PAGINA = 10;
const formatoCordobas = new Intl.NumberFormat("es-NI", {
  style: "currency",
  currency: "NIO",
});
const formatoDolares = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

// Muestra y administra las solicitudes recibidas por el usuario con rol admin.
export default function Solicitudes({ usuario }) {
  const [solicitudes, setSolicitudes] = useState([]);
  const [cargando, setCargando] = useState(usuario.rol === "admin");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [solicitudSeleccionada, setSolicitudSeleccionada] = useState(null);
  const [confirmacionEstado, setConfirmacionEstado] = useState(null);
  const [actualizando, setActualizando] = useState("");

  // Solo el administrador escucha las ramas donde se almacenan solicitudes y backups.
  useEffect(() => {
    if (usuario.rol !== "admin") return undefined;
    let activa = true;
    let detener = () => {};
    try {
      detener = observarSolicitudes(
        (lista) => {
          if (!activa) return;
          setSolicitudes(lista);
          setCargando(false);
          setError("");
        },
        () => {
          if (!activa) return;
          setError(
            "No se pudieron cargar las solicitudes. Revisa la conexión y los permisos de Realtime Database.",
          );
          setCargando(false);
        },
      );
    } catch {
      queueMicrotask(() => {
        if (!activa) return;
        setError(
          "No se pudo conectar con Realtime Database. Revisa la configuración de Firebase.",
        );
        setCargando(false);
      });
    }
    return () => {
      activa = false;
      detener();
    };
  }, [usuario.rol]);

  // Esta bandeja contiene únicamente lo que aún requiere una decisión.
  const solicitudesPendientes = useMemo(
    () => solicitudes.filter((solicitud) => solicitud.estado === "En espera"),
    [solicitudes],
  );

  // Busca en los pedidos pendientes por cliente, juego, identificador y pago.
  const visibles = useMemo(() => {
    const consulta = busqueda.trim().toLocaleLowerCase();
    return solicitudesPendientes.filter((solicitud) => {
      const contenido =
        `${solicitud.clienteNombre} ${solicitud.clienteUsuario} ${solicitud.juego} ${solicitud.idJugador} ${solicitud.metodoPago} ${solicitud.id}`.toLocaleLowerCase();
      return contenido.includes(consulta);
    });
  }, [busqueda, solicitudesPendientes]);
  const totalPaginas = Math.max(1, Math.ceil(visibles.length / TAMANO_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const inicio = visibles.length ? (paginaActual - 1) * TAMANO_PAGINA : 0;
  const fin = Math.min(inicio + TAMANO_PAGINA, visibles.length);
  const solicitudesPagina = visibles.slice(inicio, fin);
  const clientesPendientes = new Set(
    solicitudesPendientes.map((item) => item.clienteUsuario),
  ).size;
  const idsPendientes = solicitudesPendientes.reduce(
    (total, item) => total + item.destinos.length,
    0,
  );

  // Cambia estado en todas las rutas de la solicitud para mantener su backup sincronizado.
  async function cambiarEstado(solicitud, estado) {
    const clave = `${solicitud.clienteUsuario}-${solicitud.id}`;
    setActualizando(clave);
    setAviso("");
    setError("");
    try {
      await actualizarEstadoSolicitud(solicitud, estado);
      setAviso(
        `La solicitud de @${solicitud.clienteUsuario} ahora está ${estado.toLocaleLowerCase()}.`,
      );
    } catch {
      throw new Error(
        `No se pudo actualizar la solicitud de @${solicitud.clienteUsuario}. Inténtalo de nuevo.`,
      );
    } finally {
      setActualizando("");
    }
  }

  // Pide validación antes de modificar el estado de una solicitud recibida.
  function pedirCambioEstado(solicitud, estado) {
    const nombres = {
      Confirmada: "aprobar",
      Rechazada: "rechazar",
      "En espera": "poner en espera",
    };
    setConfirmacionEstado({
      titulo: `¿Quieres ${nombres[estado]} esta solicitud?`,
      descripcion: `Solicitud de ${solicitud.clienteNombre} (@${solicitud.clienteUsuario}) · ${solicitud.juego}. El estado cambiará a «${estado}».`,
      textoConfirmar:
        estado === "Confirmada"
          ? "Aprobar solicitud"
          : estado === "Rechazada"
            ? "Rechazar solicitud"
            : "Poner en espera",
      tono:
        estado === "Rechazada"
          ? "danger"
          : estado === "En espera"
            ? "warning"
            : "success",
      confirmar: () => cambiarEstado(solicitud, estado),
    });
  }

  if (usuario.rol !== "admin")
    return (
      <section className="requests-page" aria-labelledby="requests-title">
        <RotuloModulo icono={ClipboardList}>SOLICITUDES</RotuloModulo>
        <h1 id="requests-title">Solicitudes</h1>
        <div className="requests-empty">
          <Clock3 size={24} />
          <strong>Pronto podrás solicitar tus recargas</strong>
          <p>Este espacio será para crear y consultar tus solicitudes.</p>
        </div>
      </section>
    );

  return (
    <section className="requests-page" aria-labelledby="requests-title">
      <header className="requests-heading">
        <div>
          <RotuloModulo icono={ClipboardList}>SOLICITUDES</RotuloModulo>
          <h1 id="requests-title">Solicitudes</h1>
          <p>Revisa los pedidos que todavía esperan una decisión.</p>
        </div>
        <span className="requests-total">
          <UsersRound size={17} />
          {solicitudesPendientes.length}{" "}
          {solicitudesPendientes.length === 1 ? "pendiente" : "pendientes"}
        </span>
      </header>

      <div className="requests-stats" aria-label="Resumen de solicitudes">
        {[
          {
            nombre: "Por revisar",
            valor: solicitudesPendientes.length,
            icono: Clock3,
            clase: "is-pending tono-ambar",
          },
          {
            nombre: "Clientes en espera",
            valor: clientesPendientes,
            icono: UsersRound,
            clase: "tono-morado",
          },
          {
            nombre: "IDs incluidos",
            valor: idsPendientes,
            icono: ClipboardList,
            clase: "tono-azul",
          },
        ].map(({ nombre, valor, icono: Icono, clase }) => (
          <article className={`requests-stat ${clase}`} key={nombre}>
            <span>
              <Icono size={16} />
              {nombre}
            </span>
            <strong>{valor}</strong>
          </article>
        ))}
      </div>

      <div className="requests-toolbar">
        <label className="requests-search">
          <Search size={18} />
          <span className="sr-only">Buscar solicitudes pendientes</span>
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => {
              setBusqueda(evento.target.value);
              setPagina(1);
            }}
            placeholder="Buscar cliente, juego o ID"
          />
        </label>
      </div>

      {aviso && (
        <p className="requests-notice" role="status">
          {aviso}
        </p>
      )}
      {error && (
        <p className="requests-error" role="alert">
          {error}
        </p>
      )}
      {cargando ? (
        <p className="requests-loading" role="status">
          Cargando solicitudes…
        </p>
      ) : solicitudesPagina.length ? (
        <div className="requests-grid" aria-live="polite">
          {solicitudesPagina.map((solicitud) => {
            const clave = `${solicitud.clienteUsuario}-${solicitud.id}`;
            const estadoClase = "is-pending";
            const fecha = solicitud.creadaEn
              ? new Date(solicitud.creadaEn).toLocaleDateString("es-NI", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : "Fecha sin dato";
            return (
              <article className="request-card" key={clave}>
                <header className="request-card-head">
                  <span className="request-card-icon tono-icono-azul">
                    <ClipboardList size={20} />
                  </span>
                  <div className="request-card-client">
                    <h2>{solicitud.clienteNombre}</h2>
                    <p>@{solicitud.clienteUsuario}</p>
                  </div>
                  <span className={`request-status ${estadoClase}`}>
                    <i />
                    {solicitud.estado}
                  </span>
                </header>
                <div className="request-card-data">
                  <div>
                    <span>Juego</span>
                    <strong>{solicitud.juego}</strong>
                  </div>
                  <div>
                    <span>IDs de jugador</span>
                    <strong>{solicitud.destinos.length || "Sin IDs"}</strong>
                  </div>
                  <div>
                    <span>Total de la solicitud</span>
                    <strong>
                      {formatoCordobas.format(solicitud.montoCordobas)}
                    </strong>
                  </div>
                  <div>
                    <span>Equivalente</span>
                    <strong>
                      {formatoDolares.format(solicitud.montoDolares)}
                    </strong>
                  </div>
                  <div>
                    <span>Método de pago</span>
                    <strong>{solicitud.metodoPago || "No indicado"}</strong>
                  </div>
                  <div>
                    <span>Recibida</span>
                    <strong>{fecha}</strong>
                  </div>
                </div>
                <button
                  className="request-details-button"
                  type="button"
                  onClick={() => setSolicitudSeleccionada(solicitud)}
                >
                  Ver IDs y detalles
                </button>
                <footer
                  className="request-card-actions"
                  aria-label={`Cambiar estado de solicitud de ${solicitud.clienteNombre}`}
                >
                  <button
                    type="button"
                    className={`request-state-button request-wait-button ${solicitud.estado === "En espera" ? "is-current" : ""}`}
                    aria-pressed={solicitud.estado === "En espera"}
                    disabled={
                      Boolean(actualizando) || solicitud.estado === "En espera"
                    }
                    onClick={() => pedirCambioEstado(solicitud, "En espera")}
                  >
                    <Clock3 size={15} />
                    <span>En espera</span>
                  </button>
                  <button
                    type="button"
                    className={`request-state-button request-approve-button ${solicitud.estado === "Confirmada" ? "is-current" : ""}`}
                    aria-pressed={solicitud.estado === "Confirmada"}
                    disabled={
                      Boolean(actualizando) || solicitud.estado === "Confirmada"
                    }
                    onClick={() => pedirCambioEstado(solicitud, "Confirmada")}
                  >
                    <Check size={15} />
                    <span>Aprobar</span>
                  </button>
                  <button
                    type="button"
                    className={`request-state-button request-reject-button ${solicitud.estado === "Rechazada" ? "is-current" : ""}`}
                    aria-pressed={solicitud.estado === "Rechazada"}
                    disabled={
                      Boolean(actualizando) || solicitud.estado === "Rechazada"
                    }
                    onClick={() => pedirCambioEstado(solicitud, "Rechazada")}
                  >
                    <X size={15} />
                    <span>Rechazar</span>
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="requests-empty">
          <ClipboardList size={25} />
          <strong>
            {solicitudesPendientes.length
              ? "No encontramos coincidencias"
              : solicitudes.length
                ? "Todo está al día"
                : "Todavía no hay solicitudes"}
          </strong>
          <p>
            {solicitudesPendientes.length
              ? "Prueba otra búsqueda."
              : solicitudes.length
                ? "Las solicitudes aprobadas y rechazadas ahora están en Movimientos."
                : "Las solicitudes nuevas aparecerán aquí."}
          </p>
        </div>
      )}

      {!cargando && visibles.length > 0 && (
        <nav
          className="requests-pagination"
          aria-label="Paginación de solicitudes"
        >
          <p aria-live="polite">
            Mostrando{" "}
            <strong>
              {inicio + 1}–{fin}
            </strong>{" "}
            de <strong>{visibles.length}</strong> solicitudes
          </p>
          <div>
            <button
              type="button"
              aria-label="Página anterior"
              onClick={() => setPagina(paginaActual - 1)}
              disabled={paginaActual <= 1}
            >
              <ChevronLeft size={17} />
            </button>
            <span>
              Página {paginaActual} de {totalPaginas}
            </span>
            <button
              type="button"
              aria-label="Página siguiente"
              onClick={() => setPagina(paginaActual + 1)}
              disabled={paginaActual >= totalPaginas}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </nav>
      )}

      <DialogoSolicitud
        solicitud={solicitudSeleccionada}
        alCerrar={() => setSolicitudSeleccionada(null)}
      />
      <DialogoConfirmacion
        confirmacion={confirmacionEstado}
        alCerrar={() => setConfirmacionEstado(null)}
      />
    </section>
  );
}
