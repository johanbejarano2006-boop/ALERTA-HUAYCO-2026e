
"use strict";

/*
=====================================================
 ALERTA HUAYCO 2026
 GUARDIAN AUTOMATICO 24/7

 SERVICE WORKER - VERSION DE SIMULACROS

 FUNCIONES:
 1. Recibir notificaciones Push
 2. Validar que sean simulacros
 3. Mostrar una notificacion claramente identificada
 4. Evitar mensajes de emergencia real durante pruebas
 5. Abrir ALERTA HUAYCO al pulsar la notificacion
 6. Funcionar aunque la pagina este cerrada,
    siempre que el navegador y el sistema lo permitan
=====================================================
*/

// ====================================================
// INSTALACION
// ====================================================

self.addEventListener("install", (evento) => {

  console.log(
    "[GUARDIAN] Instalando Service Worker..."
  );

  evento.waitUntil(
    self.skipWaiting()
  );

});

// ====================================================
// ACTIVACION
// ====================================================

self.addEventListener("activate", (evento) => {

  console.log(
    "[GUARDIAN] Service Worker activado."
  );

  evento.waitUntil(
    self.clients.claim()
  );

});

// ====================================================
// RECIBIR NOTIFICACIONES PUSH
// ====================================================

self.addEventListener("push", (evento) => {

  console.log(
    "[GUARDIAN] Notificacion Push recibida."
  );

  let datos = {};

  try {

    datos = evento.data
      ? evento.data.json()
      : {};

  } catch (error) {

    console.warn(
      "[GUARDIAN] No se pudo leer el mensaje:",
      error
    );

    return;
  }

  // ==================================================
  // SEGURIDAD: SOLO SIMULACROS
  // ==================================================

  if (
    !datos ||
    typeof datos !== "object" ||
    datos.simulacro !== true
  ) {

    console.warn(
      "[GUARDIAN] Notificacion bloqueada: " +
      "el sistema esta en modo simulacro."
    );

    return;
  }

  // ==================================================
  // TITULO Y MENSAJE
  // ==================================================

  const titulo =
    "SIMULACRO - ALERTA HUAYCO 2026";

  let mensaje = String(
    datos.mensaje ||
    "Prueba del sistema de alertas automaticas."
  ).slice(0, 250);

  if (!mensaje.toUpperCase().includes("SIMULACRO")) {

    mensaje = "SIMULACRO: " + mensaje;

  }

  if (
    !mensaje.toUpperCase().includes(
      "NO EXISTE UNA EMERGENCIA REAL"
    )
  ) {

    mensaje +=
      " NO EXISTE UNA EMERGENCIA REAL.";

  }

  // ==================================================
  // DIRECCION SEGURA
  // ==================================================

  const destino = new URL(
    "./index.html",
    self.registration.scope
  ).href;

  // ==================================================
  // CONFIGURACION DE NOTIFICACION
  // ==================================================

  const opciones = {

    body: mensaje,

    tag:
      "simulacro-huayco-" +
      String(datos.id || "prueba"),

    renotify: false,

    requireInteraction: false,

    data: {

      url: destino,

      simulacro: true,

      aviso_id: datos.id || null

    }

  };

  // ==================================================
  // MOSTRAR NOTIFICACION
  // ==================================================

  evento.waitUntil(

    self.registration.showNotification(
      titulo,
      opciones
    ).then(() => {

      console.log(
        "[GUARDIAN] Simulacro mostrado correctamente."
      );

    }).catch(error => {

      console.error(
        "[GUARDIAN] Error mostrando simulacro:",
        error
      );

    })

  );

});

// ====================================================
// CLIC EN LA NOTIFICACION
// ====================================================

self.addEventListener(
  "notificationclick",
  (evento) => {

    evento.notification.close();

    const destino = new URL(
      "./index.html",
      self.registration.scope
    ).href;

    evento.waitUntil(

      self.clients.matchAll({

        type: "window",

        includeUncontrolled: true

      }).then(async (ventanas) => {

        // Buscar si ALERTA HUAYCO ya esta abierta.

        for (const ventana of ventanas) {

          if (
            ventana.url.startsWith(
              self.registration.scope
            )
          ) {

            return ventana.focus();

          }

        }

        // Si no esta abierta, abrir la plataforma.

        return self.clients.openWindow(
          destino
        );

      })

    );

  }
);

// ====================================================
// CIERRE DE NOTIFICACION
// ====================================================

self.addEventListener(
  "notificationclose",
  (evento) => {

    console.log(
      "[GUARDIAN] Notificacion cerrada:",
      evento.notification.tag
    );

  }
);

console.log(
  "[ALERTA HUAYCO 2026] " +
  "Service Worker de simulacros cargado."
);
