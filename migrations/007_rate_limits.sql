-- migrations/007_rate_limits.sql: fixed-window counters for inbound rate limiting
CREATE UNLOGGED TABLE rate_limits (     -- unlogged: fast, and losing it on a crash is harmless
  bucket       text NOT NULL,
  window_start timestamptz NOT NULL,
  hits         int NOT NULL,
  PRIMARY KEY (bucket, window_start)
);
