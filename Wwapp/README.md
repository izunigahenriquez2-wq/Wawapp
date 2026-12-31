# Wawapp — Duo Realms

PWA para dos jugadores: perfiles locales por dispositivo, sala compartida, minijuegos, isla y personajes desbloqueables.

## Requisitos
- Node.js 20 o superior
- Cuenta gratuita de Supabase para sincronización entre teléfonos
- Un navegador moderno

## Ejecutar en el ordenador
Desde la carpeta `Wwapp`:

```bash
npm install
npm run dev
```

Abre la URL que muestra Vite. Sin Supabase, la aplicación funciona en modo local y los datos no se comparten con el otro teléfono.

## Configurar la sincronización entre dos iPhone
1. Crea un proyecto en Supabase.
2. En Supabase, abre **SQL Editor** y ejecuta el contenido completo de `supabase/schema.sql`.
3. Copia `.env.example` como `.env.local`.
4. En `.env.local`, reemplaza los valores de ejemplo por la URL del proyecto y su clave pública (anon/publishable).
5. Reinicia el servidor local o vuelve a desplegar la aplicación.
6. Un teléfono crea una sala y comparte el código de 8 caracteres; el otro introduce el código para unirse.

**Importante:** nunca coloques una `service_role` key ni otra clave secreta en variables `VITE_*`, porque Vite las incorpora al código visible del navegador.

## Publicar en Vercel
Este proyecto Vite está dentro de la carpeta `Wwapp`. Si conectas el repositorio completo a Vercel, configura **Root Directory = Wwapp**. Añade también `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en las variables de entorno de Vercel y vuelve a desplegar después de guardarlas.

## Instalar en iPhone
1. Abre la dirección HTTPS con Safari.
2. Pulsa **Compartir → Añadir a pantalla de inicio**.
3. Repite en el segundo iPhone.

## Qué incluye esta versión
- Interfaz adaptable a móvil.
- Tres en raya.
- Sala con código de invitación y sincronización inicial mediante Supabase RPC/Realtime.
- XP, gemas, selección y desbloqueo de avatares.
- Isla compartida de demostración.
- Manifest y service worker de PWA.

## Límites actuales que debemos resolver antes de considerar la app privada
- El código de sala funciona como una credencial compartida: cualquiera que lo conozca puede leer y modificar el estado de esa sala.
- Todavía no hay autenticación de usuarios ni vinculación segura de cada perfil a una persona.
- Las jugadas y recompensas se validan principalmente en el cliente; no se deben tratar como un sistema resistente a trampas.
- El test de `tests/two-phones.py` usa un Supabase simulado en Playwright; no demuestra que la sincronización real esté probada en dos iPhone.

La siguiente fase de desarrollo debe implementar identidad/autenticación y autorización de miembros de sala antes de guardar información personal real.
