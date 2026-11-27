import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {

  const responder = (datos: unknown, status = 200) =>
    new Response(JSON.stringify(datos), {
      status,
      headers: {
        "Content-Type": "application/json"
      }
    });

  if (req.method !== "POST") {
    return responder({
      error: "Método no permitido"
    }, 405);
  }

  const secreto = Deno.env.get("WHATSAPP_CRON_SECRET");

  if (
    !secreto ||
    req.headers.get("x-cron-secret") !== secreto
  ) {
    return responder({
      error: "Acceso no autorizado"
    }, 401);
  }

  try {

    const token = Deno.env.get("WHATSAPP_TOKEN");
    const phoneId = Deno.env.get("WHATSAPP_PHONE_ID");
    const version = Deno.env.get("WHATSAPP_API_VERSION");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    const numerosPermitidos = (
      Deno.env.get("WHATSAPP_NUMEROS_PRUEBA") || ""
    )
      .split(",")
      .map(n => n.replace(/\D/g, ""))
      .filter(Boolean);

    if (
      !token ||
      !phoneId ||
      !version ||
      !supabaseUrl ||
      !serviceKey ||
      numerosPermitidos.length === 0
    ) {
      return responder({
        error: "Faltan credenciales o números autorizados"
      }, 500);
    }

    const db = createClient(
      supabaseUrl,
      serviceKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    const { data: pendientes, error } = await db
      .from("whatsapp_envios")
      .select("*")
      .eq("estado", "PENDIENTE")
      .order("fecha_creacion", { ascending: true })
      .limit(5);

    if (error) {
      throw error;
    }

    let enviados = 0;
    let errores = 0;

    async function actualizar(id: number, datos: object) {

      const { error } = await db
        .from("whatsapp_envios")
        .update(datos)
        .eq("id", id);

      if (error) {
        throw error;
      }
    }

    const limpiar = (valor: unknown) =>
      String(valor ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 500);

    for (const envio of pendientes || []) {

      const { data: reservado, error: reservaError } = await db
        .from("whatsapp_envios")
        .update({
          estado: "PROCESANDO",
          intentos: envio.intentos + 1
        })
        .eq("id", envio.id)
        .eq("estado", "PENDIENTE")
        .select("id")
        .maybeSingle();

      if (reservaError) {
        throw reservaError;
      }

      if (!reservado) {
        continue;
      }

      try {

        const { data: ciudadano, error: errorCiudadano } = await db
          .from("whatsapp_ciudadanos")
          .select("telefono,zona,consentimiento")
          .eq("usuario_id", envio.usuario_id)
          .maybeSingle();

        if (errorCiudadano) {
          throw errorCiudadano;
        }

        if (!ciudadano?.consentimiento) {
          throw new Error("Ciudadano sin autorización");
        }

        const telefono = ciudadano.telefono.replace(/\D/g, "");

        if (!/^519[0-9]{8}$/.test(telefono)) {
          throw new Error("Número inválido");
        }

        if (!numerosPermitidos.includes(telefono)) {
          throw new Error("Número no autorizado para pruebas");
        }

        const { data: alerta, error: errorAlerta } = await db
          .from("alertas")
          .select("id,titulo,descripcion,ubicacion,nivel_riesgo,estado")
          .eq("id", envio.alerta_id)
          .maybeSingle();

        if (errorAlerta) {
          throw errorAlerta;
        }

        if (!alerta || alerta.estado !== "ACTIVA") {
          throw new Error("Alerta inexistente o inactiva");
        }

        if (!["ALTO", "MEDIO"].includes(alerta.nivel_riesgo)) {
          throw new Error("Nivel de riesgo no autorizado");
        }

        if (
          ciudadano.zona.trim().toLowerCase() !==
          alerta.ubicacion.trim().toLowerCase()
        ) {
          throw new Error("El ciudadano pertenece a otra zona");
        }

        const zona = limpiar(alerta.ubicacion);

        const nivel = "SIMULACIÓN - " +
          limpiar(alerta.nivel_riesgo);

        const informacion =
          "Prueba automática. No es una emergencia real. " +
          limpiar(alerta.descripcion);

        const respuesta = await fetch(
          `https://graph.facebook.com/${version}/${phoneId}/messages`,
          {
            method: "POST",

            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json"
            },

            body: JSON.stringify({

              messaging_product: "whatsapp",

              recipient_type: "individual",

              to: telefono,

              type: "template",

              template: {

                name: "alerta_huayco_2026",

                language: {
                  code: "es_PE"
                },

                components: [
                  {
                    type: "body",

                    parameters: [
                      {
                        type: "text",
                        text: zona
                      },
                      {
                        type: "text",
                        text: nivel
                      },
                      {
                        type: "text",
                        text: informacion
                      }
                    ]
                  }
                ]
              }
            }),

            signal: AbortSignal.timeout(15000)
          }
        );

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(
            resultado.error?.message ||
            "WhatsApp rechazó el mensaje"
          );
        }

        const mensajeId = resultado.messages?.[0]?.id;

        if (!mensajeId) {
          throw new Error("Envío sin identificador confirmado");
        }

        await actualizar(envio.id, {
          estado: "ENVIADO",
          mensaje_id: mensajeId,
          fecha_envio: new Date().toISOString(),
          detalle_error: null
        });

        enviados++;

      } catch (error) {

        await actualizar(envio.id, {
          estado: "ERROR",
          detalle_error: limpiar(
            error instanceof Error
              ? error.message
              : "Error de procesamiento"
          )
        });

        errores++;
      }
    }

    return responder({
      success: true,
      sistema: "ALERTA HUAYCO 2026",
      modo: "SIMULACION",
      procesados: enviados + errores,
      enviados,
      errores
    });

  } catch {

    return responder({
      success: false,
      error: "Error interno de la automatización"
    }, 500);
  }
});
