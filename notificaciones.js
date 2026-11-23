
/* ======================================================
   ALERTA HUAYCO 2026
   SISTEMA DE NOTIFICACIONES INTELIGENTES

   Compatible con:
   - script.js
   - supervisor.js
   - zonas-riesgo.js
   - Supabase Realtime
   - Refugios inteligentes
   ====================================================== */

(() => {
  "use strict";

  const $n = id => document.getElementById(id);

  let esSupervisor = false;
  let rol = "ciudadano";
  let usuarioId = null;
  let canal = null;
  let intervaloConsultas = null;

  let avisos = [];
  let alertasPrevias = null;
  let refugiosPrevios = null;

  let consultandoAlertas = false;
  let consultandoRefugios = false;
  let alertasPendientes = false;
  let sincronizando = false;

  let tokenSesion = 0;
  let temporizadorToast = null;

  /* ======================================
     USUARIO Y ALMACENAMIENTO
  ====================================== */

  const clave = tipo =>
    `ah2026:notificaciones:${rol}:${usuarioId}:${tipo}`;

  function usuarioActivo() {
    if (esSupervisor) {
      return typeof supervisor !== "undefined"
        ? supervisor
        : null;
    }

    return typeof ciudadano !== "undefined"
      ? ciudadano
      : null;
  }

  function leer(tipo) {
    try {
      const dato = localStorage.getItem(clave(tipo));

      return dato === null
        ? null
        : JSON.parse(dato);

    } catch (error) {
      console.warn(
        "No se pudo leer el historial:",
        error
      );

      return null;
    }
  }

  function guardar(tipo, dato) {
    try {
      localStorage.setItem(
        clave(tipo),
        JSON.stringify(dato)
      );

    } catch (error) {
      console.warn(
        "No se pudo guardar el historial:",
        error
      );
    }
  }

  function crear(tag, texto = "", clase = "") {
    const elemento = document.createElement(tag);

    elemento.textContent = texto;

    if (clase) {
      elemento.className = clase;
    }

    return elemento;
  }

  /* ======================================
     ESTILOS DE NOTIFICACIONES
  ====================================== */

  function instalarEstilos() {
    if ($n("ahEstilosNotificaciones")) return;

    const estilo = document.createElement("style");

    estilo.id = "ahEstilosNotificaciones";

    estilo.textContent = `
      #ahNotificaciones {
        position: fixed;
        top: 18px;
        right: 18px;
        z-index: 100000;
        font-family: Arial, sans-serif;
        color: #17324d;
      }

      #ahNotificaciones * {
        box-sizing: border-box;
      }

      #ahCampana {
        position: relative;
        width: 52px;
        height: 52px;
        border: 0;
        border-radius: 16px;
        background: #103b61;
        color: white;
        font-size: 24px;
        cursor: pointer;
        box-shadow: 0 8px 24px #102a4350;
      }

      #ahContador {
        position: absolute;
        top: -6px;
        right: -7px;
        min-width: 22px;
        height: 22px;
        padding: 2px 5px;
        border-radius: 99px;
        background: #dc2626;
        color: white;
        font-size: 12px;
        font-weight: 800;
        line-height: 18px;
      }

      #ahContador[hidden],
      #ahPanelAvisos[hidden],
      #ahToastNotificacion[hidden] {
        display: none !important;
      }

      #ahPanelAvisos {
        position: absolute;
        top: 62px;
        right: 0;
        width: min(390px, calc(100vw - 24px));
        max-height: min(75vh, 650px);
        overflow: hidden;
        background: white;
        border: 1px solid #dbe5f0;
        border-radius: 18px;
        box-shadow: 0 15px 45px #102a4330;
      }

      #ahPanelAvisos .ah-cabecera {
        padding: 17px 18px 10px;
        font-weight: 800;
        font-size: 17px;
      }

      #ahPanelAvisos .ah-acciones {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
        padding: 0 12px 12px;
      }

      #ahPanelAvisos .ah-acciones button {
        flex: 1 1 130px;
        padding: 9px;
        border: 1px solid #cbd5e1;
        border-radius: 9px;
        background: #f8fafc;
        color: #17324d;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }

      #ahEstadoNavegador {
        margin: 0;
        padding: 0 15px 12px;
        color: #64748b;
        font-size: 12px;
        line-height: 1.5;
      }

      #ahListaAvisos {
        max-height: 350px;
        overflow-y: auto;
        border-top: 1px solid #e2e8f0;
      }

      #ahListaAvisos .ah-item {
        padding: 12px 15px;
        border-bottom: 1px solid #edf2f7;
      }

      #ahListaAvisos .ah-item.nuevo {
        background: #eff6ff;
      }

      #ahListaAvisos h4 {
        margin: 0 0 5px;
        font-size: 13px;
        color: #102f50;
      }

      #ahListaAvisos p {
        margin: 0 0 5px;
        font-size: 12px;
        line-height: 1.5;
        color: #475569;
        overflow-wrap: anywhere;
      }

      #ahListaAvisos small {
        color: #64748b;
        font-size: 11px;
      }

      #ahListaAvisos .ah-vacio {
        padding: 18px;
        color: #64748b;
        font-size: 13px;
      }

      #ahToastNotificacion {
        position: fixed;
        left: 18px;
        bottom: 18px;
        z-index: 100001;
        width: min(360px, calc(100vw - 36px));
        padding: 15px;
        border-radius: 14px;
        background: #103b61;
        color: white;
        font-weight: 700;
        box-shadow: 0 12px 30px #0003;
        line-height: 1.5;
      }

      @media (max-width: 600px) {
        #ahNotificaciones {
          top: 12px;
          right: 12px;
        }

        #ahCampana {
          width: 46px;
          height: 46px;
          font-size: 22px;
        }

        #ahPanelAvisos {
          top: 54px;
        }
      }
    `;

    document.head.append(estilo);
  }

  /* ======================================
     MOSTRAR HISTORIAL
  ====================================== */

  function pintar() {
    const lista = $n("ahListaAvisos");
    const contador = $n("ahContador");

    if (!lista || !contador) return;

    const pendientes = avisos.filter(
      a => !a.leido
    ).length;

    contador.hidden = pendientes === 0;

    contador.textContent = pendientes > 99
      ? "99+"
      : String(pendientes);

    lista.replaceChildren();

    if (!avisos.length) {
      lista.append(
        crear(
          "p",
          "Todavía no tienes notificaciones.",
          "ah-vacio"
        )
      );

      return;
    }

    for (const aviso of avisos) {
      const item = crear(
        "article",
        "",
        "ah-item" + (aviso.leido ? "" : " nuevo")
      );

      const titulo = crear(
        "h4",
        String(aviso.titulo || "Notificación")
      );

      const detalle = crear(
        "p",
        String(aviso.detalle || "")
      );

      const fecha = new Date(aviso.fecha);

      const fechaTexto = Number.isNaN(
        fecha.getTime()
      )
        ? "Sin fecha"
        : fecha.toLocaleString("es-PE");

      item.append(
        titulo,
        detalle,
        crear("small", fechaTexto)
      );

      lista.append(item);
    }
  }

  /* ======================================
     PERMISOS DEL NAVEGADOR
  ====================================== */

  function actualizarEstadoNavegador() {
    const caja = $n("ahEstadoNavegador");

    if (!caja) return;

    if (!("Notification" in window)) {
      caja.textContent =
        "Este navegador no admite avisos del sistema.";

    } else if (!window.isSecureContext) {
      caja.textContent =
        "Para avisos del navegador utiliza HTTPS o localhost.";

    } else if (Notification.permission === "granted") {
      caja.textContent =
        "Avisos del navegador activados mientras la página esté abierta.";

    } else if (Notification.permission === "denied") {
      caja.textContent =
        "Avisos bloqueados. Cambia los permisos del sitio en el navegador.";

    } else {
      caja.textContent =
        "Las alertas aparecerán aquí. Puedes activar avisos del navegador.";
    }
  }

  /* ======================================
     CREAR CAMPANA DE NOTIFICACIONES
  ====================================== */

  function interfaz() {
    instalarEstilos();

    $n("ahNotificaciones")?.remove();

    const raiz = document.createElement("div");

    raiz.id = "ahNotificaciones";

    raiz.innerHTML = `
      <button
        id="ahCampana"
        type="button"
        aria-label="Abrir notificaciones"
        aria-expanded="false"
      >
        🔔
        <span id="ahContador" hidden>0</span>
      </button>

      <section
        id="ahPanelAvisos"
        hidden
        aria-label="Notificaciones de ALERTA HUAYCO"
      >
        <div class="ah-cabecera">
          🔔 Centro de notificaciones
        </div>

        <div class="ah-acciones">
          <button id="ahPermitirAvisos" type="button">
            Activar avisos del navegador
          </button>

          <button id="ahMarcarLeidas" type="button">
            Marcar como leídas
          </button>

          <button id="ahBorrarAvisos" type="button">
            Borrar historial
          </button>
        </div>

        <p
          id="ahEstadoNavegador"
          role="status"
        ></p>

        <div id="ahListaAvisos"></div>
      </section>
    `;

    document.body.append(raiz);

    /* ABRIR Y CERRAR CAMPANA */

    $n("ahCampana").addEventListener(
      "click",
      () => {
        const panel = $n("ahPanelAvisos");

        panel.hidden = !panel.hidden;

        $n("ahCampana").setAttribute(
          "aria-expanded",
          String(!panel.hidden)
        );
      }
    );

    /* MARCAR COMO LEÍDAS */

    $n("ahMarcarLeidas").addEventListener(
      "click",
      () => {
        avisos.forEach(a => {
          a.leido = true;
        });

        guardar("avisos", avisos);
        pintar();
      }
    );

    /* BORRAR HISTORIAL */

    $n("ahBorrarAvisos").addEventListener(
      "click",
      () => {
        avisos = [];

        guardar("avisos", avisos);
        pintar();
      }
    );

    /* SOLICITAR PERMISO */

    $n("ahPermitirAvisos").addEventListener(
      "click",
      async () => {
        if (
          !("Notification" in window) ||
          !window.isSecureContext
        ) {
          actualizarEstadoNavegador();
          return;
        }

        try {
          await Notification.requestPermission();

          actualizarEstadoNavegador();

        } catch (error) {
          $n("ahEstadoNavegador").textContent =
            "No se pudo solicitar el permiso de notificaciones.";

          console.warn(error);
        }
      }
    );

    actualizarEstadoNavegador();
    pintar();
  }

  /* ======================================
     ENVIAR NOTIFICACIÓN
  ====================================== */

  function notificar(
    titulo,
    detalle,
    tipo = "alerta"
  ) {
    if (!usuarioId) return;

    avisos.unshift({
      id: `${Date.now()}-${Math.random()}`,
      titulo,
      detalle,
      fecha: new Date().toISOString(),
      leido: false
    });

    avisos = avisos.slice(0, 60);

    guardar("avisos", avisos);
    pintar();

    /* AVISO DENTRO DE LA PÁGINA */

    if (!esSupervisor || tipo === "alerta") {
      let toast = $n("ahToastNotificacion");

      if (!toast) {
        toast = crear("div");

        toast.id = "ahToastNotificacion";

        toast.setAttribute(
          "role",
          "status"
        );

        document.body.append(toast);
      }

      toast.textContent =
        `${titulo} — ${detalle}`;

      toast.hidden = false;

      clearTimeout(temporizadorToast);

      temporizadorToast = setTimeout(
        () => {
          toast.hidden = true;
        },
        8000
      );
    }

    /* AVISO DEL NAVEGADOR */

    if (
      "Notification" in window &&
      window.isSecureContext &&
      Notification.permission === "granted"
    ) {
      try {
        new Notification(titulo, {
          body: detalle,
          tag: `ah-${tipo}-${Date.now()}`
        });

      } catch (error) {
        console.warn(
          "No se pudo mostrar el aviso del navegador:",
          error
        );
      }
    }
  }

  /* ======================================
     ESTADO DE REFUGIOS INTELIGENTES
  ====================================== */

  function estadoRefugio(refugio) {
    if (refugio.disponible !== true) {
      return "CERRADO";
    }

    const capacidad = Number(
      refugio.capacidad
    );

    const ocupacion = Number(
      refugio.ocupacion
    );

    if (
      !Number.isInteger(capacidad) ||
      capacidad <= 0 ||
      refugio.ocupacion === null ||
      refugio.ocupacion === undefined ||
      refugio.ocupacion === "" ||
      !Number.isInteger(ocupacion) ||
      ocupacion < 0 ||
      ocupacion > capacidad
    ) {
      return "SIN_DATOS";
    }

    const porcentaje =
      (ocupacion / capacidad) * 100;

    if (porcentaje >= 100) {
      return "LLENO";
    }

    if (porcentaje >= 80) {
      return "CASI_LLENO";
    }

    return "DISPONIBLE";
  }

  /* ======================================
     IDENTIFICAR ALERTA GENERAL
  ====================================== */

  function esAlertaGeneral(alerta) {
    return (
      alerta.latitud == null &&
      alerta.longitud == null &&
      alerta.radio_metros == null
    );
  }

  /* ======================================
     NUEVO: COMPROBAR ZONA DE RIESGO
  ====================================== */

  function debeNotificarAlerta(alerta) {
    /* ALERTAS GENERALES */

    if (esAlertaGeneral(alerta)) {
      return true;
    }

    /* ALERTAS POR UBICACIÓN */

    if (!window.AHZonas?.evaluar) {
      return false;
    }

    try {
      const resultado =
        window.AHZonas.evaluar(alerta);

      return (
        resultado?.tipo === "ZONA" &&
        resultado.avisar === true
      );

    } catch (error) {
      console.warn(
        "No se pudo comprobar la zona de riesgo:",
        error
      );

      return false;
    }
  }

  /* ======================================
     PRIORIDAD DE RIESGO
  ====================================== */

  function prioridadRiesgo(valor) {
    const texto = String(valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .trim()
      .replace(/[\s-]+/g, "_");

    const niveles = {
      BAJO: 1,
      BAJA: 1,
      MEDIO: 2,
      MEDIA: 2,
      ALTO: 3,
      ALTA: 3,
      MUY_ALTO: 4,
      MUY_ALTA: 4,
      CRITICO: 5,
      CRITICA: 5
    };

    return niveles[texto] || 0;
  }

  /* ======================================
     ALERTAS INTELIGENTES POR UBICACIÓN
  ====================================== */

  async function revisarAlertas() {
    if (esSupervisor || !usuarioId) {
      return;
    }

    if (consultandoAlertas) {
      alertasPendientes = true;
      return;
    }

    consultandoAlertas = true;

    const idEnConsulta = usuarioId;
    const tokenEnConsulta = tokenSesion;

    try {
      const {
        data,
        error
      } = await db
        .from("alertas")
        .select(
          "id, titulo, ubicacion, nivel_riesgo, " +
          "estado, fecha, latitud, longitud, radio_metros"
        )
        .eq("estado", "ACTIVA")
        .order("fecha", {
          ascending: false
        })
        .limit(100);

      if (error) throw error;

      if (
        usuarioId !== idEnConsulta ||
        tokenSesion !== tokenEnConsulta
      ) {
        return;
      }

      const nuevos = {};

      for (const alerta of data || []) {
        const id = String(alerta.id);

        const nivel = String(
          alerta.nivel_riesgo || ""
        ).toUpperCase();

        const enZona =
          debeNotificarAlerta(alerta);

        nuevos[id] = {
          nivel,
          enZona
        };

        /* NO NOTIFICAR ALERTAS ANTIGUAS
           EN LA PRIMERA CONSULTA */

        if (
          alertasPrevias === null ||
          !enZona
        ) {
          continue;
        }

        const anterior =
          alertasPrevias[id];

        const antesNotificable =
          anterior && (
            anterior.enZona === true ||
            (
              anterior.enZona === undefined &&
              esAlertaGeneral(alerta)
            )
          );

        /* NUEVA ALERTA O ENTRADA A ZONA */

        if (
          !anterior ||
          !antesNotificable
        ) {
          const titulo =
            esAlertaGeneral(alerta)
              ? "🚨 Nueva alerta general"
              : "🚨 Alerta de huayco cerca de ti";

          notificar(
            titulo,
            `${alerta.titulo} · ${alerta.ubicacion} · Riesgo: ${nivel}`,
            "alerta"
          );

        /* AUMENTO DEL NIVEL DE RIESGO */

        } else if (
          prioridadRiesgo(nivel) >
          prioridadRiesgo(anterior.nivel)
        ) {
          notificar(
            "🚨 Aumentó el nivel de riesgo",
            `${alerta.titulo} · ${alerta.ubicacion} · Riesgo: ${nivel}`,
            "alerta"
          );
        }
      }

      /* GUARDAR REFERENCIA ACTUAL */

      alertasPrevias = nuevos;

      guardar("alertas", nuevos);

    } catch (error) {
      console.warn(
        "No se pudieron comprobar las alertas:",
        error
      );

    } finally {
      consultandoAlertas = false;

      if (
        alertasPendientes &&
        usuarioId === idEnConsulta &&
        tokenSesion === tokenEnConsulta
      ) {
        alertasPendientes = false;

        Promise.resolve().then(
          revisarAlertas
        );
      }
    }
  }

  /* ======================================
     NOTIFICACIONES DE REFUGIOS
  ====================================== */

  async function revisarRefugios() {
    if (
      !usuarioId ||
      consultandoRefugios
    ) {
      return;
    }

    consultandoRefugios = true;

    const idEnConsulta = usuarioId;
    const tokenEnConsulta = tokenSesion;

    try {
      const {
        data,
        error
      } = await db
        .from("refugios_temporales")
        .select(
          "id, nombre, capacidad, ocupacion, disponible"
        )
        .limit(100);

      if (error) throw error;

      if (
        usuarioId !== idEnConsulta ||
        tokenSesion !== tokenEnConsulta
      ) {
        return;
      }

      const nuevos = {};

      for (const refugio of data || []) {
        const id = String(refugio.id);

        const estado =
          estadoRefugio(refugio);

        nuevos[id] = {
          estado
        };

        /* PRIMERA CONSULTA */

        if (refugiosPrevios === null) {
          continue;
        }

        const anterior =
          refugiosPrevios[id];

        /* NUEVO REFUGIO */

        if (!anterior) {
          if (
            !esSupervisor &&
            estado === "DISPONIBLE"
          ) {
            notificar(
              "🏠 Nuevo refugio disponible",
              `${refugio.nombre} está registrado como disponible.`,
              "refugio"
            );
          }

          continue;
        }

        /* SIN CAMBIOS */

        if (anterior.estado === estado) {
          continue;
        }

        /* CASI LLENO */

        if (estado === "CASI_LLENO") {
          notificar(
            "🟡 Refugio casi lleno",
            `${refugio.nombre} alcanzó el 80 % o más de ocupación.`,
            "refugio"
          );

        /* LLENO */

        } else if (estado === "LLENO") {
          notificar(
            "🔴 Refugio lleno",
            `${refugio.nombre} alcanzó su capacidad registrada.`,
            "refugio"
          );

        /* CERRADO */

        } else if (estado === "CERRADO") {
          notificar(
            "🔴 Refugio cerrado",
            `${refugio.nombre} fue marcado como no disponible.`,
            "refugio"
          );

        /* DISPONIBLE */

        } else if (estado === "DISPONIBLE") {
          const libres =
            Number(refugio.capacidad) -
            Number(refugio.ocupacion);

          notificar(
            "🟢 Refugio disponible",
            `${refugio.nombre}: ${libres} cupos registrados.`,
            "refugio"
          );
        }
      }

      refugiosPrevios = nuevos;

      guardar(
        "refugios",
        nuevos
      );

    } catch (error) {
      console.warn(
        "No se pudieron comprobar los refugios:",
        error
      );

    } finally {
      consultandoRefugios = false;
    }
  }

  /* ======================================
     DETENER NOTIFICACIONES
  ====================================== */

  function detener() {
    tokenSesion++;

    if (intervaloConsultas) {
      clearInterval(
        intervaloConsultas
      );
    }

    intervaloConsultas = null;

    if (canal) {
      const canalAnterior = canal;

      canal = null;

      db.removeChannel(
        canalAnterior
      ).catch(error => {
        console.warn(error);
      });
    }

    clearTimeout(
      temporizadorToast
    );

    temporizadorToast = null;

    $n("ahNotificaciones")?.remove();
    $n("ahToastNotificacion")?.remove();

    usuarioId = null;
    avisos = [];
    alertasPrevias = null;
    refugiosPrevios = null;

    alertasPendientes = false;
    consultandoAlertas = false;
    consultandoRefugios = false;
  }

  /* ======================================
     INICIAR SISTEMA DE NOTIFICACIONES
  ====================================== */

  function sincronizar() {
    if (
      sincronizando ||
      typeof db === "undefined" ||
      !db
    ) {
      return;
    }

    sincronizando = true;

    try {
      const usuario =
        usuarioActivo();

      /* USUARIO SIN SESIÓN */

      if (!usuario?.id) {
        if (usuarioId) {
          detener();
        }

        return;
      }

      const id = String(
        usuario.id
      );

      /* MISMO USUARIO */

      if (usuarioId === id) {
        return;
      }

      detener();

      usuarioId = id;

      /* RECUPERAR HISTORIAL */

      const historial =
        leer("avisos");

      avisos = Array.isArray(historial)
        ? historial.slice(0, 60)
        : [];

      alertasPrevias =
        leer("alertas");

      refugiosPrevios =
        leer("refugios");

      /* MOSTRAR CAMPANA */

      interfaz();

      /* CONSULTAS INICIALES */

      revisarAlertas();
      revisarRefugios();

      /* ==================================
         CONEXIÓN SUPABASE REALTIME
      ================================== */

      canal = db.channel(
        `ah-notificaciones-${rol}-${id}-${Date.now()}`
      );

      /* ALERTAS PARA CIUDADANOS */

      if (!esSupervisor) {
        canal.on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "alertas"
          },
          () => {
            revisarAlertas();
          }
        );
      }

      /* REFUGIOS PARA AMBOS PANELES */

      canal.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "refugios_temporales"
        },
        () => {
          revisarRefugios();
        }
      );

      /* SUSCRIPCIÓN */

      canal.subscribe(estado => {
        if (
          estado === "CHANNEL_ERROR" ||
          estado === "TIMED_OUT"
        ) {
          console.warn(
            "Realtime no disponible; se usarán consultas cada 30 segundos."
          );
        }
      });

      /* ==================================
         RESPALDO CADA 30 SEGUNDOS
      ================================== */

      intervaloConsultas = setInterval(
        () => {
          if (!document.hidden) {
            revisarAlertas();
            revisarRefugios();
          }
        },
        30000
      );

    } finally {
      sincronizando = false;
    }
  }

  /* ======================================
     EVENTOS GLOBALES
  ====================================== */

  function iniciar() {
    esSupervisor = Boolean(
      $n("panelSupervisor")
    );

    rol = esSupervisor
      ? "supervisor"
      : "ciudadano";

    /* INICIAR */

    sincronizar();

    /* COMPROBAR CAMBIOS DE SESIÓN */

    setInterval(
      sincronizar,
      2000
    );

    /* ==================================
       NUEVO: CAMBIO DE UBICACIÓN
    ================================== */

    document.addEventListener(
      "ah:ubicacion-actualizada",
      () => {
        if (
          !esSupervisor &&
          usuarioId
        ) {
          revisarAlertas();
        }
      }
    );

    /* ==================================
       REGRESAR A LA PESTAÑA
    ================================== */

    document.addEventListener(
      "visibilitychange",
      () => {
        if (
          !document.hidden &&
          usuarioId
        ) {
          revisarAlertas();
          revisarRefugios();
        }
      }
    );

    /* ==================================
       CERRAR PANEL AL PULSAR AFUERA
    ================================== */

    document.addEventListener(
      "click",
      evento => {
        const raiz =
          $n("ahNotificaciones");

        if (
          raiz &&
          !raiz.contains(evento.target)
        ) {
          const panel =
            $n("ahPanelAvisos");

          if (
            panel &&
            !panel.hidden
          ) {
            panel.hidden = true;

            $n("ahCampana")?.setAttribute(
              "aria-expanded",
              "false"
            );
          }
        }
      }
    );

    /* CERRAR CON ESCAPE */

    document.addEventListener(
      "keydown",
      evento => {
        if (evento.key === "Escape") {
          const panel =
            $n("ahPanelAvisos");

          if (
            panel &&
            !panel.hidden
          ) {
            panel.hidden = true;

            $n("ahCampana")?.setAttribute(
              "aria-expanded",
              "false"
            );
          }
        }
      }
    );
  }

  /* ======================================
     INICIALIZACIÓN SEGURA
  ====================================== */

  if (
    document.readyState === "loading"
  ) {
    document.addEventListener(
      "DOMContentLoaded",
      iniciar,
      {
        once: true
      }
    );

  } else {
    iniciar();
  }

})();

/* ======================================================
   FIN — ALERTA HUAYCO 2026
   NOTIFICACIONES INTELIGENTES
   ====================================================== */
