import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

Deno.serve(async (req) => {

  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders
    });
  }

  const responder = (datos: unknown, status = 200) =>
    new Response(JSON.stringify(datos), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      }
    });

  if (req.method !== "POST") {
    return responder({
      error: "Método no permitido"
    }, 405);
  }

  try {

    const token = Deno.env.get("WHATSAPP_TOKEN");
    const phoneId = Deno.env.get("WHATSAPP_PHONE_ID");
    const version = Deno.env.get("WHATSAPP_API_VERSION");

    if (!token || !phoneId || !version) {
      return responder({
        error: "Faltan credenciales de WhatsApp"
      }, 500);
    }

    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return responder({
        error: "Debes iniciar sesión"
      }, 401);
    }

    const db = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        global: {
          headers: {
            Authorization: authorization
          }
        },
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    const { data: auth, error: authError } =
      await db.auth.getUser(
        authorization.substring(7)
      );

    if (authError || !auth.user) {
      return responder({
        error: "Usuario no autorizado"
      }, 401);
    }

    const { data: ciudadano, error: dbError } =
      await db
        .from("whatsapp_ciudadanos")
        .select("telefono,zona,consentimiento")
        .eq("usuario_id", auth.user.id)
        .maybeSingle();

    if (dbError) {
      return responder({
        error: "Error al consultar preferencias"
      }, 500);
    }

    if (!ciudadano?.consentimiento) {
      return responder({
        error: "Debes autorizar las alertas por WhatsApp"
      }, 403);
    }

    const telefono = ciudadano.telefono.replace(/\D/g, "");

    if (!/^519[0-9]{8}$/.test(telefono)) {
      return responder({
        error: "Número de celular inválido"
      }, 400);
    }

    // DATOS DE SIMULACIÓN

    const zona = String(ciudadano.zona || "Chosica")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100);

    const nivel = "SIMULACIÓN - ALTO";

    const informacion =
      "Mensaje de prueba del sistema. No corresponde a una emergencia real.";

    // CONEXIÓN CON WHATSAPP BUSINESS

    const url =
      `https://graph.facebook.com/${version}/${phoneId}/messages`;

    const respuesta = await fetch(url, {

      method: "POST",

      headers: {
        "Authorization": `Bearer ${token}`,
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

      })

    });

    const resultado = await respuesta.json();

    if (!respuesta.ok) {

      return responder({

        success: false,

        mensaje: "Meta rechazó el envío",

        codigo: resultado.error?.code,

        detalle: resultado.error?.message

      }, 502);

    }

    return responder({

      success: true,

      mensaje: "Alerta de prueba aceptada por WhatsApp",

      zona: zona,

      nivel: nivel,

      mensaje_id: resultado.messages?.[0]?.id

    });

  } catch (error) {

    console.error("Error en whatsapp-alertas");

    return responder({

      success: false,

      mensaje: "Error interno de la función"

    }, 500);

  }

});