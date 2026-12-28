// Makes the tests' own database and brings it up to date (`npm test` runs this first). It
// refuses any database whose name doesn't end in _test, so real data is never touched.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  const name = url.pathname.slice(1);
  if (!/^\w+_test$/.test(name)) throw new Error(`"${name}" isn't a test database`);
  const admin = postgres(Object.assign(new URL(url), { pathname: "/postgres" }).href, { max: 1 });
  const [found] = await admin`select 1 from pg_database where datname = ${name}`;
  if (!found) await admin`create database ${admin(name)}`;
  await admin.end();
  const sql = postgres(url.href, { max: 1, onnotice: () => {} });
  await migrate(drizzle(sql), { migrationsFolder: "drizzle" });
  await sql.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
