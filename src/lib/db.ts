import "server-only";
import postgres from "postgres";

// Una sola instancia por proceso. prepare:false es obligatorio con el pooler de transacciones de Supabase.
const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

export const sql =
  globalForDb.sql ??
  postgres(process.env.DATABASE_URL!, {
    prepare: false,
    max: 1, // una conexión por instancia de función; el pooler reparte
    // El pooler de transacciones de Supabase deja colgadas las consultas encadenadas (pipelining)
    // en la misma conexión hasta el statement timeout. Una a la vez.
    max_pipeline: 1,
    connect_timeout: 10,
    idle_timeout: 20,
  });

if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;
