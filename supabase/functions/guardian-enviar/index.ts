
/*
=====================================================
 ALERTA HUAYCO 2026
 GUARDIAN AUTOMATICO 24/7

 VERSION SEGURA PARA SIMULACROS

 - Recibe eventos INSERT desde Supabase
 - Valida el secreto del webhook
 - Consulta el aviso preventivo
 - Bloquea cualquier aviso que no sea simulacro
 - Envia solo a un dispositivo de prueba autorizado
 - Verifica la ubicacion del dispositivo
 - Evita notificaciones duplicadas
 - Registra los resultados de Web Push

 NO UTILIZAR PARA ALERTAS REALES EN ESTA VERSION
=====================================================
*/

import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

// =====================================================
// CONFIGURACION
// =====================================================

const TABLA_AVISOS = "avisos_preventivos";
const TABLA_PUSH = "push_suscripciones";
const TABLA_ENVIOS = "guardian_push_envios";

const MODO_SOLO_SIMULACROS = true;
const DIAS_UBICACION = 7;

// =====================================================
// TIPOS
// =====================================================

type Aviso = {
  id: number;
  titulo: string;
  descripcion: string;
  latitud: number;
  longitud: number;
  radio_metros: number;
  cantidad_reportes: number;
  estado: string;
  vence_en: string;
  es_simulacro: boolean;
};

type Suscripcion = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  latitud_aprox: number;
  longitud_aprox: number;
  ubicacion_actualizada_en: string;
};

// =====================================================
// RESPUESTAS JSON
// =====================================================

function responder(
  datos: Record<string, unknown>,
  codigo = 200
): Response {
  return new Response(JSON.stringify(datos), {
    status: codigo,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

// =====================================================
// VALIDACIONES
// =====================================================

function esObjeto(
  valor: unknown
): valor is Record<string, unknown> {
  return (
    typeof valor === "object" &&
    valor !== null &&
    !Array.isArray(valor)
  );
}

function numero(
  valor: unknown
): number | null {
  if (
    typeof valor !== "string" &&
    typeof valor !== "number"
  ) {
    return null;
  }

  if (
    typeof valor === "string" &&
    valor.trim() === ""
  ) {
    return null;
  }

  const resultado = Number(valor);

  return Number.isFinite(resultado)
    ? resultado
    : null;
}

function convertirAviso(
  dato: unknown
): Aviso | null {
  if (!esObjeto(dato)) return null;

  const id = numero(dato.id);
  const latitud = numero(dato.latitud);
  const longitud = numero(dato.longitud);
  const radio = numero(dato.radio_metros);
  const reportes = numero(dato.cantidad_reportes);

  if (
    id === null ||
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    latitud === null ||
    longitud === null ||
    radio === null ||
    reportes === null ||
    typeof dato.titulo !== "string" ||
    typeof dato.descripcion !== "string" ||
    typeof dato.estado !== "string" ||
    typeof dato.vence_en !== "string" ||
    typeof dato.es_simulacro !== "boolean"
  ) {
    return null;
  }

  return {
    id,
    titulo: dato.titulo,
    descripcion: dato.descripcion,
    latitud,
    longitud,
    radio_metros: radio,
    cantidad_reportes: reportes,
    estado: dato.estado,
    vence_en: dato.vence_en,
    es_simulacro: dato.es_simulacro
  };
}

function convertirSuscripcion(
  dato: unknown
): Suscripcion | null {
  if (!esObjeto(dato)) return null;

  const latitud = numero(dato.latitud_aprox);
  const longitud = numero(dato.longitud_aprox);

  if (
    typeof dato.id !== "string" ||
    typeof dato.endpoint !== "string" ||
    typeof dato.p256dh !== "string" ||
    typeof dato.auth !== "string" ||
    typeof dato.ubicacion_actualizada_en !== "string" ||
    latitud === null ||
    longitud === null ||
    latitud < -90 ||
    latitud > 90 ||
    longitud < -180 ||
    longitud > 180
  ) {
    return null;
  }

  return {
    id: dato.id,
    endpoint: dato.endpoint,
    p256dh: dato.p256dh,
    auth: dato.auth,
    latitud_aprox: latitud,
    longitud_aprox: longitud,
    ubicacion_actualizada_en:
      dato.ubicacion_actualizada_en
  };
}

// =====================================================
// SEGURIDAD DEL WEBHOOK
// =====================================================

function compararSecreto(
  recibido: string,
  esperado: string
): boolean {
  const a = new TextEncoder().encode(recibido);
  const b = new TextEncoder().encode(esperado);

  let diferencia = a.length ^ b.length;

  for (
    let i = 0;
    i < Math.max(a.length, b.length);
    i++
  ) {
    diferencia |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }

  return diferencia === 0;
}

// =====================================================
// DISTANCIA GEOGRAFICA
// =====================================================

function distanciaMetros(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const rad = (valor: number) =>
    valor * Math.PI / 180;

  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) *
    Math.cos(rad(lat2)) *
    Math.sin(dLon / 2) ** 2;

  return 6371000 * 2 *
    Math.asin(
      Math.sqrt(
        Math.min(1, Math.max(0, a))
      )
    );
}

// =====================================================
// VALIDAR PROVEEDOR PUSH
// =====================================================

function endpointPermitido(
  endpoint: string
): boolean {
  try {
    const url = new URL(endpoint);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port
    ) {
      return false;
    }

    const host = url.hostname.toLowerCase();

    return (
      host === "fcm.googleapis.com" ||
      host === "updates.push.services.mozilla.com" ||
      host === "push.services.mozilla.com" ||
      host === "web.push.apple.com" ||
      host.endsWith(".push.apple.com") ||
      host.endsWith(".notify.windows.com")
    );
  } catch {
    return false;
  }
}

// =====================================================
// VALIDAR AVISO
// =====================================================

function avisoValido(
  aviso: Aviso
): boolean {
  const vencimiento =
    Date.parse(aviso.vence_en);

  return (
    aviso.estado === "SIN_VERIFICAR" &&
    Number.isSafeInteger(aviso.cantidad_reportes) &&
    aviso.cantidad_reportes >= 3 &&
    aviso.latitud >= -90 &&
    aviso.latitud <= 90 &&
    aviso.longitud >= -180 &&
    aviso.longitud <= 180 &&
    aviso.radio_metros >= 100 &&
    aviso.radio_metros <= 20000 &&
    Number.isFinite(vencimiento) &&
    vencimiento > Date.now()
  );
}

// =====================================================
// SERVIDOR GUARDIAN
// =====================================================

Deno.serve(async (
  solicitud: Request
): Promise<Response> => {

  if (solicitud.method !== "POST") {
    return responder(
      { error: "Metodo no permitido" },
      405
    );
  }

  const secretoEsperado =
    Deno.env.get("GUARDIAN_WEBHOOK_SECRET") ?? "";

  const secretoRecibido =
    solicitud.headers.get("x-guardian-secret") ?? "";

  if (
    !secretoEsperado ||
    !compararSecreto(
      secretoRecibido,
      secretoEsperado
    )
  ) {
    return responder(
      { error: "Acceso no autorizado" },
      401
    );
  }

  try {

    // =================================================
    // RECIBIR EVENTO INSERT
    // =================================================

    const evento: unknown =
      await solicitud.json();

    if (
      !esObjeto(evento) ||
      evento.type !== "INSERT" ||
      evento.schema !== "public" ||
      evento.table !== TABLA_AVISOS ||
      !esObjeto(evento.record)
    ) {
      return responder(
        { error: "Evento no valido" },
        400
      );
    }

    const avisoId =
      numero(evento.record.id);

    if (
      avisoId === null ||
      !Number.isSafeInteger(avisoId) ||
      avisoId <= 0
    ) {
      return responder(
        { error: "ID de aviso invalido" },
        400
      );
    }

    // =================================================
    // VARIABLES PRIVADAS
    // =================================================

    const supabaseUrl =
      Deno.env.get("SUPABASE_URL");

    const serviceRole =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRole) {
      throw new Error(
        "Falta la configuracion de Supabase"
      );
    }

    const db = createClient(
      supabaseUrl,
      serviceRole,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    // =================================================
    // CONSULTAR AVISO
    // =================================================

    const {
      data: avisoData,
      error: errorAviso
    } = await db
      .from(TABLA_AVISOS)
      .select(
        "id,titulo,descripcion,latitud,longitud,radio_metros,cantidad_reportes,estado,vence_en,es_simulacro"
      )
      .eq("id", avisoId)
      .maybeSingle();

    if (errorAviso) {
      throw errorAviso;
    }

    const aviso =
      convertirAviso(avisoData);

    if (!aviso) {
      return responder({
        correcto: false,
        resultado: "Aviso inexistente o invalido"
      });
    }

    // =================================================
    // PROTECCION: SOLO SIMULACROS
    // =================================================

    if (
      MODO_SOLO_SIMULACROS &&
      aviso.es_simulacro !== true
    ) {
      console.log(
        "[GUARDIAN] Aviso real bloqueado en modo prueba"
      );

      return responder({
        correcto: true,
        aviso_id: aviso.id,
        resultado: "BLOQUEADO_MODO_PRUEBA",
        enviados: 0
      });
    }

    if (!avisoValido(aviso)) {
      return responder({
        correcto: true,
        aviso_id: aviso.id,
        resultado: "AVISO_NO_APTO",
        enviados: 0
      });
    }

    // =================================================
    // PROTECCION: UN SOLO DISPOSITIVO AUTORIZADO
    // =================================================

    const dispositivoPruebaId =
      Deno.env.get(
        "GUARDIAN_TEST_SUBSCRIPTION_ID"
      )?.trim();

    if (!dispositivoPruebaId) {
      return responder({
        correcto: true,
        aviso_id: aviso.id,
        resultado: "FALTA_DISPOSITIVO_DE_PRUEBA",
        enviados: 0
      });
    }

    // =================================================
    // CONSULTAR DISPOSITIVO DE PRUEBA
    // =================================================

    const fechaMinima =
      new Date(
        Date.now() -
        DIAS_UBICACION *
        24 * 60 * 60 * 1000
      ).toISOString();

    const {
      data: dispositivoData,
      error: errorDispositivo
    } = await db
      .from(TABLA_PUSH)
      .select(
        "id,endpoint,p256dh,auth,latitud_aprox,longitud_aprox,ubicacion_actualizada_en"
      )
      .eq("id", dispositivoPruebaId)
      .eq("activo", true)
      .gte(
        "ubicacion_actualizada_en",
        fechaMinima
      )
      .maybeSingle();

    if (errorDispositivo) {
      throw errorDispositivo;
    }

    const dispositivo =
      convertirSuscripcion(dispositivoData);

    if (!dispositivo) {
      return responder({
        correcto: true,
        resultado: "DISPOSITIVO_PRUEBA_NO_DISPONIBLE",
        enviados: 0
      });
    }

    // =================================================
    // COMPROBAR UBICACION
    // =================================================

    const distancia =
      distanciaMetros(
        aviso.latitud,
        aviso.longitud,
        dispositivo.latitud_aprox,
        dispositivo.longitud_aprox
      );

    if (distancia > aviso.radio_metros) {
      return responder({
        correcto: true,
        resultado: "DISPOSITIVO_FUERA_DE_ZONA",
        enviados: 0
      });
    }

    if (!endpointPermitido(dispositivo.endpoint)) {
      return responder({
        correcto: false,
        resultado: "ENDPOINT_NO_PERMITIDO",
        enviados: 0
      });
    }

    // =================================================
    // VALIDAR CLAVES VAPID
    // =================================================

    const vapidPublic =
      Deno.env.get("VAPID_PUBLIC_KEY");

    const vapidPrivate =
      Deno.env.get("VAPID_PRIVATE_KEY");

    const vapidSubject =
      Deno.env.get("VAPID_SUBJECT");

    if (
      !vapidPublic ||
      !vapidPrivate ||
      !vapidSubject ||
      !vapidSubject.startsWith("mailto:")
    ) {
      throw new Error(
        "Configuracion VAPID incompleta"
      );
    }

    webpush.setVapidDetails(
      vapidSubject,
      vapidPublic,
      vapidPrivate
    );

    // =================================================
    // EVITAR ENVIO DUPLICADO
    // =================================================

    const {
      error: errorRegistro
    } = await db
      .from(TABLA_ENVIOS)
      .insert({
        aviso_id: aviso.id,
        suscripcion_id: dispositivo.id,
        estado: "PENDIENTE"
      });

    if (errorRegistro) {
      if (errorRegistro.code === "23505") {
        return responder({
          correcto: true,
          resultado: "ENVIO_DUPLICADO",
          enviados: 0
        });
      }

      throw errorRegistro;
    }

    // =================================================
    // MENSAJE DE SIMULACRO
    // =================================================

    const contenidoPush = JSON.stringify({
      id: aviso.id,
      titulo: "SIMULACRO - ALERTA HUAYCO 2026",
      mensaje:
        "SIMULACRO: prueba del sistema de alertas " +
        "automaticas. NO EXISTE UNA EMERGENCIA REAL.",
      simulacro: true
    });

    // =================================================
    // ENVIAR WEB PUSH
    // =================================================

    try {
      await webpush.sendNotification(
        {
          endpoint: dispositivo.endpoint,
          keys: {
            p256dh: dispositivo.p256dh,
            auth: dispositivo.auth
          }
        },
        contenidoPush,
        {
          TTL: 600,
          urgency: "normal"
        }
      );

      const {
        error: errorActualizacion
      } = await db
        .from(TABLA_ENVIOS)
        .update({
          estado: "ENVIADO",
          enviado_en: new Date().toISOString(),
          detalle_error: null
        })
        .eq("aviso_id", aviso.id)
        .eq("suscripcion_id", dispositivo.id);

      if (errorActualizacion) {
        console.error(
          "[GUARDIAN] Error actualizando envio:",
          errorActualizacion.message
        );
      }

      return responder({
        correcto: true,
        modo: "SIMULACRO",
        aviso_id: aviso.id,
        resultado: "ENVIADO",
        enviados: 1
      });

    } catch (error: unknown) {

      const detalle =
        esObjeto(error) ? error : {};

      const codigo =
        numero(detalle.statusCode) ?? 0;

      const descripcion =
        String(
          detalle.message ?? "Error desconocido"
        ).slice(0, 250);

      const {
        error: errorGuardado
      } = await db
        .from(TABLA_ENVIOS)
        .update({
          estado: "FALLIDO",
          detalle_error: descripcion
        })
        .eq("aviso_id", aviso.id)
        .eq("suscripcion_id", dispositivo.id);

      if (errorGuardado) {
        console.error(
          "[GUARDIAN] Error registrando fallo:",
          errorGuardado.message
        );
      }

      if (codigo === 404 || codigo === 410) {
        const {
          error: errorDesactivacion
        } = await db
          .from(TABLA_PUSH)
          .update({
            activo: false,
            actualizado_en:
              new Date().toISOString()
          })
          .eq("id", dispositivo.id);

        if (errorDesactivacion) {
          console.error(
            "[GUARDIAN] Error desactivando dispositivo:",
            errorDesactivacion.message
          );
        }
      }

      console.error(
        "[GUARDIAN] Error Web Push:",
        codigo,
        descripcion
      );

      return responder({
        correcto: false,
        modo: "SIMULACRO",
        resultado: "ENVIO_FALLIDO",
        enviados: 0
      }, 500);
    }

  } catch (error: unknown) {
    console.error(
      "[GUARDIAN] Error general:",
      error
    );

    return responder({
      correcto: false,
      error: "Error procesando aviso preventivo"
    }, 500);
  }
});
