# Koratti · app.koratti.com.co

Tablero de ventas de Koratti. Next.js 16 (App Router), Supabase Auth y Postgres de Supabase, desplegado en Vercel.

## Qué incluye

- Login con correo y contraseña, recuperación de contraseña e invitaciones (`/login`, `/auth/confirm`, `/actualizar-clave`).
- `src/proxy.ts` refresca la sesión y protege todas las rutas.
- `/ventas`: tablero de ventas según la especificación v1.0 (meta, ritmo, vendedores, semanas, marcas, productos y día de la semana). Datos en vivo de `reportes.ventas_tablero_items`. `?mes=2026-09` para otro mes y `?modo=tv` para el televisor (sin scroll, se recarga cada 30 minutos).
- `/finanzas`: tablero financiero. Por ahora usa los datos del prototipo (`src/data/finanzas-prototipo.json`, reportes en Excel de Siigo jun–nov 2026) hasta que compras, gastos y formas de pago estén en Supabase.
- Festivos de Colombia y días hábiles calculados en `src/lib/calendario.ts`.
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

## Objetos de Supabase que usa el tablero

- Vista `reportes.ventas_tablero_items`: `ventas_netas_items` más el grupo de inventario de Siigo y las marcas `es_envio` y `es_apoyo`, que se excluyen de la meta.
- Tabla `core.vendedores_reporte`: vendedores que se muestran y si tienen meta. La meta general se divide entre los que tienen `tiene_meta = true`.

- Vista `reportes.cobros`: formas de pago de cada factura. El tablero financiero la usa para formas de pago y clientes a crédito.
- Vista `reportes.clientes_creacion`: fecha de creación en Siigo de cada cliente y sucursal. El tablero financiero la usa para el canal de origen: 444, 555, 666 y 777 son siempre "Código anterior"; 111, 222 y 333 lo son si el cliente se creó antes de `FECHA_CORTE_CODIGOS` (2026-06-01, provisional, en `src/lib/tablero-finanzas.ts`) o si no tiene fecha, y si se creó después se leen con el manual de codificación. El join es por cliente y sucursal (`sucursal_cliente = sucursal`), pre-agregado para no duplicar ventas.

- Vista `reportes.compras_items`: ítems de compras y gastos de Siigo. El tablero financiero toma `clase = 'mercancia'` para compras (por marca y proveedor) y `clase = 'gasto'` para gastos por `concepto_gasto`. Los gastos incluyen las facturas de gasto (FC-2) y los documentos soporte (DS), cargados en Supabase.
- Vista `reportes.flujo_caja`: plata que entró y salió según la fecha de cada pago en Siigo, con IVA (`valor` positivo). La gráfica "Entradas y salidas por mes" suma `valor` por mes de `fecha`, `sentido` y `origen`, hasta ayer: entradas = "Venta de contado" + "Recibo de caja"; salidas = "Recibo de pago" (pagos a proveedores) + "Compra de contado". Los tooltips muestran el desglose por `medio`. No incluye nómina, impuestos ni gastos bancarios.

```sql
grant select on reportes.ventas_tablero_items, reportes.cobros, reportes.compras_items, reportes.flujo_caja, core.vendedores_reporte to lector_reportes;

create or replace view reportes.clientes_creacion as
select c.identificacion as cliente_identificacion,
       ((c.raw -> 'metadata' ->> 'created')::timestamp)::date as creado_siigo,
       (c.raw ->> 'branch_office')::integer as sucursal
from siigo.clientes c
where c.raw ->> 'branch_office' ~ '^\d+$'
  and c.raw -> 'metadata' ->> 'created' is not null;
grant select on reportes.clientes_creacion to lector_reportes;
```

## Supabase Auth

- URL Configuration: Site URL `https://app.koratti.com.co`. Redirect URLs: `https://app.koratti.com.co/**`, `http://localhost:3000/**` y `https://*-<equipo>.vercel.app/**`.
- Desactivar el registro público. Los usuarios se crean con "Invite user".
- Duración de las sesiones: la regla está en la app (`src/lib/sesion.ts`, aplicada en `src/proxy.ts`), porque Supabase solo tiene límites globales.
  - Las sesiones vencen a los `DURACION_SESION_DIAS` (30) desde que la persona ingresó. El inicio se toma del `timestamp` más antiguo del claim `amr` del JWT; `iat` no sirve porque cambia en cada refresh. Al vencer, se cierra la sesión en ese navegador y se manda a `/login?error=sesion` ("Tu sesión expiró. Ingresa de nuevo."). La API responde 401.
  - `USUARIOS_SESION_PERMANENTE` (`tv@koratti.com.co`, el Chromecast del TV de ventas) no vence. Esa cuenta solo puede ver `/ventas` (con `?modo=tv`): cualquier otra página la manda a `/ventas?modo=tv`, la API le responde 403 y no ve la pestaña Finanzas. La página de finanzas y la API lo revisan también en el servidor.
  - Las cookies de `@supabase/ssr` duran 400 días (el máximo del navegador) y se renuevan en cada request; el modo TV recarga cada 30 minutos, así que la sesión de la TV se mantiene.
  - En Supabase, dejar desactivados "Time-box user sessions" e "Inactivity timeout" (Authentication › Sessions), o ponerlos por encima de lo que necesita la TV, porque esos límites aplican a todas las cuentas.
  - Si se pierde o se cambia el Chromecast: Authentication › Users › tv@koratti.com.co › cerrar sus sesiones (o cambiarle la contraseña).
- Plantillas de correo: en Invite user y Reset password, cambiar el enlace por
  - `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/actualizar-clave`
  - `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/actualizar-clave`

## Vercel

1. Importar el repo. Framework Next.js, sin cambios en build.
2. Variables de entorno (Production y Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL=https://app.koratti.com.co`.
3. Settings > Domains > `app.koratti.com.co`. En el DNS de koratti.com.co: CNAME `app` con el valor que indique Vercel.

## Pendiente (fase 2)

Alertas, chat con IA, tablero de finanzas, shadcn/ui (`npx shadcn@latest init`) y los colores de marca.
