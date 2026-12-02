// Runs a .sql file against DATABASE_URL over Neon's HTTP API, in one transaction.
// Statements are split at semicolons that end a line before the next top-level keyword.
import { neon } from "@neondatabase/serverless";
import fs from "node:fs";
const sql = neon(process.env.DATABASE_URL);
const text = fs.readFileSync(process.argv[2], "utf8").replace(/^\s*--.*$/gm, "");
const stmts = text.split(/;\s*\n(?=\s*(?:create|do|alter|insert|update|delete|drop|comment|with|select|truncate|grant)\b)/i)
  .map((s) => s.trim().replace(/;$/, "")).filter(Boolean);
const res = await sql.transaction(stmts.map((s) => sql.query(s)), { fullResults: true });
console.log(`${stmts.length} statements ok`, res.map((r) => `${r.command}:${r.rowCount ?? ""}`).join(" "));
