# Wawapp — Duo Realms

PWA para dos jugadores: perfiles privados, sala compartida, minijuegos, isla y personajes desbloqueables.

## Requisitos
- Node.js 20 o superior
- Cuenta gratuita de Supabase (opcional para ejecutar la demo local)
- Un navegador moderno

## Ejecutar
```bash
npm install
npm run dev
```
Abre la URL que muestra Vite. Para probar en dos iPhone, ambos deben abrir la misma URL pública HTTPS.

## Compilar
```bash
npm run build
npm run preview
```

## Activar sincronización entre teléfonos
1. Crea un proyecto en Supabase.
2. En SQL Editor, ejecuta `supabase/schema.sql`.
3. Copia `.env.example` a `.env.local` y completa las dos variables (en Vercel, agrégalas en Environment Variables).
4. Reinicia `npm run dev` o vuelve a publicar.
5. Un teléfono pulsa "Crear sala nueva"; el otro escribe el código y pulsa "Unirse".

El código de sala funciona como contraseña: quien lo tenga puede leer y modificar la sala. No hay cuentas ni validación de jugadas en el servidor.

## Instalar en iPhone
1. Publica el proyecto en un alojamiento HTTPS (por ejemplo, Vercel).
2. Abre la URL con Safari.
3. Pulsa Compartir → Añadir a pantalla de inicio.
4. Repite en el otro iPhone.

## Estado de esta primera versión
- Navegación móvil y diseño responsive.
- Sala y código de invitación de demostración.
- Tres en raya local, con turnos en el mismo dispositivo.
- XP, gemas, selección y desbloqueo de avatares.
- Isla compartida de demostración y mejoras.
- PWA manifest y service worker básico.
- Adaptador inicial Supabase Realtime.

**Pendiente:** autenticación y pruebas en dos iPhone.
