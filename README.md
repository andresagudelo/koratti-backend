# Koratti · app.koratti.com.co

Tablero de ventas de Koratti. Next.js 16 (App Router), Supabase Auth y Postgres de Supabase, desplegado en Vercel.

## Qué incluye

- Login con correo y contraseña, recuperación de contraseña e invitaciones (`/login`, `/auth/confirm`, `/actualizar-clave`).
- `src/proxy.ts` refresca la sesión y protege todas las rutas.
- `/ventas`: meta del mes con niveles 80/90/100 %, venta neta (facturas menos notas crédito, sin IVA), venta por día, por marca, por vendedor y por sede. Filtro por mes con `?mes=2026-09`.
- `GET /api/reportes/ventas?mes=2026-09`: el mismo resumen en JSON, solo con sesión.

Los datos se leen en el servidor con una conexión Postgres de solo lectura (`src/lib/db.ts`). El navegador nunca habla con la base y los esquemas `reportes`, `core` y `siigo` siguen sin exponerse en la API REST.

## Desarrollo local

```bash
cp .env.example .env.local   # llenar los valores
npm install
npm run dev
```

## Rol de solo lectura en Supabase

Correr una vez en el SQL Editor. Cambiar la contraseña antes.

```sql
create role lector_reportes login password 'CAMBIAR' noinherit;
grant usage on schema reportes, core to lector_reportes;
grant select on all tables in schema reportes to lector_reportes;
grant select on core.metas, core.vendedores to lector_reportes;
grant execute on function core.marca_provisional(text, text) to lector_reportes; -- la usan las vistas de reportes
alter default privileges in schema reportes grant select on tables to lector_reportes;
```

La cadena para `DATABASE_URL` sale de Settings > Database > Connection string > Transaction pooler (puerto 6543), con usuario `lector_reportes.vdksrhiiuaguvdvcsgdy`.

## Supabase Auth

- URL Configuration: Site URL `https://app.koratti.com.co`. Redirect URLs: `https://app.koratti.com.co/**`, `http://localhost:3000/**` y `https://*-<equipo>.vercel.app/**`.
- Desactivar el registro público. Los usuarios se crean con "Invite user".
- Plantillas de correo: en Invite user y Reset password, cambiar el enlace por
  - `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/actualizar-clave`
  - `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/actualizar-clave`

## Vercel

1. Importar el repo. Framework Next.js, sin cambios en build.
2. Variables de entorno (Production y Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL=https://app.koratti.com.co`.
3. Settings > Domains > `app.koratti.com.co`. En el DNS de koratti.com.co: CNAME `app` con el valor que indique Vercel.

## Pendiente (fase 2)

Alertas, chat con IA, tablero de finanzas, shadcn/ui (`npx shadcn@latest init`) y los colores de marca.
