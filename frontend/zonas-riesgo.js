
/* ==========================================
   ALERTA HUAYCO 2026
   ALERTAS INTELIGENTES POR UBICACIÓN
========================================== */

(() => {
  "use strict";

  const $z = id => document.getElementById(id);
  const CENTRO = [-11.94, -76.70];

  let ubicacion = null;
  let mapa = null;
  let marcador = null;
  let circulo = null;

  function coordenadasValidas(lat, lon) {
    return lat !== "" && lon !== "" &&
      lat !== null && lon !== null &&
      Number.isFinite(Number(lat)) &&
      Number.isFinite(Number(lon)) &&
      Number(lat) >= -90 && Number(lat) <= 90 &&
      Number(lon) >= -180 && Number(lon) <= 180;
  }

  /* DISTANCIA ENTRE DOS COORDENADAS */

  function distanciaMetros(a, b, c, d) {
    const rad = Math.PI / 180;
    const dLat = (c - a) * rad;
    const dLon = (d - b) * rad;

    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(a * rad) * Math.cos(c * rad) *
      Math.sin(dLon / 2) ** 2;

    return 6371000 * 2 *
      Math.asin(Math.min(1, Math.sqrt(h)));
  }

  /* COMPROBAR SI EL CIUDADANO ESTÁ EN LA ZONA */

  function evaluar(alerta) {
    const { latitud, longitud, radio_metros } = alerta;

    if (
      latitud == null &&
      longitud == null &&
      radio_metros == null
    ) {
      return { tipo: "GENERAL", avisar: true };
    }

    if (
      !coordenadasValidas(latitud, longitud) ||
      !Number.isFinite(Number(radio_metros)) ||
      Number(radio_metros) <= 0
    ) {
      return { tipo: "INVALIDA", avisar: false };
    }

    if (!ubicacion) {
      return { tipo: "SIN_UBICACION", avisar: false };
    }

    const distancia = distanciaMetros(
      ubicacion.lat,
      ubicacion.lon,
      Number(latitud),
      Number(longitud)
    );

    const radio = Number(radio_metros);

    return {
      tipo: "ZONA",
      distancia,
      radio,
      avisar: distancia <= radio
    };
  }

  function descripcion(alerta) {
    const resultado = evaluar(alerta);

    if (resultado.tipo === "GENERAL") {
      return "📢 Aviso general para todos los ciudadanos.";
    }

    if (resultado.tipo === "SIN_UBICACION") {
      return "📍 Alerta por zona. Activa tu ubicación para comprobar si estás cerca.";
    }

    if (resultado.tipo === "INVALIDA") {
      return "⚠️ La zona de esta alerta no está configurada correctamente.";
    }

    const distancia = Math.round(resultado.distancia);

    return resultado.avisar
      ? `📍 Posible proximidad: a ${distancia} m del punto de riesgo (radio ${resultado.radio} m).`
      : `📍 A ${distancia} m del punto de riesgo; fuera del radio configurado de ${resultado.radio} m.`;
  }

  /* ESTILOS */

  function instalarEstilos() {
    if ($z("ahEstilosZonas")) return;

    const style = document.createElement("style");
    style.id = "ahEstilosZonas";

    style.textContent = `
      .ah-zonas-box {
        margin: 14px 0 22px;
        padding: 18px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        border-radius: 14px;
        color: #17324d;
      }

      .ah-zonas-box h3 {
        margin: 0 0 8px;
        font-size: 17px;
      }

      .ah-zonas-box p {
        margin: 8px 0;
        line-height: 1.5;
        font-size: 13px;
      }

      .ah-zonas-box button {
        margin: 7px 8px 0 0;
        padding: 10px 14px;
        border: 0;
        border-radius: 10px;
        background: #1769b4;
        color: white;
        cursor: pointer;
        font-weight: 700;
      }

      .ah-zonas-box button.ah-secundario {
        background: #64748b;
      }

      #ahZonaSupervisor {
        margin: 18px 0;
        padding: 18px;
        border: 1px solid #bfdbfe;
        border-radius: 14px;
        background: #f8fbff;
      }

      #ahZonaSupervisor[hidden],
      #ahZonaCampos[hidden] {
        display: none !important;
      }

      #ahZonaSupervisor p {
        font-size: 12px;
        line-height: 1.6;
        color: #475569;
      }

      #ahMapaZona {
        height: 270px;
        margin-top: 12px;
        border-radius: 12px;
        z-index: 1;
      }

      .ah-zonas-grid {
        display: grid;
        grid-template-columns:
          repeat(auto-fit, minmax(140px, 1fr));
        gap: 10px;
      }
    `;

    document.head.append(style);
  }

  /* PANEL CIUDADANO */

  function instalarCiudadano() {
    const panel = $z("panelCiudadano");

    if (!panel || $z("ahZonaCiudadano")) return;

    const caja = document.createElement("section");

    caja.id = "ahZonaCiudadano";
    caja.className = "ah-zonas-box";

    caja.innerHTML = `
      <h3>📍 Alertas inteligentes por ubicación</h3>

      <p>
        Compararemos tu ubicación con las zonas
        de riesgo registradas. Tu ubicación se
        usa solo en este navegador mientras
        la página esté abierta.
      </p>

      <button id="ahUsarUbicacion" type="button">
        Usar mi ubicación
      </button>

      <button
        id="ahDesactivarUbicacion"
        type="button"
        class="ah-secundario"
      >
        Dejar de usar mi ubicación
      </button>

      <p id="ahEstadoUbicacion" role="status">
        Ubicación no activada. Recibirás avisos
        generales; las alertas por zona seguirán
        visibles en la lista.
      </p>
    `;

    const cabecera = panel.querySelector(".panel-top");

    if (cabecera) {
      cabecera.insertAdjacentElement("afterend", caja);
    } else {
      panel.prepend(caja);
    }

    /* ACTIVAR UBICACIÓN */

    $z("ahUsarUbicacion").addEventListener(
      "click",
      () => {
        const estado = $z("ahEstadoUbicacion");

        if (
          !window.isSecureContext ||
          !navigator.geolocation
        ) {
          estado.textContent =
            "La ubicación requiere HTTPS o localhost y un navegador compatible.";
          return;
        }

        estado.textContent = "Solicitando ubicación...";

        navigator.geolocation.getCurrentPosition(
          posicion => {
            if (
              typeof ciudadano === "undefined" ||
              !ciudadano
            ) return;

            ubicacion = {
              lat: posicion.coords.latitude,
              lon: posicion.coords.longitude,
              precision: posicion.coords.accuracy
            };

            estado.textContent =
              "Ubicación activada (precisión estimada: " +
              Math.round(ubicacion.precision) +
              " m). Pulsa de nuevo para actualizarla si te desplazas.";

            document.dispatchEvent(
              new Event("ah:ubicacion-actualizada")
            );

            if (
              typeof cargarAlertasCiudadano === "function"
            ) {
              cargarAlertasCiudadano();
            }
          },

          error => {
            estado.textContent =
              "No se pudo obtener tu ubicación (" +
              error.message +
              "). Seguirás viendo las alertas generales.";
          },

          {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 30000
          }
        );
      }
    );

    /* DESACTIVAR UBICACIÓN */

    $z("ahDesactivarUbicacion").addEventListener(
      "click",
      () => {
        ubicacion = null;

        $z("ahEstadoUbicacion").textContent =
          "Ubicación desactivada. Solo recibirás avisos generales.";

        document.dispatchEvent(
          new Event("ah:ubicacion-actualizada")
        );

        if (
          typeof cargarAlertasCiudadano === "function"
        ) {
          cargarAlertasCiudadano();
        }
      }
    );

    $z("btnCerrarSesionCiudadano")
      ?.addEventListener("click", () => {
        ubicacion = null;

        $z("ahEstadoUbicacion").textContent =
          "Ubicación no activada.";
      });
  }

  /* MAPA PARA EL SUPERVISOR */

  function actualizarMapaZona() {
    if (!mapa) return;

    if (marcador) mapa.removeLayer(marcador);
    if (circulo) mapa.removeLayer(circulo);

    marcador = null;
    circulo = null;

    const lat = $z("ahLatitudZona").value.trim();
    const lon = $z("ahLongitudZona").value.trim();
    const radio = Number($z("ahRadioZona").value);

    if (!coordenadasValidas(lat, lon)) return;

    const punto = [Number(lat), Number(lon)];

    marcador = L.marker(punto).addTo(mapa);

    if (Number.isFinite(radio) && radio > 0) {
      circulo = L.circle(punto, {
        radius: radio,
        color: "#dc2626",
        fillOpacity: 0.08
      }).addTo(mapa);
    }

    mapa.setView(
      punto,
      Math.max(mapa.getZoom(), 13)
    );
  }

  function prepararMapaZona() {
    const form = $z("formNuevaAlerta");

    if (
      !form ||
      form.hidden ||
      $z("ahAlcanceAlerta").value !== "ZONA" ||
      !window.L
    ) return;

    if (!mapa) {
      mapa = L.map("ahMapaZona").setView(CENTRO, 12);

      L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap"
        }
      ).addTo(mapa);

      mapa.on("click", evento => {
        $z("ahLatitudZona").value =
          evento.latlng.lat.toFixed(6);

        $z("ahLongitudZona").value =
          evento.latlng.lng.toFixed(6);

        actualizarMapaZona();
      });
    }

    setTimeout(
      () => mapa.invalidateSize(true),
      120
    );
  }

  /* FORMULARIO DE ALERTAS POR ZONA */

  function instalarSupervisor() {
    const form = $z("formNuevaAlerta");

    if (!form || $z("ahZonaSupervisor")) return;

    const area = document.createElement("div");
    area.id = "ahZonaSupervisor";

    area.innerHTML = `
      <h3>🗺️ Alcance geográfico de la alerta</h3>

      <label for="ahAlcanceAlerta">
        Tipo de alerta
      </label>

      <select id="ahAlcanceAlerta">
        <option value="GENERAL" selected>
          General (notificar a todos)
        </option>

        <option value="ZONA">
          Por zona (solo notificar a personas cercanas)
        </option>
      </select>

      <div id="ahZonaCampos" hidden>
        <p>
          Haz clic en el mapa para señalar el punto
          de riesgo y ajusta el radio.
          Usa datos verificados. El círculo es
          aproximado, no una evaluación geológica.
        </p>

        <div class="ah-zonas-grid">
          <div>
            <label for="ahLatitudZona">Latitud</label>
            <input
              id="ahLatitudZona"
              type="number"
              step="any"
              placeholder="-11.94"
            >
          </div>

          <div>
            <label for="ahLongitudZona">Longitud</label>
            <input
              id="ahLongitudZona"
              type="number"
              step="any"
              placeholder="-76.70"
            >
          </div>

          <div>
            <label for="ahRadioZona">
              Radio (metros)
            </label>
            <input
              id="ahRadioZona"
              type="number"
              min="100"
              max="20000"
              step="100"
              value="1500"
            >
          </div>
        </div>

        <div
          id="ahMapaZona"
          aria-label="Mapa para elegir la zona de alerta"
        ></div>
      </div>
    `;

    form.insertBefore(
      area,
      form.querySelector(".form-actions")
    );

    $z("ahAlcanceAlerta").addEventListener(
      "change",
      () => {
        $z("ahZonaCampos").hidden =
          $z("ahAlcanceAlerta").value !== "ZONA";

        prepararMapaZona();
      }
    );

    for (const id of [
      "ahLatitudZona",
      "ahLongitudZona",
      "ahRadioZona"
    ]) {
      $z(id).addEventListener(
        "change",
        actualizarMapaZona
      );
    }

    $z("btnNuevaAlerta")
      ?.addEventListener("click", () => {
        setTimeout(prepararMapaZona, 100);
      });

    form.addEventListener("reset", () => {
      setTimeout(() => {
        $z("ahZonaCampos").hidden = true;

        if (marcador) mapa?.removeLayer(marcador);
        if (circulo) mapa?.removeLayer(circulo);

        marcador = null;
        circulo = null;
      }, 0);
    });
  }

  /* DATOS PARA GUARDAR EN SUPABASE */

  function datosAlerta() {
    if (!$z("ahAlcanceAlerta")) {
      throw new Error(
        "No se cargó el formulario de zonas."
      );
    }

    if (
      $z("ahAlcanceAlerta").value === "GENERAL"
    ) {
      return {
        latitud: null,
        longitud: null,
        radio_metros: null
      };
    }

    const lat = $z("ahLatitudZona").value.trim();
    const lon = $z("ahLongitudZona").value.trim();
    const radio = Number($z("ahRadioZona").value);

    if (!coordenadasValidas(lat, lon)) {
      throw new Error(
        "Selecciona un punto válido en el mapa de la alerta."
      );
    }

    if (
      !Number.isInteger(radio) ||
      radio < 100 ||
      radio > 20000
    ) {
      throw new Error(
        "El radio debe estar entre 100 y 20000 metros."
      );
    }

    return {
      latitud: Number(lat),
      longitud: Number(lon),
      radio_metros: radio
    };
  }

  /* COMPARTIR FUNCIONES ENTRE ARCHIVOS */

  window.AHZonas = {
    datosAlerta,
    evaluar,
    debeNotificar: alerta =>
      evaluar(alerta).avisar,
    descripcion
  };

  function iniciar() {
    instalarEstilos();
    instalarCiudadano();
    instalarSupervisor();
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      iniciar,
      { once: true }
    );
  } else {
    iniciar();
  }

})();
