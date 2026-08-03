/**
 * Shared PostgreSQL connection pool; every route imports this same pool
 * instead of opening its own connection for every single request.
 */

const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || "watershed",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "",
});

pool.on("error", (err) => {
  // If a connection in the pool dies unexpectedly (e.g. PostgreSQL restarts);
  // log the error instead of letting the whole Node process crash silently.
  console.error("Unexpected error on idle Postgres client", err);
});

module.exports = pool;
