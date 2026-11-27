# ALERTA HUAYCO 2026 - Frontend

## Descripción

Interfaz web orientada a la prevención de riesgos, comunicación ciudadana y gestión de alertas de huaycos.

## Tecnologías utilizadas

- HTML5
- CSS3
- JavaScript
- Leaflet
- Supabase
- Service Worker
- WhatsApp Cloud API mediante funciones de Supabase

## Funcionalidades

- Registro e inicio de sesión.
- Panel del ciudadano.
- Panel del supervisor.
- Reportes ciudadanos con evidencias.
- Mapas interactivos.
- Alertas por zonas de riesgo.
- Avisos preventivos automáticos.
- Refugios temporales.
- Centros de acopio.
- Notificaciones push.
- Registro para recibir alertas por WhatsApp.
- Envío automático de mensajes mediante Supabase.

## Archivos principales

- index.html: interfaz del ciudadano.
- supervisor.html: interfaz del supervisor.
- script.js: lógica principal.
- style.css: estilos.
- supervisor.js: gestión del supervisor.
- zonas-riesgo.js: gestión de zonas de riesgo.
- notificaciones.js: notificaciones.
- push-cliente.js: suscripciones push.
- sw.js: Service Worker.
- acopio-supervisor.js: gestión de centros de acopio.
- acopio-whatsapp.js: consulta de acopio y registro de WhatsApp.

## Ejecución

Abrir la carpeta frontend en Visual Studio Code y ejecutar index.html mediante Live Server.

Se requiere conexión a Internet y una configuración válida de Supabase.

## Automatización de WhatsApp

Las funciones de Supabase procesan los envíos pendientes mediante una tarea programada cada minuto.

El envío automático fue comprobado con un número autorizado en modo de prueba. No constituye todavía un servicio de emergencia en producción.

## Universidad

Universidad Tecnológica del Perú - 2026.
