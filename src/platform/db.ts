// src/platform/db.ts
import pg from "pg";
import { loadConfig } from "./config.js";

const config = loadConfig();

// One pool per process. Size it deliberately; Chapter 12 explains why.
export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 10,
  connectionTimeoutMillis: 2_000,
  statement_timeout: 5_000,
});
