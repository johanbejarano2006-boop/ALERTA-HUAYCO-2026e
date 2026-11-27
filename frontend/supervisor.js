
"use strict";

/*
  ALERTA HUAYCO 2026
  PANEL SUPERVISOR COMPLETO

  Incluye:
  - Alertas generales y por ubicación
  - Reportes ciudadanos
  - Evidencias fotográficas corregidas
  - Mapas
  - Refugios inteligentes
  - Semáforo de ocupación
  - Monitoreo automático
*/

const SUPABASE_URL =
  "https://lcfjfaicjyjgeskcvsbw.supabase.co";

const SUPABASE_PUBLIC_KEY =
  "sb_publishable__zzMDqsr5LJv98Bd2NBeXg_xoYMHLWi";

const db = window.supabase?.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLIC_KEY
);

const BUCKET_EVIDENCIAS = "evidencias-huaycos";

const $ = id => document.getElementById(id);

let supervisor = null;
let mapaSupervisor = null;
let marcadoresSupervisor = null;
let mapaEditorRefugio = null;
let marcadorEditorRefugio = null;

let reportesActuales = [];
let refugiosActuales = [];

let versionReportes = 0;
let versionRefugios = 0;

let guardandoRefugio = false;
let guardandoAlerta = false;

let intervaloSupervisor = null;
let canalRefugiosSupervisor = null;

const nivelesAnteriores = new Map();

/* ==========================================
   FUNCIONES GENERALES
========================================== */

function crear(tag, contenido = "", clase = "") {
  const elemento = document.createElement(tag);

  elemento.textContent = String(contenido ?? "");

  if (clase) {
    elemento.className = clase;
  }

  return elemento;
}

function mensaje(texto, error = false) {
  const caja = $("mensajeSupervisor");

  if (caja) {
    caja.textContent = texto;
    caja.style.color = error
      ? "#b91c1c"
      : "#15803d";
  }

  console[error ? "error" : "log"](texto);
}

function errorTexto(error) {
  return error?.message || String(error);
}

function fechaBonita(valor) {
  if (!valor) return "Sin fecha";

  const fecha = new Date(valor);

  return Number.isNaN(fecha.getTime())
    ? "Sin fecha"
    : fecha.toLocaleString("es-PE");
}

function coordenadasValidas(lat, lon) {
  return (
    lat !== null &&
    lat !== undefined &&
    lon !== null &&
    lon !== undefined &&
    lat !== "" &&
    lon !== "" &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lon)) &&
    Number(lat) >= -90 &&
    Number(lat) <= 90 &&
    Number(lon) >= -180 &&
    Number(lon) <= 180
  );
}

function normalizar(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/* ==========================================
   ESTILOS DEL SUPERVISOR

   CORRECCIÓN PRINCIPAL:
   LAS FOTOGRAFÍAS YA NO SE AGRANDAN
========================================== */

function instalarEstilosSupervisor() {
  if ($("estilosSemaforoSupervisor")) {
    return;
  }

  const estilo = document.createElement("style");

  estilo.id = "estilosSemaforoSupervisor";

  estilo.textContent = `

    /* ====================================
       TARJETAS DE REPORTES
    ==================================== */

    #listaReportes,
    #listaReportes * {
      box-sizing: border-box;
    }

    #listaReportes .tarjeta-reporte {
      min-width: 0 !important;
      max-width: 100% !important;
      overflow: hidden !important;
      overflow-wrap: anywhere;
    }

    /* ====================================
       PANEL DE FOTOGRAFÍAS
    ==================================== */

    #listaReportes .evidence-panel {
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;

      margin: 14px 0 !important;
      padding: 12px !important;

      background: #f8fafc;
      border: 1px solid #dbe5f0;
      border-radius: 12px;

      overflow: hidden !important;
    }

    #listaReportes .evidence-panel h4 {
      font-size: 14px;
      margin: 0 0 10px;
      color: #123451;
    }

    /* ====================================
       GALERÍA DE MINIATURAS
    ==================================== */

    #listaReportes .evidence-gallery {
      display: grid !important;

      grid-template-columns:
        repeat(
          auto-fill,
          minmax(105px, 1fr)
        ) !important;

      gap: 10px !important;

      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;

      align-items: start !important;
      overflow: hidden !important;
    }

    #listaReportes .evidence-gallery a {
      display: block !important;

      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;

      height: 115px !important;
      max-height: 115px !important;

      overflow: hidden !important;

      border-radius: 9px;
      border: 1px solid #cbd5e1;

      background: #e2e8f0;

      line-height: 0 !important;
      cursor: zoom-in;
    }

    /* ====================================
       LÍMITE ESTRICTO DE IMÁGENES
    ==================================== */

    #listaReportes .evidence-gallery img {
      display: block !important;

      width: 100% !important;
      height: 100% !important;

      max-width: 100% !important;
      max-height: 100% !important;

      min-width: 0 !important;
      min-height: 0 !important;

      object-fit: cover !important;
      object-position: center !important;

      margin: 0 !important;
      padding: 0 !important;
      border: 0 !important;

      transform: none !important;
      aspect-ratio: auto !important;
    }

    #listaReportes .evidence-gallery a:hover {
      outline: 2px solid #2563eb;
      outline-offset: 1px;
    }

    #listaReportes .evidence-empty {
      color: #64748b;
      font-size: 13px;
    }

    /* ====================================
       ALERTAS DE CAPACIDAD
    ==================================== */

    .ah-aviso-capacidad {
      padding: 18px;
      margin: 14px 0 22px;

      background: #fffbeb;

      border: 1px solid #fcd34d;
      border-left: 5px solid #f59e0b;

      border-radius: 14px;
      color: #78350f;
    }

    .ah-aviso-capacidad h3 {
      margin: 0 0 10px;
      color: #92400e;
    }

    .ah-aviso-capacidad p {
      margin: 7px 0;
      line-height: 1.6;
    }

    .ah-aviso-capacidad.critico {
      background: #fef2f2;
      border-color: #fca5a5;
      border-left-color: #dc2626;
      color: #991b1b;
    }

    /* ====================================
       TARJETAS DE REFUGIOS
    ==================================== */

    .ah-refugio-card {
      display: flex;
      flex-direction: column;
      gap: 11px;

      min-width: 0;
      padding: 20px;

      border: 1px solid #dbe5f0;
      border-left: 5px solid #16a34a;

      border-radius: 16px;
      background: white;

      overflow-wrap: anywhere;
    }

    .ah-refugio-card.amarillo {
      border-left-color: #f59e0b;
    }

    .ah-refugio-card.rojo {
      border-left-color: #dc2626;
    }

    .ah-refugio-card.gris {
      border-left-color: #64748b;
    }

    .ah-refugio-card h3 {
      margin: 0;
      color: #102f50;
    }

    .ah-refugio-card p {
      margin: 0;
      line-height: 1.6;
    }

    /* ====================================
       ESTADOS
    ==================================== */

    .ah-estado {
      align-self: flex-start;
      display: inline-flex;

      padding: 7px 12px;
      border-radius: 30px;

      font-size: 12px;
      font-weight: 800;
    }

    .ah-estado.verde {
      background: #dcfce7;
      color: #166534;
    }

    .ah-estado.amarillo {
      background: #fef3c7;
      color: #92400e;
    }

    .ah-estado.rojo {
      background: #fee2e2;
      color: #991b1b;
    }

    .ah-estado.gris {
      background: #e2e8f0;
      color: #334155;
    }

    /* ====================================
       BARRA DE OCUPACIÓN
    ==================================== */

    .ah-barra {
      height: 13px;
      width: 100%;

      background: #e2e8f0;
      border-radius: 20px;

      overflow: hidden;
    }

    .ah-progreso {
      height: 100%;
      background: #16a34a;
      transition: width .3s;
    }

    .ah-progreso.amarillo {
      background: #f59e0b;
    }

    .ah-progreso.rojo {
      background: #dc2626;
    }

    /* ====================================
       BOTONES DE REFUGIOS
    ==================================== */

    .ah-acciones {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;

      margin-top: auto;
      padding-top: 10px;
    }

    .ah-acciones button {
      flex: 1 1 130px;
      min-height: 43px;
      white-space: normal;
    }

    /* ====================================
       NOTIFICACIÓN FLOTANTE
    ==================================== */

    .ah-toast {
      position: fixed;

      right: 20px;
      bottom: 20px;

      z-index: 99999;

      width: min(
        380px,
        calc(100vw - 40px)
      );

      padding: 18px;
      border-radius: 14px;

      background: #7f1d1d;
      color: white;

      box-shadow:
        0 15px 35px rgba(0,0,0,.2);

      line-height: 1.6;
      font-weight: 700;
    }

    .ah-resumen-refugios {
      grid-column: 1 / -1;

      padding: 18px;

      background: white;
      border: 1px solid #dbe5f0;
      border-radius: 14px;

      line-height: 1.7;
    }

    /* ====================================
       ADAPTACIÓN A CELULARES
    ==================================== */

    @media (max-width: 520px) {
      #listaReportes .evidence-gallery {
        grid-template-columns:
          repeat(
            2,
            minmax(0, 1fr)
          ) !important;
      }
    }
  `;

  document.head.append(estilo);
}

/* ==========================================
   ANÁLISIS DE REFUGIOS
========================================== */

function analizarRefugio(refugio) {
  const capacidad = Number(refugio.capacidad);
  const ocupacion = Number(refugio.ocupacion);

  const datosValidos =
    Number.isInteger(capacidad) &&
    capacidad > 0 &&
    refugio.ocupacion !== null &&
    refugio.ocupacion !== undefined &&
    refugio.ocupacion !== "" &&
    Number.isInteger(ocupacion) &&
    ocupacion >= 0 &&
    ocupacion <= capacidad;

  const porcentaje = datosValidos
    ? (ocupacion / capacidad) * 100
    : null;

  const libres = datosValidos
    ? capacidad - ocupacion
    : null;

  let estado;
  let color;

  if (refugio.disponible !== true) {
    estado = "CERRADO";
    color = "rojo";

  } else if (!datosValidos) {
    estado = "SIN_DATOS";
    color = "gris";

  } else if (porcentaje >= 100) {
    estado = "LLENO";
    color = "rojo";

  } else if (porcentaje >= 80) {
    estado = "CASI_LLENO";
    color = "amarillo";

  } else {
    estado = "DISPONIBLE";
    color = "verde";
  }

  return {
    capacidad,
    ocupacion,
    datosValidos,
    porcentaje,
    libres,
    estado,
    color
  };
}

function textoEstado(estado) {
  const nombres = {
    DISPONIBLE: "🟢 Disponible",
    CASI_LLENO: "🟡 Casi lleno",
    LLENO: "🔴 Lleno",
    CERRADO: "🔴 Cerrado",
    SIN_DATOS: "⚪ Sin datos confirmados"
  };

  return nombres[estado] || estado;
}

/* ==========================================
   AVISOS DE OCUPACIÓN
========================================== */

function mostrarToastCapacidad(texto) {
  let toast = $("toastCapacidadSupervisor");

  if (!toast) {
    toast = crear(
      "div",
      "",
      "ah-toast"
    );

    toast.id = "toastCapacidadSupervisor";

    document.body.append(toast);
  }

  toast.textContent = texto;
  toast.hidden = false;

  clearTimeout(
    mostrarToastCapacidad.temporizador
  );

  mostrarToastCapacidad.temporizador =
    setTimeout(() => {
      toast.hidden = true;
    }, 9000);
}

function nivelAlerta(estado) {
  if (estado === "CASI_LLENO") return 1;
  if (estado === "LLENO") return 2;

  return 0;
}

function detectarCambiosCapacidad(refugios) {
  const idsActuales = new Set();

  for (const refugio of refugios) {
    const id = String(refugio.id);

    idsActuales.add(id);

    const nivel = nivelAlerta(
      analizarRefugio(refugio).estado
    );

    const anterior = nivelesAnteriores.get(id);

    if (
      anterior !== undefined &&
      nivel > anterior &&
      nivel > 0
    ) {
      mostrarToastCapacidad(
        nivel === 2
          ? "🔴 REFUGIO LLENO: " +
            refugio.nombre +
            ". Se alcanzó el 100 % de ocupación registrada."
          : "🟡 REFUGIO CASI LLENO: " +
            refugio.nombre +
            ". La ocupación alcanzó el 80 % o más."
      );
    }

    nivelesAnteriores.set(id, nivel);
  }

  for (const id of nivelesAnteriores.keys()) {
    if (!idsActuales.has(id)) {
      nivelesAnteriores.delete(id);
    }
  }
}

function pintarPanelAvisos(refugios) {
  const avisos = refugios
    .map(refugio => ({
      refugio,
      datos: analizarRefugio(refugio)
    }))
    .filter(item =>
      item.datos.estado === "CASI_LLENO" ||
      item.datos.estado === "LLENO"
    );

  for (const seccion of ["inicio", "refugios"]) {
    const contenedor = $("seccion-" + seccion);

    if (!contenedor) continue;

    let panel = $("avisosCapacidad-" + seccion);

    if (!panel) {
      panel = crear("div");
      panel.id = "avisosCapacidad-" + seccion;

      contenedor.prepend(panel);
    }

    panel.replaceChildren();
    panel.hidden = !avisos.length;

    if (!avisos.length) continue;

    panel.className = "ah-aviso-capacidad";

    if (
      avisos.some(
        item => item.datos.estado === "LLENO"
      )
    ) {
      panel.classList.add("critico");
    }

    panel.append(
      crear(
        "h3",
        "⚠️ Alertas de capacidad de refugios"
      )
    );

    for (const { refugio, datos } of avisos) {
      panel.append(
        crear(
          "p",
          textoEstado(datos.estado) +
            " — " +
            refugio.nombre +
            " | Ocupación: " +
            datos.ocupacion +
            "/" +
            datos.capacidad +
            " (" +
            datos.porcentaje.toFixed(1) +
            "%)" +
            " | Cupos registrados: " +
            datos.libres
        )
      );
    }

    panel.append(
      crear(
        "small",
        "Avisos basados en datos registrados. " +
          "No son alertas oficiales de huayco."
      )
    );
  }
}

/* ==========================================
   VERIFICACIÓN DE SUPERVISOR
========================================== */

async function verificarSupervisor() {
  try {
    const {
      data: auth,
      error: errorAuth
    } = await db.auth.getUser();

    if (errorAuth) throw errorAuth;

    if (!auth?.user) {
      location.href = "index.html";
      return;
    }

    const {
      data: perfil,
      error: errorPerfil
    } = await db
      .from("usuarios")
      .select("nombre, rol_id")
      .eq("id", auth.user.id)
      .single();

    if (errorPerfil) throw errorPerfil;

    const {
      data: rol,
      error: errorRol
    } = await db
      .from("roles")
      .select("nombre")
      .eq("id", perfil.rol_id)
      .single();

    if (errorRol) throw errorRol;

    if (
      String(rol.nombre).toUpperCase() !==
      "SUPERVISOR"
    ) {
      $("pantallaCarga").textContent =
        "Acceso denegado: cuenta sin rol de supervisor.";

      return;
    }

    supervisor = auth.user;

    $("nombreSupervisor").textContent =
      perfil.nombre || "Supervisor";

    $("pantallaCarga").hidden = true;
    $("panelSupervisor").hidden = false;

    mostrarSeccion("inicio");

    await Promise.all([
      cargarEstadisticas(),
      cargarAlertas(),
      cargarReportes(),
      cargarRefugios()
    ]);

    iniciarMonitoreoSupervisor();

  } catch (error) {
    $("pantallaCarga").textContent =
      "Error de acceso: " + errorTexto(error);

    mensaje(errorTexto(error), true);
  }
}

/* ==========================================
   NAVEGACIÓN
========================================== */

function mostrarSeccion(nombre) {
  for (const seccion of [
    "inicio",
    "alertas",
    "reportes",
    "refugios"
  ]) {
    const elemento = $("seccion-" + seccion);

    if (elemento) {
      elemento.hidden = seccion !== nombre;
    }
  }

  document.querySelectorAll(
    ".sidebar-nav button[data-seccion]"
  ).forEach(boton => {
    boton.classList.toggle(
      "activo",
      boton.dataset.seccion === nombre
    );
  });

  if (!supervisor) return;

  if (nombre === "inicio") {
    cargarEstadisticas();
  }

  if (nombre === "alertas") {
    cargarAlertas();
  }

  if (nombre === "refugios") {
    cargarRefugios();
  }

  if (nombre === "reportes") {
    cargarReportes();

    setTimeout(() => {
      prepararMapaSupervisor();

      mapaSupervisor?.invalidateSize(true);
    }, 300);
  }
}

/* ==========================================
   ESTADÍSTICAS
========================================== */

async function cargarEstadisticas() {
  const tablas = [
    ["alertas", "totalAlertas"],
    ["reportes", "totalReportes"],
    ["refugios_temporales", "totalRefugios"]
  ];

  await Promise.all(
    tablas.map(async ([tabla, id]) => {
      const caja = $(id);

      if (!caja) return;

      const { count, error } = await db
        .from(tabla)
        .select("*", {
          count: "exact",
          head: true
        });

      caja.textContent = error
        ? "—"
        : String(count ?? 0);
    })
  );
}

/* ==========================================
   CONSULTAR ALERTAS
========================================== */

async function cargarAlertas() {
  const lista = $("listaAlertas");

  if (!lista) return;

  lista.replaceChildren(
    crear("p", "Cargando alertas...")
  );

  try {
    const { data, error } = await db
      .from("alertas")
      .select(
        "id, titulo, descripcion, ubicacion, " +
        "nivel_riesgo, estado, fecha, " +
        "latitud, longitud, radio_metros"
      )
      .order("fecha", {
        ascending: false
      })
      .limit(100);

    if (error) throw error;

    lista.replaceChildren();

    if (!data?.length) {
      lista.append(
        crear("p", "No hay alertas.")
      );

      return;
    }

    for (const alerta of data) {
      const tarjeta = crear(
        "article",
        "",
        "tarjeta-alerta"
      );

      tarjeta.append(
        crear("h3", "🚨 " + alerta.titulo),
        crear("p", alerta.descripcion),
        crear("p", "📍 " + alerta.ubicacion),
        crear(
          "p",
          "Riesgo: " + alerta.nivel_riesgo
        ),
        crear(
          "small",
          fechaBonita(alerta.fecha)
        )
      );

      const tieneZona =
        coordenadasValidas(
          alerta.latitud,
          alerta.longitud
        ) &&
        Number.isInteger(
          Number(alerta.radio_metros)
        ) &&
        Number(alerta.radio_metros) >= 100;

      tarjeta.append(
        crear(
          "p",
          tieneZona
            ? "🗺️ Alerta por zona: radio de " +
              alerta.radio_metros +
              " m (" +
              Number(alerta.latitud).toFixed(5) +
              ", " +
              Number(alerta.longitud).toFixed(5) +
              ")"
            : "📢 Alerta general"
        )
      );

      const selector =
        document.createElement("select");

      for (const estado of [
        "ACTIVA",
        "EN_REVISION",
        "RESUELTA"
      ]) {
        selector.add(
          new Option(
            estado.replaceAll("_", " "),
            estado
          )
        );
      }

      selector.value = alerta.estado;

      const boton = crear(
        "button",
        "Guardar estado"
      );

      boton.type = "button";

      boton.addEventListener(
        "click",
        async () => {
          boton.disabled = true;

          try {
            const {
              data: actualizado,
              error
            } = await db
              .from("alertas")
              .update({
                estado: selector.value
              })
              .eq("id", alerta.id)
              .select("id");

            if (error) throw error;

            if (!actualizado?.length) {
              throw new Error(
                "No se actualizó la alerta."
              );
            }

            mensaje("Alerta actualizada.");

            await cargarAlertas();

          } catch (error) {
            mensaje(errorTexto(error), true);

          } finally {
            boton.disabled = false;
          }
        }
      );

      tarjeta.append(selector, boton);
      lista.append(tarjeta);
    }

  } catch (error) {
    lista.replaceChildren(
      crear("p", errorTexto(error))
    );
  }
}

/* ==========================================
   CREAR ALERTAS
========================================== */

async function crearAlerta(evento) {
  evento.preventDefault();

  if (!supervisor || guardandoAlerta) {
    return;
  }

  const titulo =
    $("alertaTitulo").value.trim();

  const descripcion =
    $("alertaDescripcion").value.trim();

  const ubicacion =
    $("alertaUbicacion").value.trim();

  const nivel_riesgo =
    $("alertaRiesgo").value;

  if (
    !titulo ||
    !descripcion ||
    !ubicacion ||
    !nivel_riesgo
  ) {
    mensaje(
      "Completa los campos de la alerta.",
      true
    );

    return;
  }

  let datosZona;

  try {
    if (window.AHZonas?.datosAlerta) {
      datosZona =
        window.AHZonas.datosAlerta();

    } else if (
      $("ahAlcanceAlerta")?.value === "ZONA"
    ) {
      throw new Error(
        "Falta cargar zonas-riesgo.js " +
        "para publicar por zona."
      );

    } else {
      datosZona = {
        latitud: null,
        longitud: null,
        radio_metros: null
      };
    }

  } catch (error) {
    mensaje(errorTexto(error), true);
    return;
  }

  guardandoAlerta = true;

  const boton =
    $("formNuevaAlerta")?.querySelector(
      '[type="submit"]'
    );

  if (boton) {
    boton.disabled = true;
  }

  try {
    const {
      data: insertada,
      error
    } = await db
      .from("alertas")
      .insert({
        titulo,
        descripcion,
        ubicacion,
        nivel_riesgo,
        estado: "ACTIVA",
        creado_por: supervisor.id,
        ...datosZona
      })
      .select("id");

    if (error) throw error;

    if (!insertada?.length) {
      throw new Error(
        "Supabase no confirmó la publicación."
      );
    }

    $("formNuevaAlerta").reset();
    $("formNuevaAlerta").hidden = true;

    mensaje(
      "Alerta publicada correctamente."
    );

    await Promise.all([
      cargarAlertas(),
      cargarEstadisticas()
    ]);

  } catch (error) {
    mensaje(errorTexto(error), true);

  } finally {
    guardandoAlerta = false;

    if (boton) {
      boton.disabled = false;
    }
  }
}

/* ==========================================
   CONSULTAR FOTOGRAFÍAS DE SUPABASE
========================================== */

async function consultarEvidencias(reportes) {
  const agrupadas = new Map();

  if (!reportes.length) {
    return agrupadas;
  }

  const { data, error } = await db
    .from("evidencias_reportes")
    .select(
      "id, reporte_id, ruta_archivo, " +
      "nombre_archivo, creado_en"
    )
    .in(
      "reporte_id",
      reportes.map(r => r.id)
    )
    .order("creado_en", {
      ascending: true
    });

  if (error) throw error;

  for (const evidencia of data || []) {
    if (!agrupadas.has(evidencia.reporte_id)) {
      agrupadas.set(
        evidencia.reporte_id,
        []
      );
    }

    agrupadas
      .get(evidencia.reporte_id)
      .push(evidencia);
  }

  return agrupadas;
}

/* ==========================================
   MOSTRAR FOTOGRAFÍAS CORRECTAMENTE

   - Miniaturas de 115 px
   - Sin imágenes gigantes
   - Enlace para abrir foto completa
   - Control de errores
========================================== */

async function agregarEvidencias(
  tarjeta,
  evidencias
) {
  const panel = crear(
    "div",
    "",
    "evidence-panel"
  );

  panel.append(
    crear(
      "h4",
      "📸 Evidencias fotográficas"
    )
  );

  tarjeta.append(panel);

  if (!evidencias.length) {
    panel.append(
      crear(
        "p",
        "Sin fotografías adjuntas.",
        "evidence-empty"
      )
    );

    return;
  }

  const galeria = crear(
    "div",
    "",
    "evidence-gallery"
  );

  panel.append(galeria);

  const resultados = await Promise.all(
    evidencias.map(async evidencia => {
      try {
        const {
          data,
          error
        } = await db.storage
          .from(BUCKET_EVIDENCIAS)
          .createSignedUrl(
            evidencia.ruta_archivo,
            3600
          );

        if (error) throw error;

        if (!data?.signedUrl) {
          throw new Error(
            "No se obtuvo enlace firmado."
          );
        }

        const enlace =
          document.createElement("a");

        enlace.href = data.signedUrl;
        enlace.target = "_blank";

        enlace.rel =
          "noopener noreferrer";

        enlace.title =
          "Abrir fotografía completa";

        const imagen =
          document.createElement("img");

        imagen.src = data.signedUrl;

        imagen.loading = "lazy";
        imagen.decoding = "async";

        imagen.alt =
          evidencia.nombre_archivo ||
          "Fotografía de evidencia";

        imagen.addEventListener(
          "error",
          () => {
            enlace.replaceChildren(
              crear(
                "span",
                "Imagen no disponible"
              )
            );

            enlace.style.display = "grid";
            enlace.style.placeItems = "center";
            enlace.style.lineHeight = "1.3";
            enlace.style.padding = "8px";
          },
          { once: true }
        );

        enlace.append(imagen);

        return enlace;

      } catch (error) {
        console.warn(
          "No se pudo cargar una evidencia:",
          error
        );

        return crear(
          "p",
          "No se pudo mostrar una fotografía.",
          "evidence-empty"
        );
      }
    })
  );

  galeria.append(...resultados);
}

/* ==========================================
   CARGAR REPORTES CIUDADANOS
========================================== */

async function cargarReportes() {
  const lista = $("listaReportes");

  if (!lista) return;

  const version = ++versionReportes;

  lista.replaceChildren(
    crear("p", "Cargando reportes...")
  );

  try {
    const {
      data,
      error
    } = await db
      .from("reportes")
      .select(
        "id, descripcion, ubicacion, latitud, " +
        "longitud, estado, fecha"
      )
      .order("fecha", {
        ascending: false
      })
      .limit(100);

    if (error) throw error;

    if (version !== versionReportes) {
      return;
    }

    reportesActuales = data || [];

    let evidencias = new Map();
    let errorEvidencias = null;

    try {
      evidencias =
        await consultarEvidencias(
          reportesActuales
        );

    } catch (error) {
      errorEvidencias = error;
    }

    if (version !== versionReportes) {
      return;
    }

    lista.replaceChildren();

    for (const reporte of reportesActuales) {
      if (version !== versionReportes) {
        return;
      }

      const tarjeta = crear(
        "article",
        "",
        "tarjeta-reporte"
      );

      tarjeta.append(
        crear(
          "h3",
          "📋 Reporte #" + reporte.id
        ),
        crear("p", reporte.descripcion),
        crear(
          "p",
          "📍 " + reporte.ubicacion
        ),
        crear(
          "p",
          "Estado: " + reporte.estado
        ),
        crear(
          "small",
          fechaBonita(reporte.fecha)
        )
      );

      /* ==================================
         VER UBICACIÓN EN EL MAPA
      ================================== */

      if (
        coordenadasValidas(
          reporte.latitud,
          reporte.longitud
        )
      ) {
        const botonMapa = crear(
          "button",
          "📍 Ver ubicación en el mapa"
        );

        botonMapa.type = "button";

        botonMapa.addEventListener(
          "click",
          () => {
            mostrarSeccion("reportes");

            setTimeout(() => {
              prepararMapaSupervisor();

              mapaSupervisor?.setView(
                [
                  Number(reporte.latitud),
                  Number(reporte.longitud)
                ],
                16
              );

              $("mapaSupervisor")
                ?.scrollIntoView({
                  behavior: "smooth",
                  block: "center"
                });

            }, 350);
          }
        );

        tarjeta.append(botonMapa);
      }

      /* ==================================
         FOTOGRAFÍAS DEL REPORTE
      ================================== */

      if (errorEvidencias) {
        tarjeta.append(
          crear(
            "p",
            "No se pudieron consultar las evidencias: " +
              errorTexto(errorEvidencias)
          )
        );

      } else {
        await agregarEvidencias(
          tarjeta,
          evidencias.get(reporte.id) || []
        );
      }

      if (version !== versionReportes) {
        return;
      }

      /* ==================================
         ACTUALIZAR ESTADO
      ================================== */

      const selector =
        document.createElement("select");

      for (const estado of [
        "PENDIENTE",
        "EN_REVISION",
        "ATENDIDO",
        "DESCARTADO"
      ]) {
        selector.add(
          new Option(
            estado.replaceAll("_", " "),
            estado
          )
        );
      }

      selector.value = reporte.estado;

      const boton = crear(
        "button",
        "Actualizar estado"
      );

      boton.type = "button";

      boton.addEventListener(
        "click",
        async () => {
          boton.disabled = true;

          try {
            const {
              data: actualizado,
              error
            } = await db
              .from("reportes")
              .update({
                estado: selector.value
              })
              .eq("id", reporte.id)
              .select("id");

            if (error) throw error;

            if (!actualizado?.length) {
              throw new Error(
                "No se actualizó el reporte."
              );
            }

            mensaje(
              "Reporte actualizado."
            );

            await Promise.all([
              cargarReportes(),
              cargarEstadisticas()
            ]);

          } catch (error) {
            mensaje(
              errorTexto(error),
              true
            );

          } finally {
            boton.disabled = false;
          }
        }
      );

      tarjeta.append(selector, boton);
      lista.append(tarjeta);
    }

    if (!reportesActuales.length) {
      lista.append(
        crear("p", "No hay reportes.")
      );
    }

    if (version === versionReportes) {
      actualizarMapaSupervisor(
        reportesActuales
      );
    }

  } catch (error) {
    if (version === versionReportes) {
      lista.replaceChildren(
        crear(
          "p",
          errorTexto(error)
        )
      );
    }
  }
}

/* ==========================================
   MAPA DE REPORTES
========================================== */

function prepararMapaSupervisor() {
  if (
    !window.L ||
    !$("mapaSupervisor")
  ) {
    return;
  }

  if (mapaSupervisor) {
    mapaSupervisor.invalidateSize(true);
    return;
  }

  mapaSupervisor = L.map(
    "mapaSupervisor",
    {
      center: [-11.94, -76.70],
      zoom: 12
    }
  );

  L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap"
    }
  ).addTo(mapaSupervisor);

  marcadoresSupervisor =
    L.featureGroup().addTo(
      mapaSupervisor
    );

  actualizarMapaSupervisor(
    reportesActuales
  );
}

function actualizarMapaSupervisor(reportes) {
  if (
    !mapaSupervisor ||
    !marcadoresSupervisor
  ) {
    return;
  }

  marcadoresSupervisor.clearLayers();

  for (const reporte of reportes) {
    if (
      !coordenadasValidas(
        reporte.latitud,
        reporte.longitud
      )
    ) {
      continue;
    }

    const marcador = L.circleMarker(
      [
        Number(reporte.latitud),
        Number(reporte.longitud)
      ],
      {
        radius: 9,
        color: "#b91c1c",
        fillColor: "#f97316",
        fillOpacity: 0.85
      }
    );

    const popup = crear("div");

    popup.append(
      crear(
        "strong",
        "Reporte #" + reporte.id
      ),
      crear(
        "p",
        reporte.ubicacion
      ),
      crear(
        "p",
        "Estado: " + reporte.estado
      )
    );

    marcador.bindPopup(popup);

    marcador.addTo(
      marcadoresSupervisor
    );
  }

  if (
    marcadoresSupervisor.getLayers().length
  ) {
    mapaSupervisor.fitBounds(
      marcadoresSupervisor.getBounds(),
      {
        padding: [35, 35],
        maxZoom: 14
      }
    );
  }
}

/* ==========================================
   MAPA EDITOR DE REFUGIOS
========================================== */

function prepararMapaEditorRefugio() {
  if (
    !window.L ||
    !$("mapaEditorRefugio")
  ) {
    return;
  }

  if (mapaEditorRefugio) {
    mapaEditorRefugio.invalidateSize(true);
    return;
  }

  mapaEditorRefugio = L.map(
    "mapaEditorRefugio",
    {
      center: [-11.94, -76.70],
      zoom: 12
    }
  );

  L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap"
    }
  ).addTo(mapaEditorRefugio);

  mapaEditorRefugio.on(
    "click",
    evento => {
      colocarMarcadorRefugio(
        evento.latlng.lat,
        evento.latlng.lng,
        true
      );
    }
  );
}

function colocarMarcadorRefugio(
  lat,
  lon,
  actualizarCampos = true
) {
  if (
    !mapaEditorRefugio ||
    !coordenadasValidas(lat, lon)
  ) {
    return;
  }

  const posicion = [
    Number(lat),
    Number(lon)
  ];

  if (!marcadorEditorRefugio) {
    marcadorEditorRefugio = L.marker(
      posicion,
      {
        draggable: true
      }
    ).addTo(mapaEditorRefugio);

    marcadorEditorRefugio.on(
      "dragend",
      () => {
        const punto =
          marcadorEditorRefugio.getLatLng();

        $("refLatitud").value =
          punto.lat.toFixed(6);

        $("refLongitud").value =
          punto.lng.toFixed(6);
      }
    );

  } else {
    marcadorEditorRefugio.setLatLng(
      posicion
    );
  }

  if (actualizarCampos) {
    $("refLatitud").value =
      Number(lat).toFixed(6);

    $("refLongitud").value =
      Number(lon).toFixed(6);
  }

  mapaEditorRefugio.setView(
    posicion,
    Math.max(
      mapaEditorRefugio.getZoom(),
      15
    )
  );
}

function sincronizarMapaRefugio() {
  const lat =
    $("refLatitud").value.trim();

  const lon =
    $("refLongitud").value.trim();

  if (!lat || !lon) {
    if (
      marcadorEditorRefugio &&
      mapaEditorRefugio
    ) {
      mapaEditorRefugio.removeLayer(
        marcadorEditorRefugio
      );

      marcadorEditorRefugio = null;
    }

    return;
  }

  if (coordenadasValidas(lat, lon)) {
    colocarMarcadorRefugio(
      lat,
      lon,
      false
    );
  }
}

/* ==========================================
   PREVISUALIZACIÓN DE CUPOS
========================================== */

function actualizarCuposPreview() {
  const caja = $("refCuposPreview");

  if (!caja) return;

  const capacidad = Number(
    $("refCapacidad").value
  );

  const ocupacion = Number(
    $("refOcupacion").value
  );

  if (
    !$("refCapacidad").value ||
    !$("refOcupacion").value ||
    !Number.isInteger(capacidad) ||
    !Number.isInteger(ocupacion) ||
    capacidad <= 0 ||
    ocupacion < 0 ||
    ocupacion > capacidad
  ) {
    caja.textContent =
      "Ingresa capacidad y ocupación válidas.";

    caja.style.background = "#fef2f2";
    caja.style.color = "#991b1b";

    return;
  }

  const datos = analizarRefugio({
    capacidad,
    ocupacion,
    disponible:
      $("refDisponible").checked
  });

  caja.textContent =
    textoEstado(datos.estado) +
    " | Cupos libres: " +
    datos.libres +
    " | Ocupación: " +
    datos.porcentaje.toFixed(1) +
    "%";

  caja.style.background =
    datos.color === "verde"
      ? "#dcfce7"
      : datos.color === "amarillo"
      ? "#fef3c7"
      : "#fee2e2";

  caja.style.color =
    datos.color === "verde"
      ? "#166534"
      : datos.color === "amarillo"
      ? "#92400e"
      : "#991b1b";
}

/* ==========================================
   ABRIR FORMULARIO DE REFUGIOS
========================================== */

function abrirFormularioRefugio(
  refugio = null
) {
  if (!supervisor) return;

  const form = $("formNuevoRefugio");

  if (!form) return;

  form.reset();

  $("refugioEditandoId").value =
    refugio?.id || "";

  $("refNombre").value =
    refugio?.nombre || "";

  $("refDireccion").value =
    refugio?.direccion || "";

  $("refCapacidad").value =
    refugio?.capacidad ?? "";

  $("refOcupacion").value =
    refugio?.ocupacion ?? 0;

  $("refLatitud").value =
    refugio?.latitud ?? "";

  $("refLongitud").value =
    refugio?.longitud ?? "";

  $("refDisponible").checked =
    refugio
      ? Boolean(refugio.disponible)
      : true;

  $("tituloFormularioRefugio").textContent =
    refugio
      ? "✏️ Editar refugio inteligente"
      : "🏠 Registrar refugio inteligente";

  $("btnGuardarRefugio").textContent =
    refugio
      ? "💾 Guardar cambios"
      : "💾 Guardar refugio";

  form.hidden = false;

  actualizarCuposPreview();

  setTimeout(() => {
    prepararMapaEditorRefugio();

    mapaEditorRefugio?.invalidateSize(true);

    if (
      refugio &&
      coordenadasValidas(
        refugio.latitud,
        refugio.longitud
      )
    ) {
      colocarMarcadorRefugio(
        refugio.latitud,
        refugio.longitud,
        false
      );

    } else if (mapaEditorRefugio) {
      if (marcadorEditorRefugio) {
        mapaEditorRefugio.removeLayer(
          marcadorEditorRefugio
        );

        marcadorEditorRefugio = null;
      }

      mapaEditorRefugio.setView(
        [-11.94, -76.70],
        12
      );
    }
  }, 200);

  form.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

/* ==========================================
   CERRAR FORMULARIO DE REFUGIOS
========================================== */

function cerrarFormularioRefugio() {
  const form = $("formNuevoRefugio");

  if (!form) return;

  form.reset();
  form.hidden = true;

  $("refugioEditandoId").value = "";
  $("refOcupacion").value = "0";

  $("tituloFormularioRefugio").textContent =
    "🏠 Registrar refugio inteligente";

  $("btnGuardarRefugio").textContent =
    "💾 Guardar refugio";
}

/* ==========================================
   VALIDAR REFUGIOS DUPLICADOS
========================================== */

async function existeDuplicado(
  nombre,
  direccion,
  idActual = ""
) {
  const { data, error } = await db
    .from("refugios_temporales")
    .select("id, nombre, direccion")
    .limit(1000);

  if (error) throw error;

  const nombreN = normalizar(nombre);
  const direccionN = normalizar(direccion);

  const original = refugiosActuales.find(
    r =>
      String(r.id) === String(idActual)
  );

  if (
    original &&
    normalizar(original.nombre) === nombreN &&
    normalizar(original.direccion) === direccionN
  ) {
    return false;
  }

  return (data || []).some(
    r =>
      String(r.id) !== String(idActual) &&
      normalizar(r.nombre) === nombreN &&
      normalizar(r.direccion) === direccionN
  );
}

/* ==========================================
   GUARDAR REFUGIOS
========================================== */

async function guardarRefugio(evento) {
  evento.preventDefault();

  if (!supervisor || guardandoRefugio) {
    return;
  }

  const id =
    $("refugioEditandoId").value.trim();

  const nombre =
    $("refNombre").value.trim();

  const direccion =
    $("refDireccion").value.trim();

  const capacidad = Number(
    $("refCapacidad").value
  );

  const ocupacion = Number(
    $("refOcupacion").value
  );

  const latTexto =
    $("refLatitud").value.trim();

  const lonTexto =
    $("refLongitud").value.trim();

  const disponible =
    $("refDisponible").checked;

  const latitud = latTexto
    ? Number(latTexto)
    : null;

  const longitud = lonTexto
    ? Number(lonTexto)
    : null;

  /* VALIDACIONES */

  if (!nombre || !direccion) {
    mensaje(
      "Completa nombre y dirección.",
      true
    );

    return;
  }

  if (
    !$("refCapacidad").value ||
    !Number.isInteger(capacidad) ||
    capacidad <= 0
  ) {
    mensaje("Capacidad inválida.", true);
    return;
  }

  if (
    $("refOcupacion").value.trim() === "" ||
    !Number.isInteger(ocupacion) ||
    ocupacion < 0 ||
    ocupacion > capacidad
  ) {
    mensaje(
      "La ocupación debe estar entre 0 y la capacidad.",
      true
    );

    return;
  }

  if (
    (latitud === null) !==
      (longitud === null) ||
    (
      latitud !== null &&
      !coordenadasValidas(
        latitud,
        longitud
      )
    )
  ) {
    mensaje("Coordenadas inválidas.", true);
    return;
  }

  guardandoRefugio = true;

  const boton = $("btnGuardarRefugio");

  boton.disabled = true;

  try {
    if (
      await existeDuplicado(
        nombre,
        direccion,
        id
      )
    ) {
      throw new Error(
        "Ya existe otro refugio con el mismo nombre y dirección."
      );
    }

    const datos = {
      nombre,
      direccion,
      capacidad,
      ocupacion,
      latitud,
      longitud,
      disponible
    };

    let resultado;

    if (id) {
      resultado = await db
        .from("refugios_temporales")
        .update(datos)
        .eq("id", id)
        .select("id");

    } else {
      resultado = await db
        .from("refugios_temporales")
        .insert({
          ...datos,
          registrado_por: supervisor.id
        })
        .select("id");
    }

    if (resultado.error) {
      throw resultado.error;
    }

    if (!resultado.data?.length) {
      throw new Error(
        "Supabase no confirmó el guardado."
      );
    }

    cerrarFormularioRefugio();

    mensaje(
      "Refugio guardado correctamente."
    );

    await Promise.all([
      cargarRefugios(),
      cargarEstadisticas()
    ]);

  } catch (error) {
    mensaje(errorTexto(error), true);

  } finally {
    guardandoRefugio = false;
    boton.disabled = false;
  }
}

/* ==========================================
   CARGAR REFUGIOS INTELIGENTES
========================================== */

async function cargarRefugios() {
  const lista = $("listaRefugios");

  if (!lista || !supervisor) {
    return;
  }

  const version = ++versionRefugios;

  try {
    const { data, error } = await db
      .from("refugios_temporales")
      .select(
        "id, nombre, direccion, capacidad, " +
        "ocupacion, latitud, longitud, disponible"
      )
      .order("nombre")
      .limit(100);

    if (error) throw error;

    if (version !== versionRefugios) {
      return;
    }

    refugiosActuales = data || [];

    detectarCambiosCapacidad(
      refugiosActuales
    );

    pintarPanelAvisos(
      refugiosActuales
    );

    lista.replaceChildren();

    /* CONTADORES */

    const conteos = {
      DISPONIBLE: 0,
      CASI_LLENO: 0,
      LLENO: 0,
      CERRADO: 0,
      SIN_DATOS: 0
    };

    for (const refugio of refugiosActuales) {
      conteos[
        analizarRefugio(refugio).estado
      ]++;
    }

    const resumen = crear(
      "div",
      "",
      "ah-resumen-refugios"
    );

    resumen.append(
      crear(
        "strong",
        "🏠 Total: " +
          refugiosActuales.length +
          " | 🟢 Disponibles: " +
          conteos.DISPONIBLE +
          " | 🟡 Casi llenos: " +
          conteos.CASI_LLENO +
          " | 🔴 Llenos: " +
          conteos.LLENO +
          " | Cerrados: " +
          conteos.CERRADO +
          " | Sin datos: " +
          conteos.SIN_DATOS
      )
    );

    lista.append(resumen);

    if (!refugiosActuales.length) {
      lista.append(
        crear(
          "p",
          "No hay refugios registrados."
        )
      );

      return;
    }

    /* TARJETAS */

    for (const refugio of refugiosActuales) {
      const datos =
        analizarRefugio(refugio);

      const tarjeta = crear(
        "article",
        "",
        "ah-refugio-card " + datos.color
      );

      tarjeta.append(
        crear(
          "h3",
          "🏠 " + refugio.nombre
        ),
        crear(
          "p",
          "📍 " + refugio.direccion
        ),
        crear(
          "p",
          "👥 Capacidad: " +
            refugio.capacidad
        ),
        crear(
          "p",
          "👤 Ocupados: " +
            (
              datos.datosValidos
                ? datos.ocupacion
                : "Sin confirmar"
            )
        ),
        crear(
          "span",
          textoEstado(datos.estado),
          "ah-estado " + datos.color
        ),
        crear(
          "p",
          "Cupos libres registrados: " +
            (
              datos.libres ??
              "Sin confirmar"
            )
        )
      );

      /* BARRA DE OCUPACIÓN */

      if (datos.datosValidos) {
        tarjeta.append(
          crear(
            "p",
            "Ocupación: " +
              datos.porcentaje.toFixed(1) +
              "%"
          )
        );

        const barra = crear(
          "div",
          "",
          "ah-barra"
        );

        const progreso = crear(
          "div",
          "",
          "ah-progreso " + datos.color
        );

        progreso.style.width =
          datos.porcentaje + "%";

        barra.append(progreso);
        tarjeta.append(barra);
      }

      /* AVISOS */

      if (datos.estado === "CASI_LLENO") {
        tarjeta.append(
          crear(
            "p",
            "⚠️ Atención: ocupación igual o superior al 80 %."
          )
        );
      }

      if (datos.estado === "LLENO") {
        tarjeta.append(
          crear(
            "p",
            "🚨 Capacidad máxima alcanzada."
          )
        );
      }

      /* BOTONES */

      const acciones = crear(
        "div",
        "",
        "ah-acciones"
      );

      const editar = crear(
        "button",
        "✏️ Editar"
      );

      editar.type = "button";

      editar.addEventListener(
        "click",
        () => {
          abrirFormularioRefugio(
            refugio
          );
        }
      );

      const cambiarEstado = crear(
        "button",
        refugio.disponible
          ? "🔴 Cerrar refugio"
          : "🟢 Habilitar refugio"
      );

      cambiarEstado.type = "button";

      cambiarEstado.addEventListener(
        "click",
        async () => {
          cambiarEstado.disabled = true;

          try {
            const {
              data: actualizado,
              error
            } = await db
              .from("refugios_temporales")
              .update({
                disponible:
                  !refugio.disponible
              })
              .eq("id", refugio.id)
              .select("id");

            if (error) throw error;

            if (!actualizado?.length) {
              throw new Error(
                "No se pudo cambiar la disponibilidad."
              );
            }

            mensaje(
              "Disponibilidad actualizada."
            );

            await cargarRefugios();

          } catch (error) {
            mensaje(
              errorTexto(error),
              true
            );

          } finally {
            cambiarEstado.disabled = false;
          }
        }
      );

      acciones.append(
        editar,
        cambiarEstado
      );

      /* RUTA AL REFUGIO */

      if (
        coordenadasValidas(
          refugio.latitud,
          refugio.longitud
        )
      ) {
        const ruta = crear(
          "button",
          "🧭 Cómo llegar"
        );

        ruta.type = "button";

        ruta.addEventListener(
          "click",
          () => {
            const destino =
              refugio.latitud +
              "," +
              refugio.longitud;

            window.open(
              "https://www.google.com/maps/dir/?api=1&destination=" +
                encodeURIComponent(
                  destino
                ),
              "_blank",
              "noopener,noreferrer"
            );
          }
        );

        acciones.append(ruta);

      } else {
        tarjeta.append(
          crear(
            "small",
            "Ubicación exacta pendiente de registrar."
          )
        );
      }

      tarjeta.append(acciones);
      lista.append(tarjeta);
    }

  } catch (error) {
    if (version === versionRefugios) {
      mensaje(
        "Error consultando refugios: " +
          errorTexto(error),
        true
      );
    }
  }
}

/* ==========================================
   MONITOREO AUTOMÁTICO
========================================== */

function iniciarMonitoreoSupervisor() {
  if (!intervaloSupervisor) {
    intervaloSupervisor = setInterval(
      () => {
        if (
          supervisor &&
          !document.hidden
        ) {
          cargarRefugios();
        }
      },
      45000
    );
  }

  if (!canalRefugiosSupervisor) {
    canalRefugiosSupervisor = db
      .channel(
        "monitor-capacidad-supervisor"
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "refugios_temporales"
        },
        () => {
          cargarRefugios();
        }
      )
      .subscribe();
  }
}

/* ==========================================
   CERRAR SESIÓN
========================================== */

async function cerrarSesion() {
  try {
    if (intervaloSupervisor) {
      clearInterval(
        intervaloSupervisor
      );

      intervaloSupervisor = null;
    }

    if (canalRefugiosSupervisor) {
      await db.removeChannel(
        canalRefugiosSupervisor
      );

      canalRefugiosSupervisor = null;
    }

    const { error } =
      await db.auth.signOut();

    if (error) throw error;

    location.href = "index.html";

  } catch (error) {
    mensaje(
      errorTexto(error),
      true
    );
  }
}

/* ==========================================
   INICIALIZACIÓN GENERAL
========================================== */

document.addEventListener(
  "DOMContentLoaded",
  async () => {

    /* INSTALAR ESTILOS CORREGIDOS */

    instalarEstilosSupervisor();

    /* VERIFICAR SUPABASE */

    if (!db) {
      $("pantallaCarga").textContent =
        "No se pudo conectar con Supabase.";

      return;
    }

    /* NAVEGACIÓN */

    document.querySelectorAll(
      ".sidebar-nav button[data-seccion]"
    ).forEach(boton => {
      boton.addEventListener(
        "click",
        () => {
          mostrarSeccion(
            boton.dataset.seccion
          );
        }
      );
    });

    /* CERRAR SESIÓN */

    $("btnCerrarSesion")
      ?.addEventListener(
        "click",
        cerrarSesion
      );

    /* NUEVA ALERTA */

    $("btnNuevaAlerta")
      ?.addEventListener(
        "click",
        () => {
          $("formNuevaAlerta").hidden =
            false;
        }
      );

    /* CANCELAR ALERTA */

    $("btnCancelarAlerta")
      ?.addEventListener(
        "click",
        () => {
          $("formNuevaAlerta").reset();

          $("formNuevaAlerta").hidden =
            true;
        }
      );

    /* GUARDAR ALERTA */

    $("formNuevaAlerta")
      ?.addEventListener(
        "submit",
        crearAlerta
      );

    /* NUEVO REFUGIO */

    $("btnNuevoRefugio")
      ?.addEventListener(
        "click",
        () => {
          abrirFormularioRefugio();
        }
      );

    /* CANCELAR REFUGIO */

    $("btnCancelarRefugio")
      ?.addEventListener(
        "click",
        cerrarFormularioRefugio
      );

    /* GUARDAR REFUGIO */

    $("formNuevoRefugio")
      ?.addEventListener(
        "submit",
        guardarRefugio
      );

    /* PREVISUALIZAR CAPACIDAD */

    for (const id of [
      "refCapacidad",
      "refOcupacion"
    ]) {
      $(id)?.addEventListener(
        "input",
        actualizarCuposPreview
      );
    }

    $("refDisponible")
      ?.addEventListener(
        "change",
        actualizarCuposPreview
      );

    /* COORDENADAS */

    $("refLatitud")
      ?.addEventListener(
        "change",
        sincronizarMapaRefugio
      );

    $("refLongitud")
      ?.addEventListener(
        "change",
        sincronizarMapaRefugio
      );

    /* ACTUALIZAR REPORTES */

    $("btnActualizarReportesSupervisor")
      ?.addEventListener(
        "click",
        cargarReportes
      );

    /* RECARGAR REFUGIOS */

    document.addEventListener(
      "visibilitychange",
      () => {
        if (
          !document.hidden &&
          supervisor
        ) {
          cargarRefugios();
        }
      }
    );

    /* INICIAR PANEL */

    await verificarSupervisor();
  }
);

/* ==========================================
   FIN - ALERTA HUAYCO 2026
   SUPERVISOR COMPLETO Y CORREGIDO
========================================== */
