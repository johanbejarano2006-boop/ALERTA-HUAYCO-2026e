
"use strict";

/*
==================================================
 ALERTA HUAYCO 2026
 GUARDIAN AUTOMATICO 24/7
 push-cliente.js - VAPID RENOVABLE
==================================================
 Este archivo solo utiliza la clave PUBLICA VAPID.
 Nunca coloques la clave privada en el navegador.
*/

(() => {
  const TABLA_SUSCRIPCIONES = "push_suscripciones";
  const SERVICE_WORKER = "./sw.js";
  const PANEL_ID = "ahPushPanel";
  const CLAVE_GUARDADA = "alerta_huayco_vapid_publica_v2";

  let procesando = false;
  let claveEnMemoria = "";

  // ==============================================
  // ELEMENTOS Y SUPABASE
  // ==============================================

  function elemento(id) {
    return document.getElementById(id);
  }

  function obtenerSupabase() {
    // Reutiliza la conexion creada en script.js.
    if (typeof db !== "undefined" && db && db.auth) {
      return db;
    }

    if (window.db && window.db.auth) {
      return window.db;
    }

    throw new Error(
      "No se encontro la conexion con Supabase. " +
      "Verifica que script.js se cargue antes de push-cliente.js."
    );
  }

  async function obtenerUsuario() {
    const { data, error } =
      await obtenerSupabase().auth.getUser();

    if (error) throw error;

    if (!data?.user) {
      throw new Error(
        "Debes iniciar sesion como ciudadano."
      );
    }

    return data.user;
  }

  // ==============================================
  // MENSAJES DEL PANEL
  // ==============================================

  function mostrarEstado(mensaje, tipo = "normal") {
    const salida = elemento("pushEstado");

    if (!salida) return;

    salida.textContent = mensaje;

    const colores = {
      normal: "#475569",
      correcto: "#047857",
      error: "#b91c1c",
      aviso: "#b45309"
    };

    salida.style.color =
      colores[tipo] || colores.normal;
  }

  function bloquearBotones(bloquear) {
    const panel = elemento(PANEL_ID);

    if (!panel) return;

    panel.querySelectorAll("button").forEach(boton => {
      boton.disabled = bloquear;
    });
  }

  async function ejecutar(operacion) {
    if (procesando) return;

    procesando = true;
    bloquearBotones(true);

    try {
      await operacion();
    } catch (error) {
      console.error("[GUARDIAN 24/7]", error);

      mostrarEstado(
        error?.message ||
          "Ocurrio un error inesperado.",
        "error"
      );
    } finally {
      procesando = false;
      bloquearBotones(false);
    }
  }

  // ==============================================
  // COMPATIBILIDAD WEB PUSH
  // ==============================================

  function validarCompatibilidad() {
    if (!window.isSecureContext) {
      throw new Error(
        "Abre ALERTA HUAYCO desde HTTPS o localhost " +
        "para utilizar las notificaciones."
      );
    }

    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      throw new Error(
        "Este navegador no admite Web Push."
      );
    }
  }

  // ==============================================
  // CLAVE PUBLICA VAPID
  // ==============================================

  // La clave PUBLICA se pega una vez
  // en el panel ciudadano.
  // Nunca guardar aqui la clave privada.

  function leerClaveGuardada() {
    try {
      return (
        localStorage.getItem(CLAVE_GUARDADA) || ""
      ).trim();
    } catch {
      return claveEnMemoria;
    }
  }

  function obtenerTextoClave() {
    return (
      elemento("pushClaveVapid")?.value.trim() ||
      claveEnMemoria ||
      leerClaveGuardada()
    );
  }

  function convertirClaveVapid(
    claveTexto = obtenerTextoClave()
  ) {
    const clave = String(
      claveTexto || ""
    ).trim();

    if (!clave) {
      throw new Error(
        "Primero pega la nueva PUBLIC KEY VAPID " +
        "en el panel del Guardian."
      );
    }

    if (!/^[A-Za-z0-9_-]+$/.test(clave)) {
      throw new Error(
        "La Public Key VAPID debe usar Base64URL, " +
        "sin espacios ni '='. " +
        "Copia solo la clave generada por la terminal."
      );
    }

    let cadena;

    try {
      const base64 = clave
        .replace(/-/g, "+")
        .replace(/_/g, "/");

      const relleno = "=".repeat(
        (4 - base64.length % 4) % 4
      );

      cadena = atob(base64 + relleno);
    } catch {
      throw new Error(
        "La clave publica VAPID no es valida."
      );
    }

    const bytes = Uint8Array.from(
      cadena,
      caracter => caracter.charCodeAt(0)
    );

    if (
      bytes.length !== 65 ||
      bytes[0] !== 4
    ) {
      throw new Error(
        "La clave publica VAPID tiene un " +
        "formato incorrecto. " +
        "Usa la Public Key de web-push, " +
        "no la Private Key."
      );
    }

    return bytes;
  }

  function guardarClavePublica() {
    const texto = obtenerTextoClave();

    const bytes = convertirClaveVapid(texto);

    claveEnMemoria = texto;

    try {
      localStorage.setItem(
        CLAVE_GUARDADA,
        texto
      );
    } catch {
      console.warn(
        "[GUARDIAN] No se pudo guardar " +
        "la clave localmente."
      );
    }

    return bytes;
  }

  function clavesIguales(anterior, nueva) {
    if (!anterior) return false;

    const bytes = new Uint8Array(anterior);

    return (
      bytes.length === nueva.length &&
      bytes.every(
        (valor, indice) =>
          valor === nueva[indice]
      )
    );
  }

  // ==============================================
  // SERVICE WORKER
  // ==============================================

  async function registrarServiceWorker() {
    validarCompatibilidad();

    return navigator.serviceWorker.register(
      SERVICE_WORKER
    );
  }

  // ==============================================
  // UBICACION APROXIMADA
  // ==============================================

  function obtenerUbicacion() {
    return new Promise((resolver, rechazar) => {
      if (!navigator.geolocation) {
        rechazar(
          new Error(
            "Tu navegador no permite obtener ubicacion."
          )
        );
        return;
      }

      navigator.geolocation.getCurrentPosition(
        posicion => {
          const lat =
            posicion.coords.latitude;

          const lon =
            posicion.coords.longitude;

          if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lon)
          ) {
            rechazar(
              new Error(
                "Se recibieron coordenadas invalidas."
              )
            );
            return;
          }

          resolver({
            latitud_aprox:
              Number(lat.toFixed(3)),

            longitud_aprox:
              Number(lon.toFixed(3)),

            ubicacion_actualizada_en:
              new Date().toISOString()
          });
        },

        error => rechazar(
          new Error(
            "No se pudo obtener tu ubicacion: " +
            error.message
          )
        ),

        {
          enableHighAccuracy: false,
          timeout: 15000,
          maximumAge: 60000
        }
      );
    });
  }

  // ==============================================
  // GUARDAR SUSCRIPCION EN SUPABASE
  // ==============================================

  async function guardarSuscripcion(
    usuario,
    suscripcion,
    compartirUbicacion
  ) {
    const datos = suscripcion.toJSON();

    if (
      !datos.endpoint ||
      !datos.keys?.p256dh ||
      !datos.keys?.auth
    ) {
      throw new Error(
        "La suscripcion del navegador esta incompleta."
      );
    }

    const registro = {
      usuario_id: usuario.id,

      endpoint: datos.endpoint,

      p256dh: datos.keys.p256dh,

      auth: datos.keys.auth,

      activo: true,

      actualizado_en:
        new Date().toISOString(),

      latitud_aprox: null,

      longitud_aprox: null,

      ubicacion_actualizada_en: null
    };

    let ubicacionGuardada = false;

    if (compartirUbicacion) {
      try {
        Object.assign(
          registro,
          await obtenerUbicacion()
        );

        ubicacionGuardada = true;
      } catch (error) {
        console.warn(
          "[GUARDIAN] Ubicacion no disponible:",
          error
        );
      }
    }

    const cliente = obtenerSupabase();

    const { error } = await cliente
      .from(TABLA_SUSCRIPCIONES)
      .upsert(
        registro,
        {
          onConflict: "usuario_id,endpoint"
        }
      );

    if (error) throw error;

    // Consultar el ID de la nueva suscripcion.

    let id = null;

    try {
      const respuesta = await cliente
        .from(TABLA_SUSCRIPCIONES)
        .select("id")
        .eq("usuario_id", usuario.id)
        .eq("endpoint", datos.endpoint)
        .maybeSingle();

      if (!respuesta.error) {
        id = respuesta.data?.id || null;
      }
    } catch (errorConsulta) {
      console.warn(
        "[GUARDIAN] No se pudo consultar el ID:",
        errorConsulta
      );
    }

    return {
      ubicacionGuardada,
      id
    };
  }

  // ==============================================
  // DESACTIVAR SUSCRIPCION ANTERIOR
  // ==============================================

  async function desactivarSuscripcionAnterior(
    usuario,
    endpointAnterior
  ) {
    if (!endpointAnterior) return;

    const { error } = await obtenerSupabase()
      .from(TABLA_SUSCRIPCIONES)
      .update({
        activo: false,

        actualizado_en:
          new Date().toISOString()
      })
      .eq("usuario_id", usuario.id)
      .eq("endpoint", endpointAnterior);

    if (error) {
      console.warn(
        "[GUARDIAN] La suscripcion anterior " +
        "no se pudo desactivar:",
        error
      );
    }
  }

  // ==============================================
  // ACTIVAR NOTIFICACIONES
  // ==============================================

  async function activarNotificaciones() {
    validarCompatibilidad();

    const clave = guardarClavePublica();

    let permiso = Notification.permission;

    if (permiso === "default") {
      permiso =
        await Notification.requestPermission();
    }

    if (permiso !== "granted") {
      throw new Error(
        "No se concedio el permiso de notificaciones. " +
        "Revisa los permisos del navegador."
      );
    }

    mostrarEstado(
      "Registrando dispositivo...",
      "normal"
    );

    const usuario = await obtenerUsuario();

    const registro =
      await registrarServiceWorker();

    let suscripcion =
      await registro.pushManager.getSubscription();

    let endpointAnterior = null;

    // Renovar la suscripcion si cambio VAPID.

    if (
      suscripcion &&
      !clavesIguales(
        suscripcion.options.applicationServerKey,
        clave
      )
    ) {
      endpointAnterior = suscripcion.endpoint;

      const cancelada =
        await suscripcion.unsubscribe();

      if (!cancelada) {
        throw new Error(
          "No se pudo cancelar la suscripcion antigua. " +
          "Intenta de nuevo desde este navegador."
        );
      }

      suscripcion = null;
    }

    // Crear una suscripcion con la nueva clave.

    if (!suscripcion) {
      suscripcion =
        await registro.pushManager.subscribe({
          userVisibleOnly: true,

          applicationServerKey: clave
        });
    }

    const compartirUbicacion = Boolean(
      elemento("pushCompartirZona")?.checked
    );

    const {
      ubicacionGuardada,
      id
    } = await guardarSuscripcion(
      usuario,
      suscripcion,
      compartirUbicacion
    );

    // Desactivar solamente el endpoint anterior.

    await desactivarSuscripcionAnterior(
      usuario,
      endpointAnterior
    );

    let mensaje =
      "Dispositivo registrado con la nueva clave VAPID.";

    if (ubicacionGuardada) {
      mensaje +=
        " Ubicacion aproximada guardada.";
    } else if (compartirUbicacion) {
      mensaje +=
        " No se pudo obtener la ubicacion; " +
        "usa Actualizar mi zona.";
    } else {
      mensaje +=
        " Activa Compartir zona para recibir " +
        "avisos por ubicacion.";
    }

    if (id) {
      mensaje +=
        " ID de esta suscripcion: " +
        id +
        ".";
    }

    mensaje +=
      " El envio del simulacro aun debe " +
      "comprobarse en Supabase.";

    mostrarEstado(
      mensaje,
      ubicacionGuardada
        ? "correcto"
        : "aviso"
    );

    console.log(
      "[GUARDIAN 24/7] Dispositivo registrado."
    );
  }

  // ==============================================
  // ACTUALIZAR ZONA
  // ==============================================

  async function actualizarZona() {
    validarCompatibilidad();

    if (
      !elemento("pushCompartirZona")?.checked
    ) {
      throw new Error(
        "Primero marca la casilla para autorizar " +
        "guardar tu ubicacion aproximada."
      );
    }

    const usuario = await obtenerUsuario();

    const registro =
      await registrarServiceWorker();

    const suscripcion =
      await registro.pushManager.getSubscription();

    if (!suscripcion) {
      throw new Error(
        "Primero debes activar las notificaciones."
      );
    }

    const clave = convertirClaveVapid();

    if (
      !clavesIguales(
        suscripcion.options.applicationServerKey,
        clave
      )
    ) {
      throw new Error(
        "La suscripcion usa la clave anterior. " +
        "Primero pulsa Activar notificaciones " +
        "para renovarla."
      );
    }

    mostrarEstado(
      "Obteniendo tu ubicacion...",
      "normal"
    );

    const ubicacion = await obtenerUbicacion();

    const { data, error } =
      await obtenerSupabase()
        .from(TABLA_SUSCRIPCIONES)
        .update({
          ...ubicacion,

          activo: true,

          actualizado_en:
            new Date().toISOString()
        })
        .eq("usuario_id", usuario.id)
        .eq(
          "endpoint",
          suscripcion.endpoint
        )
        .select("id");

    if (error) throw error;

    if (!data?.length) {
      throw new Error(
        "No encontramos tu dispositivo registrado. " +
        "Primero pulsa Activar notificaciones."
      );
    }

    mostrarEstado(
      "Tu ubicacion aproximada se actualizo " +
      "correctamente. Se utilizara para " +
      "filtrar futuros avisos.",
      "correcto"
    );
  }

  // ==============================================
  // DESACTIVAR NOTIFICACIONES
  // ==============================================

  async function desactivarNotificaciones() {
    validarCompatibilidad();

    const usuario = await obtenerUsuario();

    const registro =
      await registrarServiceWorker();

    const suscripcion =
      await registro.pushManager.getSubscription();

    if (!suscripcion) {
      mostrarEstado(
        "Este navegador no tiene una " +
        "suscripcion push activa.",
        "aviso"
      );
      return;
    }

    const { error } =
      await obtenerSupabase()
        .from(TABLA_SUSCRIPCIONES)
        .update({
          activo: false,

          actualizado_en:
            new Date().toISOString()
        })
        .eq("usuario_id", usuario.id)
        .eq(
          "endpoint",
          suscripcion.endpoint
        );

    if (error) throw error;

    const cancelada =
      await suscripcion.unsubscribe();

    mostrarEstado(
      cancelada
        ? "Las notificaciones push fueron " +
          "desactivadas en este dispositivo."
        : "Se desactivo en Supabase, pero " +
          "el navegador no confirmo la cancelacion.",

      cancelada
        ? "correcto"
        : "aviso"
    );
  }

  // ==============================================
  // COMPROBAR ESTADO DEL DISPOSITIVO
  // ==============================================

  async function comprobarEstado() {
    if (
      !window.isSecureContext ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      mostrarEstado(
        "Web Push no esta disponible " +
        "en este navegador.",
        "aviso"
      );
      return;
    }

    if (
      Notification.permission === "denied"
    ) {
      mostrarEstado(
        "Las notificaciones estan bloqueadas " +
        "en el navegador.",
        "aviso"
      );
      return;
    }

    const registro =
      await navigator.serviceWorker.getRegistration(
        "./"
      );

    if (!registro) {
      mostrarEstado(
        "Notificaciones aun no activadas."
      );
      return;
    }

    const suscripcion =
      await registro.pushManager.getSubscription();

    if (!suscripcion) {
      mostrarEstado(
        "Este dispositivo todavia no esta suscrito."
      );
      return;
    }

    // Detectar suscripciones con claves anteriores.

    const textoClave = obtenerTextoClave();

    if (!textoClave) {
      mostrarEstado(
        "Hay una suscripcion anterior. " +
        "Pega la nueva Public Key y pulsa " +
        "Activar notificaciones para renovarla.",
        "aviso"
      );
      return;
    }

    try {
      const clave =
        convertirClaveVapid(textoClave);

      if (
        !clavesIguales(
          suscripcion.options.applicationServerKey,
          clave
        )
      ) {
        mostrarEstado(
          "La suscripcion usa otra clave VAPID. " +
          "Pulsa Activar notificaciones " +
          "para renovarla.",
          "aviso"
        );
        return;
      }
    } catch (error) {
      mostrarEstado(
        error.message,
        "aviso"
      );
      return;
    }

    try {
      const usuario = await obtenerUsuario();

      const { data, error } =
        await obtenerSupabase()
          .from(TABLA_SUSCRIPCIONES)
          .select(
            "id,activo,latitud_aprox,longitud_aprox"
          )
          .eq("usuario_id", usuario.id)
          .eq(
            "endpoint",
            suscripcion.endpoint
          )
          .maybeSingle();

      if (error) throw error;

      if (data?.activo) {
        const tieneZona =
          data.latitud_aprox !== null &&
          data.longitud_aprox !== null;

        mostrarEstado(
          tieneZona
            ? "Dispositivo registrado con zona " +
              "aproximada. ID: " +
              data.id +
              ". Envio de simulacros pendiente de prueba."
            : "Dispositivo registrado sin ubicacion. " +
              "Puedes actualizar tu zona. ID: " +
              data.id,

          tieneZona
            ? "correcto"
            : "aviso"
        );
      } else {
        mostrarEstado(
          "Existe una suscripcion en el navegador, " +
          "pero debes registrarla en Supabase. " +
          "Pulsa Activar notificaciones.",
          "aviso"
        );
      }
    } catch (error) {
      console.warn(
        "[GUARDIAN] No se pudo comprobar el estado:",
        error
      );

      mostrarEstado(
        "Inicia sesion para comprobar " +
        "el registro de este dispositivo.",
        "aviso"
      );
    }
  }

  // ==============================================
  // PANEL VISUAL DEL CIUDADANO
  // ==============================================

  function crearPanel() {
    const panelCiudadano =
      elemento("panelCiudadano");

    if (
      !panelCiudadano ||
      elemento(PANEL_ID)
    ) {
      return;
    }

    const seccion =
      document.createElement("section");

    seccion.id = PANEL_ID;

    seccion.style.cssText = `
      margin:20px 0;
      padding:24px;
      background:#fff;
      border:1px solid #dbe5f0;
      border-radius:18px;
      box-shadow:0 8px 25px rgba(15,23,42,.05);
    `;

    seccion.innerHTML = `
      <div style="
        display:flex;
        align-items:center;
        gap:12px;
        margin-bottom:12px;
      ">
        <div style="
          width:48px;
          height:48px;
          display:grid;
          place-items:center;
          background:#eff6ff;
          border-radius:14px;
          font-size:25px;
        ">
          🔔
        </div>

        <div>
          <h2 style="
            margin:0;
            color:#102f50;
            font-size:20px;
          ">
            GUARDIAN AUTOMATICO 24/7
          </h2>

          <p style="
            margin:5px 0 0;
            color:#64748b;
            font-size:12px;
          ">
            Registro de avisos preventivos
            en tu dispositivo
          </p>
        </div>
      </div>

      <p style="
        color:#475569;
        font-size:13px;
        line-height:1.8;
        margin:0 0 16px;
      ">
        Activa las notificaciones para recibir
        avisos de prueba cuando el servicio
        de envio este configurado.

        Puedes autorizar tu ubicacion aproximada
        para filtrar avisos por zona.
      </p>

      <div style="
        margin:12px 0 18px;
        padding:14px;
        border:1px solid #bfdbfe;
        border-radius:12px;
        background:#eff6ff;
      ">
        <label
          for="pushClaveVapid"
          style="
            display:block;
            font-weight:800;
            font-size:13px;
            color:#174e82;
            margin-bottom:8px;
          "
        >
          🔑 Nueva Public Key VAPID
        </label>

        <input
          id="pushClaveVapid"
          type="text"
          autocomplete="off"
          spellcheck="false"
          placeholder="Pega aqui la Public Key nueva"
          style="
            box-sizing:border-box;
            width:100%;
            padding:12px;
            border:1px solid #93c5fd;
            border-radius:9px;
            background:#fff;
            color:#102f50;
            font-size:12px;
          "
        />

        <p style="
          margin:8px 0 0;
          color:#475569;
          font-size:11px;
          line-height:1.6;
        ">
          Pega solamente la
          <b>Public Key</b>
          generada con web-push.

          Se guardara en este navegador
          al pulsar Activar.

          Nunca pegues la Private Key aqui.
        </p>
      </div>

      <label style="
        display:flex;
        align-items:flex-start;
        gap:10px;
        margin:12px 0 18px;
        cursor:pointer;
        font-size:13px;
        line-height:1.6;
        color:#334155;
      ">
        <input
          type="checkbox"
          id="pushCompartirZona"
          style="
            width:18px;
            height:18px;
            flex-shrink:0;
            margin-top:3px;
            accent-color:#1769b4;
          "
        />

        <span>
          Autorizo guardar mi ubicacion
          aproximada para recibir avisos
          correspondientes a mi zona.

          Puedo desactivar las notificaciones
          cuando lo desee.
        </span>
      </label>

      <div style="
        display:flex;
        flex-wrap:wrap;
        gap:10px;
        margin-top:15px;
      ">
        <button
          id="pushActivar"
          type="button"
          style="
            padding:12px 17px;
            background:#1769b4;
            color:#fff;
            border:0;
            border-radius:10px;
            font-weight:800;
          "
        >
          🔔 Activar notificaciones
        </button>

        <button
          id="pushActualizar"
          type="button"
          style="
            padding:12px 17px;
            background:#eff6ff;
            color:#174e82;
            border:1px solid #bfdbfe;
            border-radius:10px;
            font-weight:800;
          "
        >
          📍 Actualizar mi zona
        </button>

        <button
          id="pushDesactivar"
          type="button"
          style="
            padding:12px 17px;
            background:#fff1f2;
            color:#be123c;
            border:1px solid #fecdd3;
            border-radius:10px;
            font-weight:800;
          "
        >
          Desactivar
        </button>
      </div>

      <div
        id="pushEstado"
        role="status"
        aria-live="polite"
        style="
          margin-top:17px;
          padding:13px 15px;
          background:#f8fafc;
          border:1px solid #e2e8f0;
          border-radius:10px;
          color:#475569;
          font-size:12px;
          line-height:1.7;
          overflow-wrap:anywhere;
        "
      >
        Verificando estado del dispositivo...
      </div>

      <p style="
        margin:13px 0 0;
        color:#64748b;
        font-size:11px;
        line-height:1.7;
      ">
        Este modulo no confirma peligros reales
        ni reemplaza los servicios oficiales
        de emergencia.

        La ubicacion solo se actualiza
        cuando el ciudadano lo autoriza.
      </p>
    `;

    // Colocar el panel en la vista ciudadana.

    const encabezado =
      panelCiudadano.querySelector(
        ".panel-top"
      );

    if (encabezado) {
      encabezado.insertAdjacentElement(
        "afterend",
        seccion
      );
    } else {
      panelCiudadano.prepend(seccion);
    }

    // Recuperar la clave publica guardada.

    elemento("pushClaveVapid").value =
      leerClaveGuardada();

    // Eventos de los botones.

    elemento("pushActivar")
      .addEventListener(
        "click",
        () => ejecutar(
          activarNotificaciones
        )
      );

    elemento("pushActualizar")
      .addEventListener(
        "click",
        () => ejecutar(
          actualizarZona
        )
      );

    elemento("pushDesactivar")
      .addEventListener(
        "click",
        () => ejecutar(
          desactivarNotificaciones
        )
      );

    comprobarEstado().catch(error => {
      console.warn(
        "[GUARDIAN] No se pudo comprobar el estado:",
        error
      );

      mostrarEstado(
        "Pulsa Activar notificaciones " +
        "para registrar este dispositivo."
      );
    });
  }

  // ==============================================
  // INICIALIZACION
  // ==============================================

  function iniciar() {
    crearPanel();

    console.log(
      "[ALERTA HUAYCO 2026] " +
      "Modulo de notificaciones push cargado."
    );
  }

  if (
    document.readyState === "loading"
  ) {
    document.addEventListener(
      "DOMContentLoaded",
      iniciar,
      { once: true }
    );
  } else {
    iniciar();
  }

  // ==============================================
  // API PUBLICA DEL MODULO
  // ==============================================

  window.AHPush = {
    activar: activarNotificaciones,
    actualizarZona,
    desactivar: desactivarNotificaciones,
    comprobarEstado
  };
})();
