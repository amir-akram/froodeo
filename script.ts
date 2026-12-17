import bcrypt from "bcryptjs";

const [username, password, name] = process.argv.slice(2);

if (!username || !password) {
  console.error("Usage: npx tsx scripts/create-admin.ts <username> <password> [name]");
  process.exit(1);
}

// Escape single quotes so values are safe inside SQL strings
const sql = (value: string) => `'${value.replace(/'/g, "''")}'`;

const passwordHash = bcrypt.hashSync(password, 12);

console.log(`
INSERT INTO public.admins (username, password_hash, name)
VALUES (${sql(username)}, ${sql(passwordHash)}, ${name ? sql(name) : "NULL"});
`);