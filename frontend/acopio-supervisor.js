"use strict";

(() => {

  let editando = null;
  let guardando = false;

  const el = id => document.getElementById(id);

  function instalarModulo() {

    const menu = document.querySelector(".sidebar-nav");
    const principal = document.querySelector(".supervisor-main");

    if (!menu || !principal) return;

    const estilo = document.createElement("style");

    estilo.textContent = `
      #formAcopio {
        background: white;
        padding: 25px;
        border: 1px solid #e2e8f0;
        border-radius: 18px;
        margin-bottom: 25px;
      }

      #formAcopio label {
        display: block;
        font-weight: 700;
        font-size: 13px;
        margin: 12px 0 7px;
      }

      #formAcopio input,
      #formAcopio textarea,
      #formAcopio select {
        width: 100%;
        padding: 12px;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        background: #f8fafc;
      }

      #listaAcopioSupervisor {
        display: grid;
        grid-template-columns:
          repeat(auto-fit, minmax(min(280px, 100%), 1fr));
        gap: 18px;
      }

      .acopio-inventario {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        margin: 15px 0;
      }

      .acopio-inventario div {
        background: #eff6ff;
        border-radius: 12px;
        padding: 12px 5px;
        text-align: center;
        font-size: 13px;
      }

      .acopio-inventario strong {
        display: block;
        font-size: 23px;
        margin: 8px 0;
        color: #102f50;
      }

      #mensajeAcopio {
        margin: 15px 0;
        font-weight: 700;
        overflow-wrap: anywhere;
      }
    `;

    document.head.append(estilo);

    const botonMenu = document.createElement("button");

    botonMenu.type = "button";
    botonMenu.id = "btnMenuAcopio";

    botonMenu.innerHTML = `
      <span class="nav-icon">📦</span>
      Centros de acopio
    `;

    menu.append(botonMenu);

    const seccion = document.createElement("section");

    seccion.id = "seccion-acopio";
    seccion.hidden = true;

    seccion.innerHTML = `
      <div class="section-heading">
        <h2>📦 Centros de acopio</h2>
        <p>
          Administración de víveres y ayuda humanitaria.
        </p>
      </div>

      <div class="section-actions">

        <button id="btnNuevoAcopio"
          class="primary-button" type="button">
          + Registrar centro
        </button>

        <button id="btnRecargarAcopio"
          class="secondary-button" type="button">
          🔄 Actualizar
        </button>

      </div>

      <form id="formAcopio" hidden>

        <h3 id="tituloFormAcopio">
          Registrar centro de acopio
        </h3>

        <label>Nombre del centro</label>
        <input id="acNombre" required maxlength="150">

        <label>Dirección</label>
        <input id="acDireccion" required maxlength="200">

        <label>Zona o localidad</label>
        <input id="acZona" required maxlength="100">

        <label>Descripción</label>
        <textarea id="acDescripcion"
          maxlength="1000" rows="3"></textarea>

        <div class="form-grid">

          <div>
            <label>Horario de atención</label>
            <input id="acHorario"
              placeholder="8:00 a.m. - 5:00 p.m.">
          </div>

          <div>
            <label>Teléfono de contacto</label>
            <input id="acTelefono"
              type="tel" maxlength="20">
          </div>

        </div>

        <h3>Inventario disponible</h3>

        <div class="form-grid">

          <div>
            <label>🍚 Alimentos (unidades)</label>
            <input id="acAlimentos" type="number"
              min="0" max="2147483647"
              step="1" value="0" required>
          </div>

          <div>
            <label>💧 Agua (unidades)</label>
            <input id="acAgua" type="number"
              min="0" max="2147483647"
              step="1" value="0" required>
          </div>

          <div>
            <label>👕 Ropa (unidades)</label>
            <input id="acRopa" type="number"
              min="0" max="2147483647"
              step="1" value="0" required>
          </div>

          <div>
            <label>Estado</label>

            <select id="acEstado">
              <option value="DISPONIBLE">
                Disponible
              </option>
              <option value="AGOTADO">
                Agotado
              </option>
              <option value="CERRADO">
                Cerrado
              </option>
            </select>
          </div>

        </div>

        <h3>📍 Ubicación geográfica</h3>

        <div class="form-grid">

          <div>
            <label>Latitud</label>
            <input id="acLatitud" type="number"
              step="any" min="-90" max="90">
          </div>

          <div>
            <label>Longitud</label>
            <input id="acLongitud" type="number"
              step="any" min="-180" max="180">
          </div>

        </div>

        <div class="form-actions">

          <button id="btnUbicacionAcopio"
            class="secondary-button" type="button">
            📍 Usar mi ubicación
          </button>

          <button id="btnGuardarAcopio"
            class="primary-button" type="submit">
            Guardar centro
          </button>

          <button id="btnCancelarAcopio"
            class="secondary-button" type="button">
            Cancelar
          </button>

        </div>

      </form>

      <p id="mensajeAcopio" role="status"></p>

      <div id="listaAcopioSupervisor"></div>
    `;

    principal.append(seccion);

    botonMenu.addEventListener("click", abrirModulo);

    menu.querySelectorAll("button[data-seccion]")
      .forEach(boton => {

        boton.addEventListener("click", () => {

          seccion.hidden = true;
          botonMenu.classList.remove("activo");

        });

      });

    el("btnNuevoAcopio")
      .addEventListener("click", nuevoCentro);

    el("btnRecargarAcopio")
      .addEventListener("click", cargarCentros);

    el("btnCancelarAcopio")
      .addEventListener("click", cerrarFormulario);

    el("btnUbicacionAcopio")
      .addEventListener("click", obtenerUbicacion);

    el("formAcopio")
      .addEventListener("submit", guardarCentro);

  }

  function mostrarMensaje(texto, error = false) {

    const caja = el("mensajeAcopio");

    caja.textContent = texto;
    caja.style.color = error ? "#dc2626" : "#15803d";

  }

  function abrirModulo() {

    if (!supervisor) return;

    mostrarSeccion("acopio");

    el("seccion-acopio").hidden = false;

    el("btnMenuAcopio").classList.add("activo");

    cargarCentros();

  }

  function nuevoCentro() {

    if (guardando) return;

    editando = null;

    el("formAcopio").reset();

    el("tituloFormAcopio").textContent =
      "Registrar centro de acopio";

    el("formAcopio").hidden = false;

    el("acNombre").focus();

  }

  function cerrarFormulario() {

    if (guardando) return;

    editando = null;

    el("formAcopio").reset();
    el("formAcopio").hidden = true;

  }

  function obtenerUbicacion() {

    if (!navigator.geolocation) {

      mostrarMensaje(
        "Tu navegador no admite geolocalización.", true
      );

      return;

    }

    mostrarMensaje("Obteniendo ubicación...");

    navigator.geolocation.getCurrentPosition(

      posicion => {

        el("acLatitud").value =
          posicion.coords.latitude.toFixed(6);

        el("acLongitud").value =
          posicion.coords.longitude.toFixed(6);

        mostrarMensaje("Ubicación obtenida correctamente.");

      },

      () => {

        mostrarMensaje(
          "No se pudo obtener la ubicación. Ingresa las coordenadas manualmente.",
          true
        );

      },

      {
        enableHighAccuracy: true,
        timeout: 15000
      }

    );

  }

  async function guardarCentro(evento) {

    evento.preventDefault();

    if (!supervisor || guardando) return;

    const latitud = el("acLatitud").value.trim();
    const longitud = el("acLongitud").value.trim();

    if (
      (latitud || longitud) &&
      !coordenadasValidas(latitud, longitud)
    ) {

      mostrarMensaje("Coordenadas inválidas.", true);
      return;

    }

    const datos = {

      nombre: el("acNombre").value.trim(),

      direccion: el("acDireccion").value.trim(),

      zona: el("acZona").value.trim(),

      descripcion: el("acDescripcion").value.trim(),

      horario: el("acHorario").value.trim(),

      telefono: el("acTelefono").value.trim(),

      alimentos: Number(el("acAlimentos").value),

      agua: Number(el("acAgua").value),

      ropa: Number(el("acRopa").value),

      estado: el("acEstado").value,

      latitud: latitud ? Number(latitud) : null,

      longitud: longitud ? Number(longitud) : null

    };

    if (!datos.nombre || !datos.direccion || !datos.zona) {

      mostrarMensaje(
        "Completa los campos obligatorios.", true
      );

      return;

    }

    if (
      [datos.alimentos, datos.agua, datos.ropa]
        .some(n => !Number.isInteger(n) || n < 0 || n > 2147483647)
    ) {

      mostrarMensaje("Inventario inválido.", true);
      return;

    }

    if (
      datos.estado === "DISPONIBLE" &&
      datos.alimentos === 0 &&
      datos.agua === 0 &&
      datos.ropa === 0
    ) {

      datos.estado = "AGOTADO";

    }

    guardando = true;

    el("btnGuardarAcopio").disabled = true;
    el("btnCancelarAcopio").disabled = true;

    try {

      let consulta;

      if (editando !== null) {

        consulta = db
          .from("centros_acopio")
          .update(datos)
          .eq("id", editando);

      } else {

        consulta = db
          .from("centros_acopio")
          .insert(datos);

      }

      const { data, error } = await consulta.select("id");

      if (error) throw error;

      if (!data?.length) {

        throw new Error(
          "Supabase no confirmó la operación."
        );

      }

      mostrarMensaje(
        editando !== null
          ? "Centro actualizado correctamente."
          : "Centro registrado correctamente."
      );

      editando = null;

      el("formAcopio").reset();
      el("formAcopio").hidden = true;

      await cargarCentros();

    } catch (error) {

      mostrarMensaje(error.message, true);

    } finally {

      guardando = false;

      el("btnGuardarAcopio").disabled = false;
      el("btnCancelarAcopio").disabled = false;

    }

  }

  async function cargarCentros() {

    if (!supervisor) return;

    const lista = el("listaAcopioSupervisor");

    lista.textContent = "Cargando centros...";

    try {

      const { data, error } = await db
        .from("centros_acopio")
        .select("*")
        .order("nombre");

      if (error) throw error;

      lista.replaceChildren();

      if (!data?.length) {

        lista.textContent =
          "Todavía no hay centros registrados.";

        return;

      }

      data.forEach(centro => {

        const tarjeta = crear(
          "article", "", "tarjeta-reporte"
        );

        tarjeta.append(

          crear("h3", "📦 " + centro.nombre),

          crear("p", "📍 " + centro.direccion),

          crear("p", "Zona: " + centro.zona),

          crear("p", centro.descripcion || ""),

          crear("p", "Horario: " +
            (centro.horario || "Por confirmar")),

          crear("p", "Teléfono: " +
            (centro.telefono || "No registrado"))

        );

        const inventario = crear(
          "div", "", "acopio-inventario"
        );

        const recursos = [

          ["🍚 Alimentos", centro.alimentos],

          ["💧 Agua", centro.agua],

          ["👕 Ropa", centro.ropa]

        ];

        recursos.forEach(([nombre, cantidad]) => {

          const bloque = crear("div");

          bloque.append(
            crear("span", nombre),
            crear("strong", cantidad ?? 0)
          );

          inventario.append(bloque);

        });

        tarjeta.append(inventario);

        const estado = crear(
          "p", "● " + centro.estado
        );

        estado.style.fontWeight = "800";

        estado.style.color =
          centro.estado === "DISPONIBLE"
            ? "#15803d"
            : centro.estado === "AGOTADO"
              ? "#d97706"
              : "#dc2626";

        tarjeta.append(estado);

        if (
          coordenadasValidas(
            centro.latitud,
            centro.longitud
          )
        ) {

          const mapa = crear("a", "🗺️ Ver ubicación");

          mapa.href =
            "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(
              centro.latitud + "," + centro.longitud
            );

          mapa.target = "_blank";
          mapa.rel = "noopener noreferrer";

          tarjeta.append(mapa);

        }

        const editar = crear("button", "✏️ Editar centro");

        editar.type = "button";

        editar.addEventListener(
          "click", () => editarCentro(centro)
        );

        const eliminar = crear(
          "button", "🗑️ Eliminar centro"
        );

        eliminar.type = "button";
        eliminar.style.background = "#dc2626";

        eliminar.addEventListener(
          "click", () => eliminarCentro(centro, eliminar)
        );

        tarjeta.append(editar, eliminar);

        lista.append(tarjeta);

      });

    } catch (error) {

      lista.textContent =
        "Error al cargar centros: " + error.message;

    }

  }

  function editarCentro(centro) {

    if (guardando) return;

    editando = centro.id;

    el("acNombre").value = centro.nombre;

    el("acDireccion").value = centro.direccion;

    el("acZona").value = centro.zona;

    el("acDescripcion").value = centro.descripcion || "";

    el("acHorario").value = centro.horario || "";

    el("acTelefono").value = centro.telefono || "";

    el("acAlimentos").value = centro.alimentos ?? 0;

    el("acAgua").value = centro.agua ?? 0;

    el("acRopa").value = centro.ropa ?? 0;

    el("acEstado").value = centro.estado;

    el("acLatitud").value = centro.latitud ?? "";

    el("acLongitud").value = centro.longitud ?? "";

    el("tituloFormAcopio").textContent =
      "Editar centro de acopio";

    el("formAcopio").hidden = false;

    el("formAcopio").scrollIntoView({
      behavior: "smooth"
    });

  }

  async function eliminarCentro(centro, boton) {

    if (!supervisor || guardando) return;

    const confirmar = window.confirm(
      "¿Deseas eliminar el centro " + centro.nombre + "?"
    );

    if (!confirmar) return;

    boton.disabled = true;

    try {

      const { data, error } = await db
        .from("centros_acopio")
        .delete()
        .eq("id", centro.id)
        .select("id");

      if (error) throw error;

      if (!data?.length) {

        throw new Error(
          "No se pudo confirmar la eliminación."
        );

      }

      if (editando === centro.id) {
        cerrarFormulario();
      }

      mostrarMensaje("Centro eliminado correctamente.");

      await cargarCentros();

    } catch (error) {

      mostrarMensaje(error.message, true);

    } finally {

      boton.disabled = false;

    }

  }

  document.addEventListener(
    "DOMContentLoaded",
    instalarModulo
  );

})();