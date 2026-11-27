"use strict";

(() => {

  let usuarioActual = null;
  let version = 0;
  let enviando = false;
  let ultimoEnvio = 0;

  const elemento = id => document.getElementById(id);

  // ==========================================
  // MENSAJES DEL SISTEMA
  // ==========================================

  function estado(texto, error = false) {

    const caja = elemento("estadoWhatsApp");

    if (!caja) return;

    caja.textContent = texto;

    caja.style.color = error
      ? "#b91c1c"
      : "#047857";

  }

  function crearElemento(tag, texto = "", clase = "") {

    const nodo = document.createElement(tag);

    nodo.textContent = texto;
    nodo.className = clase;

    return nodo;

  }

  // ==========================================
  // CENTROS DE ACOPIO
  // ==========================================

  async function cargarCentros() {

    const lista = elemento("centrosAcopioCiudadano");

    if (!usuarioActual || !lista) return;

    const turno = version;

    lista.textContent = "Cargando centros de acopio...";

    try {

      const { data, error } = await db
        .from("centros_acopio")
        .select("*")
        .order("nombre");

      if (turno !== version) return;

      if (error) throw error;

      lista.replaceChildren();

      if (!data?.length) {

        lista.textContent =
          "Todavía no hay centros de acopio registrados.";

        return;

      }

      data.forEach(centro => {

        const tarjeta = crearElemento(
          "article",
          "",
          "tarjeta-reporte"
        );

        tarjeta.style.cssText = `
          background: white;
          padding: 22px;
          border-radius: 16px;
          border: 1px solid #dbeafe;
          border-left: 5px solid #2563eb;
          box-shadow: 0 5px 15px rgba(0,0,0,.05);
        `;

        tarjeta.append(

          crearElemento(
            "h3",
            "📦 " + centro.nombre
          ),

          crearElemento(
            "p",
            "📍 Dirección: " + centro.direccion
          ),

          crearElemento(
            "p",
            "Zona: " + centro.zona
          ),

          crearElemento(
            "p",
            "🍚 Alimentos: " + (centro.alimentos ?? 0)
          ),

          crearElemento(
            "p",
            "💧 Agua: " + (centro.agua ?? 0)
          ),

          crearElemento(
            "p",
            "👕 Ropa: " + (centro.ropa ?? 0)
          ),

          crearElemento(
            "p",
            "🕐 Horario: " +
            (centro.horario || "Por confirmar")
          ),

          crearElemento(
            "p",
            "📞 Teléfono: " +
            (centro.telefono || "No registrado")
          ),

          crearElemento(
            "p",
            centro.descripcion || ""
          )

        );

        const disponible =
          centro.estado === "DISPONIBLE";

        const etiqueta = crearElemento(
          "span",
          "● " + centro.estado,
          "status-pill"
        );

        etiqueta.style.cssText = `
          display: inline-block;
          padding: 8px 14px;
          border-radius: 20px;
          font-weight: bold;
          margin: 10px 0;
          background: ${
            disponible ? "#dcfce7" : "#fee2e2"
          };
          color: ${
            disponible ? "#15803d" : "#b91c1c"
          };
        `;

        tarjeta.append(etiqueta);

        if (

          centro.latitud != null &&
          centro.longitud != null &&

          Number.isFinite(Number(centro.latitud)) &&
          Number.isFinite(Number(centro.longitud)) &&

          Math.abs(Number(centro.latitud)) <= 90 &&
          Math.abs(Number(centro.longitud)) <= 180

        ) {

          const enlace = crearElemento(
            "a",
            "🗺️ Ver ubicación",
            "outline-btn"
          );

          enlace.href =
            "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(
              centro.latitud + "," + centro.longitud
            );

          enlace.target = "_blank";
          enlace.rel = "noopener noreferrer";

          enlace.style.cssText = `
            display: block;
            margin-top: 12px;
            padding: 12px;
            background: #2563eb;
            color: white;
            text-align: center;
            border-radius: 10px;
            text-decoration: none;
            font-weight: bold;
          `;

          tarjeta.append(enlace);

        }

        lista.append(tarjeta);

      });

    } catch (error) {

      if (turno === version) {

        lista.textContent =
          "Error al consultar centros: " + error.message;

      }

    }

  }

  // ==========================================
  // CARGAR PREFERENCIAS DE WHATSAPP
  // ==========================================

  async function cargarWhatsApp() {

    if (!usuarioActual) return;

    const turno = version;

    const boton = elemento("btnGuardarWhatsApp");

    boton.disabled = true;

    try {

      const { data, error } = await db
        .from("whatsapp_ciudadanos")
        .select("telefono,zona,consentimiento")
        .eq("usuario_id", usuarioActual.id)
        .maybeSingle();

      if (turno !== version) return;

      if (error) throw error;

      if (data) {

        elemento("telefonoWhatsApp").value =
          data.telefono.replace(/^\+51/, "");

        elemento("zonaWhatsApp").value =
          data.zona;

        elemento("consentimientoWhatsApp").checked =
          data.consentimiento;

        estado(
          data.consentimiento
            ? "WhatsApp registrado. Puedes realizar una prueba."
            : "Notificaciones de WhatsApp desautorizadas."
        );

      } else {

        elemento("formWhatsApp").reset();

        estado("Registra tu número de WhatsApp.");

      }

    } catch (error) {

      if (turno === version) {

        estado(
          "Error: " + error.message,
          true
        );

      }

    } finally {

      if (turno === version) {

        boton.disabled = false;

      }

    }

  }

  // ==========================================
  // GUARDAR PREFERENCIAS
  // ==========================================

  async function guardarWhatsApp(evento) {

    evento.preventDefault();

    if (!usuarioActual) return;

    const turno = version;

    const telefono =
      elemento("telefonoWhatsApp").value.trim();

    const zona =
      elemento("zonaWhatsApp").value.trim();

    const consentimiento =
      elemento("consentimientoWhatsApp").checked;

    if (!/^9[0-9]{8}$/.test(telefono)) {

      estado(
        "Ingresa un celular peruano válido de 9 dígitos.",
        true
      );

      return;

    }

    if (!zona) {

      estado("Ingresa tu zona o sector.", true);

      return;

    }

    const boton = elemento("btnGuardarWhatsApp");

    boton.disabled = true;

    try {

      const { error } = await db
        .from("whatsapp_ciudadanos")
        .upsert({

          usuario_id: usuarioActual.id,

          telefono: "+51" + telefono,

          zona: zona,

          consentimiento: consentimiento

        }, {

          onConflict: "usuario_id"

        });

      if (turno !== version) return;

      if (error) throw error;

      estado(

        consentimiento

          ? "✅ Preferencias guardadas correctamente."

          : "Preferencias guardadas. Notificaciones desautorizadas."

      );

    } catch (error) {

      if (turno === version) {

        estado("Error: " + error.message, true);

      }

    } finally {

      if (turno === version) {

        boton.disabled = false;

      }

    }

  }

  // ==========================================
  // ENVIAR MENSAJE DE PRUEBA
  // ==========================================

  async function probarWhatsApp() {

    if (!usuarioActual || enviando) return;

    if (!elemento("consentimientoWhatsApp").checked) {

      estado(
        "Debes autorizar y guardar tus preferencias primero.",
        true
      );

      return;

    }

    if (Date.now() - ultimoEnvio < 30000) {

      estado(
        "Espera 30 segundos antes de realizar otra prueba.",
        true
      );

      return;

    }

    const turno = version;

    const boton = elemento("btnProbarWhatsApp");

    enviando = true;

    ultimoEnvio = Date.now();

    boton.disabled = true;

    boton.textContent = "⏳ Enviando mensaje...";

    estado("Conectando con WhatsApp Business...");

    try {

      const { data, error } =
        await db.auth.getSession();

      if (turno !== version) return;

      if (error || !data.session) {

        throw new Error("Debes iniciar sesión.");

      }

      const respuesta = await fetch(

        SUPABASE_URL + "/functions/v1/rapid-task",

        {

          method: "POST",

          headers: {

            "Authorization":
              "Bearer " + data.session.access_token,

            "apikey": SUPABASE_PUBLIC_KEY,

            "Content-Type": "application/json"

          },

          body: JSON.stringify({})

        }

      );

      const resultado = await respuesta.json();

      if (turno !== version) return;

      if (!respuesta.ok || !resultado.success) {

        throw new Error(

          resultado.detalle ||

          resultado.error ||

          resultado.mensaje ||

          resultado.message ||

          "Error al enviar mensaje"

        );

      }

      estado(
        "✅ Mensaje aceptado por WhatsApp. Revisa tu celular."
      );

    } catch (error) {

      if (turno === version) {

        estado(
          "❌ " + error.message,
          true
        );

      }

    } finally {

      enviando = false;

      boton.disabled = !usuarioActual;

      boton.textContent =
        "📲 Enviar mensaje de prueba";

    }

  }

  // ==========================================
  // CREAR BOTÓN DE PRUEBA
  // ==========================================

  function instalarBotonPrueba() {

    const formulario = elemento("formWhatsApp");

    if (!formulario) return;

    if (elemento("btnProbarWhatsApp")) return;

    const boton = document.createElement("button");

    boton.type = "button";

    boton.id = "btnProbarWhatsApp";

    boton.textContent =
      "📲 Enviar mensaje de prueba";

    boton.disabled = true;

    boton.style.cssText = `
      background: #25D366;
      color: #ffffff;
      padding: 15px;
      border: none;
      border-radius: 12px;
      font-weight: bold;
      font-size: 15px;
      cursor: pointer;
      width: 100%;
      margin-top: 15px;
      box-shadow: 0 4px 12px rgba(37,211,102,.25);
    `;

    formulario.appendChild(boton);

    boton.addEventListener(
      "click",
      probarWhatsApp
    );

  }

  // ==========================================
  // SINCRONIZAR SESIÓN DEL CIUDADANO
  // ==========================================

  function sincronizarUsuario() {

    const nuevo =
      typeof ciudadano !== "undefined"
        ? ciudadano
        : null;

    if (nuevo?.id === usuarioActual?.id) return;

    version++;

    usuarioActual = nuevo;

    elemento("formWhatsApp").reset();

    elemento("btnGuardarWhatsApp").disabled = true;

    elemento("btnProbarWhatsApp").disabled =
      !usuarioActual || enviando;

    elemento("centrosAcopioCiudadano").replaceChildren();

    if (usuarioActual) {

      cargarCentros();

      cargarWhatsApp();

    } else {

      estado(
        "Inicia sesión para registrar tus preferencias."
      );

    }

  }

  // ==========================================
  // INICIAR MÓDULO
  // ==========================================

  document.addEventListener("DOMContentLoaded", () => {

    if (typeof db === "undefined" || !db) {

      console.error(
        "No se encontró la conexión con Supabase."
      );

      return;

    }

    const requeridos = [

      "formWhatsApp",

      "telefonoWhatsApp",

      "zonaWhatsApp",

      "consentimientoWhatsApp",

      "btnGuardarWhatsApp",

      "estadoWhatsApp",

      "centrosAcopioCiudadano",

      "btnActualizarAcopio",

      "panelCiudadano"

    ];

    if (requeridos.some(id => !elemento(id))) {

      console.error(
        "Faltan elementos del módulo Acopio y WhatsApp."
      );

      return;

    }

    instalarBotonPrueba();

    elemento("btnActualizarAcopio")
      .addEventListener(
        "click",
        cargarCentros
      );

    elemento("formWhatsApp")
      .addEventListener(
        "submit",
        guardarWhatsApp
      );

    const panel = elemento("panelCiudadano");

    const observador = new MutationObserver(
      sincronizarUsuario
    );

    observador.observe(panel, {

      attributes: true,

      attributeFilter: ["hidden"]

    });

    db.auth.onAuthStateChange(() => {

      setTimeout(sincronizarUsuario, 0);

    });

    sincronizarUsuario();

    console.log(
      "ALERTA HUAYCO 2026 - Acopio y WhatsApp cargados."
    );

  });

})();