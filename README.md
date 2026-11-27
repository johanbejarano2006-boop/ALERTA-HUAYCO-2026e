# ALERTA HUAYCO 2026

## Sistema inteligente de prevencion y alerta temprana de huaycos

Proyecto universitario orientado a la prevencion de desastres naturales y la proteccion de ciudadanos ubicados en zonas vulnerables.

## Funcionalidades

- Registro e inicio de sesion de ciudadanos.
- Panel de administracion y supervision.
- Gestion de alertas de emergencia.
- Identificacion de zonas de riesgo.
- Gestion de reportes ciudadanos.
- Consulta de refugios temporales.
- Consulta de centros de acopio.
- Notificaciones web.
- Alertas mediante WhatsApp.
- Preferencias y consentimiento de notificaciones.

## Tecnologias utilizadas

| Componente | Tecnologia |
|---|---|
| Frontend | HTML5, CSS3 y JavaScript |
| Backend | Java y Spring Boot |
| Base de datos | PostgreSQL - Supabase |
| Autenticacion | Supabase Auth |
| Funciones en la nube | Supabase Edge Functions |
| Control de versiones | Git y GitHub |
| Entorno de desarrollo | Visual Studio Code |

## Arquitectura del sistema

El proyecto organiza sus componentes mediante los patrones MVC, DAO y arquitectura por capas en el backend.

El frontend utiliza Supabase directamente para las operaciones de datos y autenticacion. Spring Boot incluye un endpoint de comprobacion del servicio.

## Estructura del repositorio

    ALERTA-HUAYCO-2026e/
    |-- backend/
    |-- frontend/
    |-- supabase/
    |-- .gitignore
    |-- README.md

## Funciones de Supabase

- guardian-enviar: notificaciones web.
- rapid-task: envio manual de WhatsApp.
- whatsapp-automatico: procesamiento automatico de alertas.

## Base de datos

El archivo backend/basedatos.sql contiene la estructura SQL para la reconstruccion de la base de datos.

## Ejecucion

1. Clonar el repositorio.
2. Abrir el proyecto en Visual Studio Code.
3. Configurar las variables de entorno correspondientes.
4. Configurar la conexion con Supabase.
5. Ejecutar el backend mediante Maven.
6. Abrir el frontend mediante un servidor web local.

## Seguridad

Las credenciales privadas deben configurarse mediante variables de entorno y no publicarse en GitHub.

## Estado del proyecto

Prototipo universitario con pruebas funcionales previas en un entorno local.

Las alertas automaticas dependen de la configuracion de los servicios externos. El funcionamiento continuo en produccion requiere validaciones adicionales.

## Universidad Tecnologica del Peru

Carrera: Ingenieria de Sistemas

Proyecto academico - 2026

**Tecnologia al servicio de la prevencion y la seguridad ciudadana.**
