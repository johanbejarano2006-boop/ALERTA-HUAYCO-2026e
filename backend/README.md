# ALERTA HUAYCO 2026 - Backend

## Descripción

Sistema web de prevención y alerta temprana de huaycos, desarrollado para facilitar la comunicación entre ciudadanos y supervisores.

## Tecnologías utilizadas

- Java
- Spring Boot
- Spring Data JPA
- Hibernate
- Maven
- PostgreSQL
- Supabase

## Arquitectura

El backend organiza sus componentes mediante controladores, entidades, repositorios y archivos de configuración.

- Controller: recepción de solicitudes HTTP.
- Entity: representación de las entidades.
- Repository: acceso a la base de datos mediante JPA.
- Config: configuración y seguridad del sistema.

## Base de datos

La base de datos PostgreSQL está alojada en Supabase y cuenta con 12 tablas relacionadas con usuarios, reportes, alertas, refugios, centros de acopio y notificaciones.

El archivo basedatos.sql documenta la estructura principal de la base de datos.

## Ejecución

Configurar las variables de entorno DB_URL, DB_USER y DB_PASSWORD con las credenciales correspondientes.

Ejecutar:

    .\mvnw.cmd spring-boot:run

Endpoint de comprobación, utilizando el puerto 8082:

    http://localhost:8082/api/prueba

## Seguridad

Las credenciales privadas deben mantenerse fuera del repositorio. La base de datos utiliza políticas Row Level Security (RLS).

## Universidad

Universidad Tecnológica del Perú - 2026.
