// import mysql from "mysql2/promise";
// import dotenv from "dotenv";
// dotenv.config();

// const pool = mysql.createPool({
//   host: process.env.MYSQL_HOST || "127.0.0.1",
//   port: Number(process.env.MYSQL_PORT || 3306),
//   user: process.env.MYSQL_USER || "root",
//   password: process.env.MYSQL_PASSWORD || "",
//   waitForConnections: true,
//   connectionLimit: 10,
//   enableKeepAlive: true,
//   charset: "utf8mb4"
// });

// // Escape identifiers (db/table) with mysql2
// export const id = mysql.escapeId;

// /** Run a query (optionally on a specific database) */
// export async function q(sql, params = [], database = undefined) {
//   const conn = await pool.getConnection();
//   try {
//     if (database) await conn.query(`USE ${id(database)}`);
//     const [rows] = await conn.query(sql, params);
//     return rows;
//   } finally {
//     conn.release();
//   }
// }

// export async function health() {
//   try {
//     await q("SELECT 1 AS ok");
//     return true;
//   } catch {
//     return false;
//   }
// }

// export default pool;


const mysql = require("mysql2/promise");
require("dotenv").config();

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || "127.0.0.1",
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || "cs_mgr",
  password: process.env.MYSQL_PASSWORD || "qwerty1234",
  database: process.env.MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true,
});

module.exports = pool;
