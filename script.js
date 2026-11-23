
"use strict";

/* ==========================================
   ALERTA HUAYCO 2026
   PANEL CIUDADANO COMPLETO
   PARTE 5 - ALERTAS POR UBICACIÓN
========================================== */

const SUPABASE_URL =
  "https://lcfjfaicjyjgeskcvsbw.supabase.co";

const SUPABASE_PUBLIC_KEY =
  "sb_publishable__zzMDqsr5LJv98Bd2NBeXg_xoYMHLWi";

const db = window.supabase?.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLIC_KEY
);

const $ = id => document.getElementById(id);

const CENTRO_CHOSICA = [-11.94, -76.70];
const BUCKET_EVIDENCIAS = "evidencias-huaycos";
const MAX_FOTOS = 3;
const MAX_TAMANO_FOTO = 5 * 1024 * 1024;

const TIPOS_FOTOS = [
  "image/jpeg",
  "image/png",
  "image/webp"
];

const EXTENSIONES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

let ciudadano = null;
let sesionActual = null;

let mapaCiudadano = null;
let capaReportes = null;
let capaRefugios = null;
let marcadorSeleccionado = null;

let canalTiempoReal = null;
let intervaloRefugios = null;

let fotosSeleccionadas = [];
let enviandoReporte = false;

let versionReportes = 0;
let versionRefugios = 0;
let versionAlertas = 0;

/* ==========================================
   FUNCIONES GENERALES
========================================== */

function crear(tag, contenido = "", clase = "") {
  const elemento = document.createElement(tag);
  elemento.textContent = String(contenido ?? "");

  if (clase) elemento.className = clase;

  return elemento;
}

function errorTexto(error) {
  return error?.message || String(error);
}

function mostrarMensaje(texto, error = false) {
  const caja = $("mensaje");

  if (caja) {
    caja.textContent = texto;
    caja.style.color = error ? "#b91c1c" : "#166534";
  }

  console[error ? "error" : "log"](texto);
}

function fechaBonita(valor) {
  if (!valor) return "Sin fecha";

  const fecha = new Date(valor);

  return Number.isNaN(fecha.getTime())
    ? "Sin fecha"
    : fecha.toLocaleString("es-PE");
}

function coordenadasValidas(lat, lon) {
  return lat !== null && lat !== undefined &&
    lon !== null && lon !== undefined &&
    lat !== "" && lon !== "" &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lon)) &&
    Number(lat) >= -90 && Number(lat) <= 90 &&
    Number(lon) >= -180 && Number(lon) <= 180;
}

function inputFotos() {
  return $("reporteEvidencias") || $("reporteFotos");
}

function vistaFotos() {
  return $("vistaPreviaEvidencias") ||
    $("vistaPreviaFotos");
}

/* ==========================================
   CORRECCIÓN VISUAL DE EVIDENCIAS
   Se aplica incluso si el CSS externo falla.
========================================== */

function instalarEstilosEvidencias() {
  if ($("ahEstilosEvidencias")) return;

  const estilo = document.createElement("style");
  estilo.id = "ahEstilosEvidencias";

  estilo.textContent = `
    #listaMisReportes .tarjeta-reporte {
      min-width: 0 !important;
      max-width: 100% !important;
      overflow: hidden !important;
    }

    #listaMisReportes .galeria-evidencias {
      display: grid !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      gap: 8px !important;
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      margin-top: 12px !important;
    }

    #listaMisReportes .galeria-evidencias > a {
      display: block !important;
      min-width: 0 !important;
      width: 100% !important;
      max-width: 100% !important;
      overflow: hidden !important;
      border-radius: 10px !important;
    }

    #listaMisReportes .galeria-evidencias > a > img {
      display: block !important;
      width: 100% !important;
      min-width: 0 !important;
      max-width: 100% !important;
      height: 110px !important;
      max-height: 110px !important;
      object-fit: cover !important;
      border-radius: 10px !important;
    }

    #vistaPreviaEvidencias,
    #vistaPreviaFotos {
      display: grid !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      gap: 10px !important;
      max-width: 100% !important;
      min-width: 0 !important;
    }

    #vistaPreviaEvidencias figure,
    #vistaPreviaFotos figure {
      min-width: 0 !important;
      margin: 0 !important;
      overflow: hidden !important;
    }

    #vistaPreviaEvidencias figure img,
    #vistaPreviaFotos figure img {
      display: block !important;
      width: 100% !important;
      max-width: 100% !important;
      height: 110px !important;
      max-height: 110px !important;
      object-fit: cover !important;
      border-radius: 10px !important;
    }

    #vistaPreviaEvidencias figcaption,
    #vistaPreviaFotos figcaption {
      font-size: 11px !important;
      overflow-wrap: anywhere !important;
    }

    @media (max-width: 550px) {
      #listaMisReportes .galeria-evidencias,
      #vistaPreviaEvidencias,
      #vistaPreviaFotos {
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      }
    }
  `;

  document.head.append(estilo);
}

/* ==========================================
   ESTILOS DE REFUGIOS INTELIGENTES
========================================== */

function instalarEstilosRefugios() {
  if ($("estilosSemaforoCiudadano")) return;

  const estilo = document.createElement("style");
  estilo.id = "estilosSemaforoCiudadano";

  estilo.textContent = `
    #refugiosCiudadano {
      align-items: stretch;
    }

    #refugiosCiudadano .refugios-resumen {
      grid-column: 1 / -1;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 14px;
      padding: 20px;
      background: white;
      border: 1px solid #dbe5f0;
      border-radius: 16px;
    }

    #refugiosCiudadano .refugios-resumen p {
      margin: 5px 0;
      line-height: 1.6;
    }

    #refugiosCiudadano .refugio-inteligente {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
      padding: 23px;
      border: 1px solid #dbe5f0;
      border-left: 5px solid #16a34a;
      border-radius: 18px;
      background: white;
      box-shadow: 0 8px 25px rgba(15,23,42,.05);
      overflow-wrap: anywhere;
    }

    #refugiosCiudadano .refugio-inteligente.amarillo {
      border-left-color: #f59e0b;
    }

    #refugiosCiudadano .refugio-inteligente.rojo {
      border-left-color: #dc2626;
    }

    #refugiosCiudadano .refugio-inteligente.gris {
      border-left-color: #64748b;
    }

    #refugiosCiudadano .refugio-inteligente h3 {
      margin: 0;
      color: #102f50;
      font-size: 18px;
      line-height: 1.5;
    }

    #refugiosCiudadano .refugio-inteligente p {
      margin: 0;
      color: #64748b;
      font-size: 13px;
      line-height: 1.7;
    }

    #refugiosCiudadano .refugio-estado {
      display: inline-flex;
      align-self: flex-start;
      padding: 7px 12px;
      border-radius: 30px;
      font-size: 12px;
      font-weight: 800;
    }

    #refugiosCiudadano .refugio-estado.verde {
      background: #dcfce7;
      color: #166534;
    }

    #refugiosCiudadano .refugio-estado.amarillo {
      background: #fef3c7;
      color: #92400e;
    }

    #refugiosCiudadano .refugio-estado.rojo {
      background: #fee2e2;
      color: #991b1b;
    }

    #refugiosCiudadano .refugio-estado.gris {
      background: #e2e8f0;
      color: #334155;
    }

    #refugiosCiudadano .refugio-cupos {
      padding: 14px;
      border-radius: 12px;
      background: #f0fdf4;
      color: #166534;
      font-size: 14px;
      font-weight: 800;
    }

    #refugiosCiudadano .refugio-cupos.amarillo {
      background: #fffbeb;
      color: #92400e;
    }

    #refugiosCiudadano .refugio-cupos.rojo {
      background: #fef2f2;
      color: #991b1b;
    }

    #refugiosCiudadano .refugio-barra {
      width: 100%;
      height: 12px;
      border-radius: 20px;
      background: #e2e8f0;
      overflow: hidden;
    }

    #refugiosCiudadano .refugio-progreso {
      height: 100%;
      background: #16a34a;
      border-radius: 20px;
      transition: width .3s;
    }

    #refugiosCiudadano .refugio-progreso.amarillo {
      background: #f59e0b;
    }

    #refugiosCiudadano .refugio-progreso.rojo {
      background: #dc2626;
    }

    #refugiosCiudadano .refugio-acciones {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: auto;
      padding-top: 12px;
    }

    #refugiosCiudadano .refugio-acciones .outline-btn {
      display: inline-flex;
      justify-content: center;
      align-items: center;
      flex: 1 1 130px;
      min-height: 45px;
      padding: 11px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: white;
      color: #102f50;
      font-size: 12px;
      font-weight: 800;
      text-align: center;
      text-decoration: none;
      white-space: normal;
    }

    #refugiosCiudadano .refugio-aviso {
      font-size: 11px;
      line-height: 1.6;
      color: #64748b;
    }

    #refugiosCiudadano .refugio-advertencia {
      padding: 10px 12px;
      border-radius: 10px;
      background: #fffbeb;
      color: #92400e;
      font-size: 12px;
      line-height: 1.6;
      font-weight: 700;
    }

    @media(max-width:700px) {
      #refugiosCiudadano .refugios-resumen {
        align-items: stretch;
      }

      #refugiosCiudadano .refugios-resumen button {
        width: 100%;
      }

      #refugiosCiudadano .refugio-inteligente {
        padding: 20px;
      }
    }
  `;

  document.head.append(estilo);
}

/* ==========================================
   PANTALLAS Y CUENTAS
========================================== */

function mostrarAcceso() {
  $("accesoCiudadano").hidden = false;
  $("panelCiudadano").hidden = true;
  $("registro").hidden = false;
  $("login").hidden = false;
}

function mostrarPanel(nombre) {
  $("accesoCiudadano").hidden = true;
  $("panelCiudadano").hidden = false;

  $("nombreCiudadano").textContent =
    nombre || "Ciudadano";
}

function prepararCambiarCuenta() {
  let boton = $("btnCambiarCuenta");

  if (!boton && $("contenedorAcceso")) {
    boton = crear(
      "button",
      "Cerrar sesión y usar otra cuenta"
    );

    boton.id = "btnCambiarCuenta";
    boton.type = "button";

    $("contenedorAcceso").append(boton);

    boton.addEventListener(
      "click",
      cerrarSesion
    );
  }

  if (boton) boton.hidden = !sesionActual;
}

async function obtenerPerfil(usuario) {
  const { data: perfil, error } = await db
    .from("usuarios")
    .select("nombre, rol_id")
    .eq("id", usuario.id)
    .maybeSingle();

  if (error) throw error;

  if (!perfil) {
    throw new Error("No se encontró el perfil.");
  }

  const { data: rol, error: errorRol } = await db
    .from("roles")
    .select("nombre")
    .eq("id", perfil.rol_id)
    .single();

  if (errorRol) throw errorRol;

  return {
    nombre: perfil.nombre,
    rol: String(rol.nombre).toUpperCase()
  };
}

/* ==========================================
   REGISTRO
========================================== */

async function registrar(evento) {
  evento.preventDefault();

  const nombre = $("nombre").value.trim();
  const correo = $("correo").value.trim();
  const password = $("contrasena").value;

  if (!nombre || !correo || password.length < 8) {
    mostrarMensaje(
      "Completa los datos. Usa una contraseña de al menos 8 caracteres.",
      true
    );
    return;
  }

  const boton = $("formRegistro")
    .querySelector('[type="submit"]');

  boton.disabled = true;

  try {
    const { data: actual, error: errorSesion } =
      await db.auth.getSession();

    if (errorSesion) throw errorSesion;

    if (actual.session) {
      sesionActual = actual.session;
      prepararCambiarCuenta();

      throw new Error(
        "Cierra la sesión actual antes de registrar otra cuenta."
      );
    }

    const { data, error } = await db.auth.signUp({
      email: correo,
      password,
      options: { data: { nombre } }
    });

    if (error) throw error;

    $("formRegistro").reset();

    if (data.session) {
      sesionActual = data.session;
      await verificarUsuario(true);
    } else {
      mostrarMensaje(
        "Cuenta registrada. Confirma tu correo si se solicita."
      );
    }

  } catch (error) {
    mostrarMensaje(errorTexto(error), true);

  } finally {
    boton.disabled = false;
  }
}

/* ==========================================
   INICIAR SESIÓN
========================================== */

async function iniciarSesion(evento) {
  evento.preventDefault();

  const boton = $("formLogin")
    .querySelector('[type="submit"]');

  boton.disabled = true;

  try {
    const { data, error } =
      await db.auth.signInWithPassword({
        email: $("loginCorreo").value.trim(),
        password: $("loginContrasena").value
      });

    if (error) throw error;

    sesionActual = data.session;
    $("formLogin").reset();

    await verificarUsuario(true);

  } catch (error) {
    mostrarMensaje(errorTexto(error), true);

  } finally {
    boton.disabled = false;
  }
}

/* ==========================================
   VERIFICAR CIUDADANO
========================================== */

async function verificarUsuario(redirigir = true) {
  const { data, error } = await db.auth.getUser();

  if (error) throw error;

  if (!data.user) {
    mostrarAcceso();
    return;
  }

  const perfil = await obtenerPerfil(data.user);

  if (perfil.rol === "SUPERVISOR") {
    if (redirigir) {
      location.href = "supervisor.html";
    } else {
      mostrarAcceso();
      prepararCambiarCuenta();

      mostrarMensaje(
        "Hay una sesión de supervisor. Puedes cerrarla para cambiar de cuenta."
      );
    }
    return;
  }

  if (perfil.rol !== "CIUDADANO") {
    throw new Error("Rol no autorizado.");
  }

  ciudadano = data.user;

  mostrarPanel(perfil.nombre);
  prepararMapaCiudadano();

  await Promise.all([
    cargarMisReportes(),
    cargarAlertasCiudadano(),
    cargarRefugiosCiudadano()
  ]);

  iniciarTiempoReal();
  iniciarActualizacionRefugios();

  mostrarMensaje("Bienvenido, " + perfil.nombre);
}

/* ==========================================
   MAPA CIUDADANO
========================================== */

function prepararMapaCiudadano() {
  if (!window.L || !$("mapaCiudadano")) return;

  if (mapaCiudadano) {
    mapaCiudadano.invalidateSize(true);
    return;
  }

  mapaCiudadano = L.map("mapaCiudadano", {
    center: CENTRO_CHOSICA,
    zoom: 12
  });

  L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap"
    }
  ).addTo(mapaCiudadano);

  capaReportes = L.featureGroup()
    .addTo(mapaCiudadano);

  capaRefugios = L.featureGroup()
    .addTo(mapaCiudadano);

  mapaCiudadano.on("click", evento => {
    seleccionarUbicacion(
      evento.latlng.lat,
      evento.latlng.lng
    );
  });

  setTimeout(() => {
    mapaCiudadano?.invalidateSize(true);
  }, 300);
}

function seleccionarUbicacion(lat, lon) {
  if (!mapaCiudadano) return;
  if (!coordenadasValidas(lat, lon)) return;

  const latitud = Number(Number(lat).toFixed(6));
  const longitud = Number(Number(lon).toFixed(6));

  $("reporteLatitud").value = latitud;
  $("reporteLongitud").value = longitud;

  $("ubicacionSeleccionada").textContent =
    "📍 Ubicación seleccionada: " +
    latitud + ", " + longitud;

  if (marcadorSeleccionado) {
    mapaCiudadano.removeLayer(marcadorSeleccionado);
  }

  marcadorSeleccionado = L.marker([
    latitud,
    longitud
  ]).addTo(mapaCiudadano);

  marcadorSeleccionado
    .bindPopup("Ubicación seleccionada")
    .openPopup();
}

function limpiarUbicacionSeleccionada() {
  if (marcadorSeleccionado && mapaCiudadano) {
    mapaCiudadano.removeLayer(marcadorSeleccionado);
  }

  marcadorSeleccionado = null;

  $("reporteLatitud").value = "";
  $("reporteLongitud").value = "";

  $("ubicacionSeleccionada").textContent =
    "📍 Haz clic en el mapa para seleccionar una ubicación.";
}

function actualizarMapaReportes(reportes) {
  if (!mapaCiudadano || !capaReportes) return;

  capaReportes.clearLayers();

  for (const reporte of reportes) {
    if (!coordenadasValidas(
      reporte.latitud,
      reporte.longitud
    )) continue;

    const marcador = L.circleMarker(
      [
        Number(reporte.latitud),
        Number(reporte.longitud)
      ],
      {
        radius: 9,
        color: "#c2410c",
        fillColor: "#f97316",
        fillOpacity: .85,
        bubblingMouseEvents: false
      }
    );

    const popup = crear("div");

    popup.append(
      crear("strong", "Reporte #" + reporte.id),
      crear("p", reporte.ubicacion),
      crear("p", "Estado: " + reporte.estado)
    );

    marcador.bindPopup(popup);
    marcador.addTo(capaReportes);
  }
}

/* ==========================================
   FOTOGRAFÍAS DEL REPORTE
========================================== */

function validarFotos(archivos) {
  if (archivos.length > MAX_FOTOS) {
    throw new Error(
      "Solo puedes adjuntar hasta 3 fotografías."
    );
  }

  for (const archivo of archivos) {
    if (!TIPOS_FOTOS.includes(archivo.type)) {
      throw new Error(
        "Formato no permitido: " + archivo.name
      );
    }

    if (archivo.size > MAX_TAMANO_FOTO) {
      throw new Error(
        archivo.name + " supera los 5 MB."
      );
    }

    if (archivo.size === 0) {
      throw new Error(
        archivo.name + " está vacío."
      );
    }
  }
}

function limpiarFotos() {
  fotosSeleccionadas = [];

  if (inputFotos()) inputFotos().value = "";
  if (vistaFotos()) vistaFotos().replaceChildren();

  if ($("textoLimiteFotos")) {
    $("textoLimiteFotos").textContent =
      "0 de 3 fotografías seleccionadas.";
  }
}

function mostrarVistaPreviaFotos() {
  const contenedor = vistaFotos();

  if (!contenedor) return;

  contenedor.replaceChildren();

  if ($("textoLimiteFotos")) {
    $("textoLimiteFotos").textContent =
      fotosSeleccionadas.length +
      " de 3 fotografías seleccionadas.";
  }

  for (const archivo of fotosSeleccionadas) {
    const tarjeta = document.createElement("figure");
    const imagen = document.createElement("img");
    const url = URL.createObjectURL(archivo);

    imagen.src = url;
    imagen.alt = archivo.name;

    imagen.style.setProperty("width", "100%", "important");
    imagen.style.setProperty("max-width", "100%", "important");
    imagen.style.setProperty("height", "110px", "important");
    imagen.style.setProperty("max-height", "110px", "important");
    imagen.style.setProperty("object-fit", "cover", "important");
    imagen.style.setProperty("display", "block", "important");

    tarjeta.style.margin = "0";
    tarjeta.style.minWidth = "0";

    imagen.addEventListener(
      "load",
      () => URL.revokeObjectURL(url),
      { once: true }
    );

    imagen.addEventListener(
      "error",
      () => URL.revokeObjectURL(url),
      { once: true }
    );

    tarjeta.append(
      imagen,
      crear("figcaption", archivo.name)
    );

    contenedor.append(tarjeta);
  }
}

function seleccionarFotos(evento) {
  const archivos = Array.from(
    evento.target.files || []
  );

  try {
    validarFotos(archivos);
    fotosSeleccionadas = archivos;
    mostrarVistaPreviaFotos();

  } catch (error) {
    limpiarFotos();
    mostrarMensaje(errorTexto(error), true);
  }
}

async function subirEvidencias(reporteId, archivos) {
  const resultado = {
    guardadas: 0,
    fallidas: 0,
    errores: []
  };

  for (const archivo of archivos) {
    try {
      const ruta =
        ciudadano.id + "/" +
        reporteId + "-" +
        crypto.randomUUID() + "." +
        EXTENSIONES[archivo.type];

      const { error: errorSubida } = await db.storage
        .from(BUCKET_EVIDENCIAS)
        .upload(ruta, archivo, {
          contentType: archivo.type,
          upsert: false
        });

      if (errorSubida) throw errorSubida;

      const { error: errorRegistro } = await db
        .from("evidencias_reportes")
        .insert({
          reporte_id: reporteId,
          usuario_id: ciudadano.id,
          ruta_archivo: ruta,
          nombre_archivo: archivo.name
        });

      if (errorRegistro) {
        await db.storage
          .from(BUCKET_EVIDENCIAS)
          .remove([ruta]);

        throw errorRegistro;
      }

      resultado.guardadas++;

    } catch (error) {
      resultado.fallidas++;

      resultado.errores.push(
        archivo.name + ": " + errorTexto(error)
      );
    }
  }

  return resultado;
}

/* ==========================================
   ENVIAR REPORTE
========================================== */

async function enviarReporte(evento) {
  evento.preventDefault();

  if (enviandoReporte) return;

  if (!ciudadano) {
    mostrarMensaje(
      "Debes iniciar sesión.",
      true
    );
    return;
  }

  const descripcion =
    $("reporteDescripcion").value.trim();

  const ubicacion =
    $("reporteUbicacion").value.trim();

  const latTexto =
    $("reporteLatitud").value.trim();

  const lonTexto =
    $("reporteLongitud").value.trim();

  const latitud = latTexto ? Number(latTexto) : null;
  const longitud = lonTexto ? Number(lonTexto) : null;

  if (descripcion.length < 10 || !ubicacion) {
    mostrarMensaje(
      "Escribe una descripción de al menos 10 caracteres y una ubicación.",
      true
    );
    return;
  }

  if (
    (latitud === null) !== (longitud === null) ||
    (
      latitud !== null &&
      !coordenadasValidas(latitud, longitud)
    )
  ) {
    mostrarMensaje("Coordenadas inválidas.", true);
    return;
  }

  const archivos = [...fotosSeleccionadas];

  try {
    validarFotos(archivos);

  } catch (error) {
    mostrarMensaje(errorTexto(error), true);
    return;
  }

  enviandoReporte = true;

  const boton = $("btnEnviarReporte");
  boton.disabled = true;

  let reporteGuardado = null;

  try {
    const { data: auth, error: errorAuth } =
      await db.auth.getUser();

    if (
      errorAuth ||
      !auth.user ||
      auth.user.id !== ciudadano.id
    ) {
      throw new Error("Sesión no válida.");
    }

    boton.textContent = "Guardando reporte...";

    const { data: reporte, error } = await db
      .from("reportes")
      .insert({
        usuario_id: ciudadano.id,
        descripcion,
        ubicacion,
        latitud,
        longitud,
        estado: "PENDIENTE"
      })
      .select("id")
      .single();

    if (error) throw error;

    reporteGuardado = reporte;

    let resultadoFotos = {
      guardadas: 0,
      fallidas: 0,
      errores: []
    };

    if (archivos.length) {
      boton.textContent = "Subiendo fotografías...";

      resultadoFotos = await subirEvidencias(
        reporte.id,
        archivos
      );
    }

    $("formReporte").reset();

    limpiarFotos();
    limpiarUbicacionSeleccionada();

    if (resultadoFotos.fallidas > 0) {
      mostrarMensaje(
        "Reporte #" + reporte.id +
        " guardado. Fotografías correctas: " +
        resultadoFotos.guardadas +
        ". Fallidas: " + resultadoFotos.fallidas +
        ". " + resultadoFotos.errores.join(" | "),
        true
      );

    } else {
      mostrarMensaje(
        "Reporte #" + reporte.id +
        " enviado correctamente."
      );
    }

    await cargarMisReportes();

  } catch (error) {
    mostrarMensaje(
      reporteGuardado
        ? "Reporte guardado, pero ocurrió un problema: " +
          errorTexto(error)
        : errorTexto(error),
      true
    );

  } finally {
    enviandoReporte = false;
    boton.disabled = false;
    boton.textContent = "🚨 Enviar reporte";
  }
}

/* ==========================================
   EVIDENCIAS DE MIS REPORTES
========================================== */

async function consultarEvidencias(ids) {
  const agrupadas = new Map();

  if (!ids.length) return agrupadas;

  const { data, error } = await db
    .from("evidencias_reportes")
    .select(
      "id, reporte_id, ruta_archivo, nombre_archivo"
    )
    .in("reporte_id", ids);

  if (error) throw error;

  for (const evidencia of data || []) {
    if (!agrupadas.has(evidencia.reporte_id)) {
      agrupadas.set(evidencia.reporte_id, []);
    }

    agrupadas
      .get(evidencia.reporte_id)
      .push(evidencia);
  }

  return agrupadas;
}

async function agregarGaleria(tarjeta, evidencias) {
  if (!evidencias.length) return;

  tarjeta.append(
    crear("p", "📸 Evidencias fotográficas")
  );

  const galeria = crear(
    "div",
    "",
    "galeria-evidencias"
  );

  // Límites directos: no dependen del archivo style.css.
  galeria.style.setProperty("display", "grid", "important");
  galeria.style.setProperty(
    "grid-template-columns",
    "repeat(3, minmax(0, 1fr))",
    "important"
  );
  galeria.style.setProperty("gap", "8px", "important");
  galeria.style.setProperty("width", "100%", "important");
  galeria.style.setProperty("max-width", "100%", "important");
  galeria.style.setProperty("min-width", "0", "important");

  tarjeta.append(galeria);

  for (const evidencia of evidencias) {
    const { data, error } = await db.storage
      .from(BUCKET_EVIDENCIAS)
      .createSignedUrl(
        evidencia.ruta_archivo,
        3600
      );

    if (error || !data?.signedUrl) {
      galeria.append(
        crear("small", "Fotografía no disponible.")
      );
      continue;
    }

    const enlace = document.createElement("a");

    enlace.href = data.signedUrl;
    enlace.target = "_blank";
    enlace.rel = "noopener noreferrer";
    enlace.title = "Abrir fotografía completa";

    enlace.style.setProperty("display", "block", "important");
    enlace.style.setProperty("width", "100%", "important");
    enlace.style.setProperty("max-width", "100%", "important");
    enlace.style.setProperty("min-width", "0", "important");
    enlace.style.setProperty("overflow", "hidden", "important");

    const imagen = document.createElement("img");

    imagen.src = data.signedUrl;
    imagen.alt =
      evidencia.nombre_archivo || "Evidencia";
    imagen.loading = "lazy";
    imagen.decoding = "async";

    // Impide que otro CSS agrande las fotografías.
    imagen.style.setProperty("display", "block", "important");
    imagen.style.setProperty("width", "100%", "important");
    imagen.style.setProperty("max-width", "100%", "important");
    imagen.style.setProperty("min-width", "0", "important");
    imagen.style.setProperty("height", "110px", "important");
    imagen.style.setProperty("max-height", "110px", "important");
    imagen.style.setProperty("object-fit", "cover", "important");
    imagen.style.setProperty("border-radius", "10px", "important");

    imagen.addEventListener("error", () => {
      enlace.replaceChildren(
        crear("small", "No se pudo mostrar la fotografía")
      );
    }, { once: true });

    enlace.append(imagen);
    galeria.append(enlace);
  }
}

/* ==========================================
   MIS REPORTES
========================================== */

async function cargarMisReportes() {
  if (!ciudadano) return;

  const lista = $("listaMisReportes");
  if (!lista) return;

  const version = ++versionReportes;

  lista.replaceChildren(
    crear("p", "Cargando reportes...")
  );

  try {
    const { data, error } = await db
      .from("reportes")
      .select(
        "id, descripcion, ubicacion, latitud, " +
        "longitud, estado, fecha"
      )
      .eq("usuario_id", ciudadano.id)
      .order("fecha", { ascending: false })
      .limit(100);

    if (error) throw error;
    if (version !== versionReportes) return;

    const reportes = data || [];

    lista.replaceChildren();

    if (!reportes.length) {
      lista.append(
        crear("p", "Todavía no tienes reportes.")
      );

      actualizarMapaReportes([]);
      return;
    }

    let evidencias = new Map();

    try {
      evidencias = await consultarEvidencias(
        reportes.map(r => r.id)
      );

    } catch (error) {
      console.warn(error);
    }

    if (version !== versionReportes) return;

    for (const reporte of reportes) {
      if (version !== versionReportes) return;

      const tarjeta = crear(
        "article",
        "",
        "tarjeta-reporte"
      );

      const estado = String(reporte.estado || "");

      tarjeta.append(
        crear("h3", "📋 Reporte #" + reporte.id),
        crear(
          "span",
          estado.replaceAll("_", " "),
          "status-pill " + estado.toLowerCase()
        ),
        crear("p", reporte.descripcion),
        crear("p", "📍 " + reporte.ubicacion),
        crear("small", fechaBonita(reporte.fecha))
      );

      if (
        mapaCiudadano &&
        coordenadasValidas(
          reporte.latitud,
          reporte.longitud
        )
      ) {
        const boton = crear(
          "button",
          "📍 Ver en el mapa",
          "outline-btn"
        );

        boton.type = "button";

        boton.addEventListener("click", () => {
          mapaCiudadano.invalidateSize(true);

          mapaCiudadano.setView(
            [
              Number(reporte.latitud),
              Number(reporte.longitud)
            ],
            15
          );

          $("mapaCiudadano").scrollIntoView({
            behavior: "smooth",
            block: "center"
          });
        });

        tarjeta.append(boton);
      }

      lista.append(tarjeta);

      try {
        await agregarGaleria(
          tarjeta,
          evidencias.get(reporte.id) || []
        );

      } catch (error) {
        console.warn(error);
      }
    }

    if (version === versionReportes) {
      actualizarMapaReportes(reportes);
    }

  } catch (error) {
    if (version !== versionReportes) return;

    lista.replaceChildren(
      crear("p", "Error: " + errorTexto(error))
    );
  }
}

/* ==========================================
   PARTE 5 - ALERTAS INTELIGENTES
   GENERALES Y POR UBICACIÓN
========================================== */

async function cargarAlertasCiudadano() {
  const lista = $("alertasCiudadano");

  if (!lista || !ciudadano) return;

  const version = ++versionAlertas;

  try {
    const { data, error } = await db
      .from("alertas")
      .select(
        "id, titulo, descripcion, ubicacion, " +
        "nivel_riesgo, estado, fecha, " +
        "latitud, longitud, radio_metros"
      )
      .eq("estado", "ACTIVA")
      .order("fecha", { ascending: false })
      .limit(50);

    if (error) throw error;

    if (
      version !== versionAlertas ||
      !ciudadano
    ) return;

    lista.replaceChildren();

    if (!data?.length) {
      lista.append(
        crear("p", "No hay alertas activas.")
      );
      return;
    }

    for (const alerta of data) {
      const tarjeta = crear(
        "article",
        "",
        "tarjeta-reporte alerta-ciudadana"
      );

      tarjeta.append(
        crear("h3", "🚨 " + alerta.titulo),
        crear("p", alerta.descripcion),
        crear("p", "📍 " + alerta.ubicacion),
        crear(
          "p",
          "Nivel de riesgo: " + alerta.nivel_riesgo
        ),
        crear("small", fechaBonita(alerta.fecha))
      );

      /* ==================================
         COMPROBAR ALCANCE DE LA ALERTA
      ================================== */

      const esGeneral =
        alerta.latitud == null &&
        alerta.longitud == null &&
        alerta.radio_metros == null;

      const descripcionZona =
        window.AHZonas?.descripcion
          ? window.AHZonas.descripcion(alerta)
          : esGeneral
            ? "📢 Aviso general para todos los ciudadanos."
            : "📍 Alerta por zona. Activa tu ubicación para comprobar la proximidad.";

      const estadoZona = crear(
        "p",
        descripcionZona,
        "ah-descripcion-zona"
      );

      estadoZona.style.fontWeight = "700";
      estadoZona.style.lineHeight = "1.6";

      tarjeta.append(estadoZona);

      lista.append(tarjeta);
    }

  } catch (error) {
    if (version !== versionAlertas) return;

    lista.replaceChildren(
      crear(
        "p",
        "Error cargando alertas: " +
        errorTexto(error)
      )
    );
  }
}

/* ==========================================
   REFUGIOS INTELIGENTES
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

  const libres = datosValidos
    ? capacidad - ocupacion
    : null;

  const porcentaje = datosValidos
    ? (ocupacion / capacidad) * 100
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
    libres,
    porcentaje,
    estado,
    color
  };
}

function nombreEstado(estado) {
  const nombres = {
    DISPONIBLE: "🟢 Disponible",
    CASI_LLENO: "🟡 Casi lleno",
    LLENO: "🔴 Lleno",
    CERRADO: "🔴 Cerrado",
    SIN_DATOS: "⚪ Cupos sin confirmar"
  };

  return nombres[estado] || estado;
}

/* ==========================================
   CONSULTA DE REFUGIOS
========================================== */

async function consultarRefugios() {
  const { data, error } = await db
    .from("refugios_temporales")
    .select(
      "id, nombre, direccion, capacidad, " +
      "ocupacion, latitud, longitud, disponible"
    )
    .order("nombre")
    .limit(100);

  if (error) throw error;

  return data || [];
}

/* ==========================================
   MARCADORES DE REFUGIOS
========================================== */

function actualizarMapaRefugios(refugios) {
  if (!mapaCiudadano || !capaRefugios) return;

  capaRefugios.clearLayers();

  const colores = {
    verde: "#16a34a",
    amarillo: "#f59e0b",
    rojo: "#dc2626",
    gris: "#64748b"
  };

  for (const refugio of refugios) {
    refugio._marcadorMapa = null;

    if (!coordenadasValidas(
      refugio.latitud,
      refugio.longitud
    )) continue;

    const datos = analizarRefugio(refugio);
    const color = colores[datos.color];

    const marcador = L.circleMarker(
      [
        Number(refugio.latitud),
        Number(refugio.longitud)
      ],
      {
        radius: 11,
        color,
        weight: 3,
        fillColor: color,
        fillOpacity: .9,
        bubblingMouseEvents: false
      }
    );

    const popup = crear("div");

    popup.append(
      crear("strong", "🏠 " + refugio.nombre),
      crear("p", refugio.direccion),
      crear("p", nombreEstado(datos.estado)),
      crear(
        "p",
        datos.libres === null
          ? "Cupos sin confirmar"
          : "Cupos libres registrados: " +
            datos.libres
      )
    );

    marcador.bindPopup(popup);
    marcador.addTo(capaRefugios);

    refugio._marcadorMapa = marcador;
  }
}

/* ==========================================
   MOSTRAR REFUGIOS
========================================== */

async function cargarRefugiosCiudadano(
  { silencioso = false } = {}
) {
  const lista = $("refugiosCiudadano");

  if (!lista || !ciudadano) return;

  const version = ++versionRefugios;

  if (!silencioso && !lista.hasChildNodes()) {
    lista.append(
      crear("p", "Cargando refugios...")
    );
  }

  try {
    const refugios = await consultarRefugios();

    if (
      version !== versionRefugios ||
      !ciudadano
    ) {
      return;
    }

    const orden = {
      DISPONIBLE: 0,
      CASI_LLENO: 1,
      SIN_DATOS: 2,
      LLENO: 3,
      CERRADO: 4
    };

    refugios.sort((a, b) => {
      const estadoA = analizarRefugio(a).estado;
      const estadoB = analizarRefugio(b).estado;

      return (
        orden[estadoA] - orden[estadoB] ||
        String(a.nombre || "").localeCompare(
          String(b.nombre || ""),
          "es"
        )
      );
    });

    actualizarMapaRefugios(refugios);

    const conteos = {
      DISPONIBLE: 0,
      CASI_LLENO: 0,
      LLENO: 0,
      CERRADO: 0,
      SIN_DATOS: 0
    };

    for (const refugio of refugios) {
      conteos[analizarRefugio(refugio).estado]++;
    }

    lista.replaceChildren();

    /* ==================================
       RESUMEN DE REFUGIOS
    ================================== */

    const resumen = crear(
      "div",
      "",
      "refugios-resumen"
    );

    const informacion = crear("div");

    informacion.append(
      crear(
        "strong",
        "🏠 " + refugios.length +
        " refugio(s) visible(s)"
      ),
      crear(
        "p",
        "🟢 Disponibles: " + conteos.DISPONIBLE +
        " · 🟡 Casi llenos: " + conteos.CASI_LLENO +
        " · 🔴 Llenos: " + conteos.LLENO +
        " · Cerrados: " + conteos.CERRADO +
        " · Sin datos: " + conteos.SIN_DATOS
      ),
      crear(
        "small",
        "Última consulta: " +
        new Date().toLocaleTimeString("es-PE")
      )
    );

    const actualizar = crear(
      "button",
      "🔄 Actualizar refugios",
      "outline-btn"
    );

    actualizar.type = "button";

    actualizar.addEventListener(
      "click",
      async () => {
        actualizar.disabled = true;

        try {
          await cargarRefugiosCiudadano({
            silencioso: true
          });

        } finally {
          actualizar.disabled = false;
        }
      }
    );

    resumen.append(informacion, actualizar);
    lista.append(resumen);

    if (!refugios.length) {
      lista.append(
        crear(
          "p",
          "No hay refugios visibles. Comprueba los permisos SELECT de Supabase."
        )
      );
      return;
    }

    /* ==================================
       TARJETAS DE REFUGIOS
    ================================== */

    for (const refugio of refugios) {
      const datos = analizarRefugio(refugio);

      const tarjeta = crear(
        "article",
        "",
        "refugio-inteligente " + datos.color
      );

      tarjeta.append(
        crear(
          "h3",
          "🏠 " + (refugio.nombre || "Refugio")
        ),
        crear(
          "p",
          "📍 Dirección: " +
          (refugio.direccion || "No registrada")
        ),
        crear(
          "p",
          "👥 Capacidad total: " +
          (
            Number.isInteger(datos.capacidad) &&
            datos.capacidad > 0
              ? datos.capacidad + " personas"
              : "Sin confirmar"
          )
        ),
        crear(
          "span",
          nombreEstado(datos.estado),
          "refugio-estado " + datos.color
        )
      );

      /* ==================================
         OCUPACIÓN
      ================================== */

      if (datos.datosValidos) {
        tarjeta.append(
          crear(
            "p",
            "👤 Ocupación registrada: " +
            datos.ocupacion + " personas"
          )
        );

        const cupos = crear(
          "div",
          datos.estado === "CERRADO"
            ? "🔴 Refugio cerrado al público"
            : datos.estado === "LLENO"
              ? "🔴 Sin cupos libres registrados"
              : datos.libres +
                " cupos libres registrados",
          "refugio-cupos " + datos.color
        );

        tarjeta.append(cupos);

        tarjeta.append(
          crear(
            "p",
            "Ocupación: " +
            datos.porcentaje.toFixed(1) + "%"
          )
        );

        const barra = crear(
          "div",
          "",
          "refugio-barra"
        );

        const progreso = crear(
          "div",
          "",
          "refugio-progreso " + datos.color
        );

        progreso.style.width =
          datos.porcentaje + "%";

        barra.append(progreso);
        tarjeta.append(barra);

      } else {
        tarjeta.append(
          crear(
            "p",
            "⚠️ Ocupación todavía no confirmada."
          )
        );
      }

      /* ==================================
         AVISOS DE CAPACIDAD
      ================================== */

      if (datos.estado === "CASI_LLENO") {
        tarjeta.append(
          crear(
            "div",
            "⚠️ Este refugio está cerca de alcanzar " +
            "su capacidad máxima. Confirma sus cupos " +
            "antes de dirigirte allí.",
            "refugio-advertencia"
          )
        );
      }

      if (datos.estado === "LLENO") {
        tarjeta.append(
          crear(
            "div",
            "🔴 Este refugio alcanzó su capacidad " +
            "máxima registrada. Consulta otro refugio.",
            "refugio-advertencia"
          )
        );
      }

      /* ==================================
         MAPA Y RUTA
      ================================== */

      const acciones = crear(
        "div",
        "",
        "refugio-acciones"
      );

      if (
        coordenadasValidas(
          refugio.latitud,
          refugio.longitud
        )
      ) {
        const lat = Number(refugio.latitud);
        const lon = Number(refugio.longitud);

        if (
          mapaCiudadano &&
          refugio._marcadorMapa
        ) {
          const botonMapa = crear(
            "button",
            "🗺️ Ver en el mapa",
            "outline-btn"
          );

          botonMapa.type = "button";

          botonMapa.addEventListener(
            "click",
            () => {
              mapaCiudadano.invalidateSize(true);
              mapaCiudadano.setView([lat, lon], 15);

              refugio._marcadorMapa.openPopup();

              $("mapaCiudadano").scrollIntoView({
                behavior: "smooth",
                block: "center"
              });
            }
          );

          acciones.append(botonMapa);
        }

        if (
          datos.estado === "DISPONIBLE" ||
          datos.estado === "CASI_LLENO"
        ) {
          const enlace = document.createElement("a");

          enlace.className = "outline-btn";
          enlace.textContent = "🧭 Cómo llegar";

          enlace.href =
            "https://www.google.com/maps/dir/?api=1&destination=" +
            encodeURIComponent(lat + "," + lon);

          enlace.target = "_blank";
          enlace.rel = "noopener noreferrer";

          acciones.append(enlace);
        }

      } else {
        tarjeta.append(
          crear(
            "small",
            "📍 Ubicación exacta pendiente."
          )
        );
      }

      if (acciones.childNodes.length) {
        tarjeta.append(acciones);
      }

      tarjeta.append(
        crear(
          "small",
          "La ocupación y disponibilidad son datos " +
          "registrados por el supervisor y pueden cambiar. " +
          "Confirma con las autoridades antes de desplazarte.",
          "refugio-aviso"
        )
      );

      lista.append(tarjeta);
    }

  } catch (error) {
    if (version !== versionRefugios) return;

    lista.replaceChildren(
      crear(
        "p",
        "Error cargando refugios: " +
        errorTexto(error)
      )
    );
  }
}

/* ==========================================
   ACTUALIZACIÓN AUTOMÁTICA
========================================== */

function iniciarActualizacionRefugios() {
  if (intervaloRefugios) return;

  intervaloRefugios = setInterval(() => {
    if (ciudadano && !document.hidden) {
      cargarRefugiosCiudadano({
        silencioso: true
      });
    }
  }, 60000);
}

/* ==========================================
   SUPABASE REALTIME
========================================== */

function iniciarTiempoReal() {
  if (!ciudadano || canalTiempoReal) return;

  canalTiempoReal = db
    .channel("ciudadano-" + ciudadano.id)

    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "alertas"
      },
      () => cargarAlertasCiudadano()
    )

    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "reportes",
        filter: "usuario_id=eq." + ciudadano.id
      },
      () => cargarMisReportes()
    )

    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "refugios_temporales"
      },
      () => cargarRefugiosCiudadano({
        silencioso: true
      })
    )

    .subscribe();
}

/* ==========================================
   CERRAR SESIÓN
========================================== */

async function cerrarSesion() {
  try {
    if (intervaloRefugios) {
      clearInterval(intervaloRefugios);
      intervaloRefugios = null;
    }

    versionRefugios++;
    versionReportes++;
    versionAlertas++;

    if (canalTiempoReal) {
      await db.removeChannel(canalTiempoReal);
      canalTiempoReal = null;
    }

    const { error } = await db.auth.signOut();

    if (error) throw error;

    ciudadano = null;
    sesionActual = null;

    if (mapaCiudadano) {
      mapaCiudadano.remove();
      mapaCiudadano = null;
    }

    capaReportes = null;
    capaRefugios = null;
    marcadorSeleccionado = null;

    $("formReporte").reset();

    limpiarFotos();
    limpiarUbicacionSeleccionada();

    $("listaMisReportes").replaceChildren();
    $("alertasCiudadano").replaceChildren();
    $("refugiosCiudadano").replaceChildren();

    mostrarAcceso();
    prepararCambiarCuenta();

    mostrarMensaje("Sesión cerrada correctamente.");

  } catch (error) {
    mostrarMensaje(errorTexto(error), true);
  }
}

/* ==========================================
   INICIALIZACIÓN
========================================== */

document.addEventListener(
  "DOMContentLoaded",
  async () => {
    instalarEstilosRefugios();
    instalarEstilosEvidencias();

    mostrarAcceso();
    prepararCambiarCuenta();

    if (!db) {
      mostrarMensaje(
        "No se pudo iniciar Supabase.",
        true
      );
      return;
    }

    /* REGISTRO */

    $("formRegistro")?.addEventListener(
      "submit",
      registrar
    );

    /* LOGIN */

    $("formLogin")?.addEventListener(
      "submit",
      iniciarSesion
    );

    /* REPORTES */

    $("formReporte")?.addEventListener(
      "submit",
      enviarReporte
    );

    /* FOTOGRAFÍAS */

    inputFotos()?.addEventListener(
      "change",
      seleccionarFotos
    );

    /* ACTUALIZAR REPORTES */

    $("btnActualizarReportes")?.addEventListener(
      "click",
      cargarMisReportes
    );

    /* CERRAR SESIÓN */

    $("btnCerrarSesionCiudadano")?.addEventListener(
      "click",
      cerrarSesion
    );

    /* COORDENADAS */

    function sincronizarCoordenadas() {
      const lat = $("reporteLatitud").value;
      const lon = $("reporteLongitud").value;

      if (coordenadasValidas(lat, lon)) {
        seleccionarUbicacion(lat, lon);
      }
    }

    $("reporteLatitud")?.addEventListener(
      "change",
      sincronizarCoordenadas
    );

    $("reporteLongitud")?.addEventListener(
      "change",
      sincronizarCoordenadas
    );

    /* ACTUALIZAR AL REGRESAR */

    document.addEventListener(
      "visibilitychange",
      () => {
        if (!document.hidden && ciudadano) {
          cargarRefugiosCiudadano({
            silencioso: true
          });
        }
      }
    );

    /* RECUPERAR SESIÓN */

    try {
      const { data, error } =
        await db.auth.getSession();

      if (error) throw error;

      sesionActual = data.session;
      prepararCambiarCuenta();

      if (sesionActual) {
        await verificarUsuario(false);
      }

    } catch (error) {
      mostrarMensaje(errorTexto(error), true);
    }
  }
);

/* ==========================================
   FIN - ALERTA HUAYCO 2026
   SCRIPT.JS CIUDADANO
========================================== */
