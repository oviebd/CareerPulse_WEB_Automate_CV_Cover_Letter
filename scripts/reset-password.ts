/**
 * Creates a user or resets their password in Postgres.
 *
 * Usage:
 *   npx tsx scripts/reset-password.ts --email user@example.com --password newpassword123 [--role user|super_admin]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import postgres from 'postgres';

function loadEnvLocal() {
  if (process.env.DATABASE_URL?.trim()) return;
  const envPath = join(process.cwd(), '.env.local');
  try {
    const envContent = readFileSync(envPath, 'utf8');
    for (const line of envContent.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    /* .env.local optional */
  }
}

function parseArgs(argv: string[]) {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      args[key] = next;
      i++;
    }
  }
  return args;
}

async function main() {
  loadEnvLocal();

  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const args = parseArgs(process.argv.slice(2));
  const email = (args.email ?? '').trim().toLowerCase();
  const password = args.password ?? '';
  const roleArg = args.role as 'user' | 'super_admin' | undefined;

  if (!email || !email.includes('@')) {
    console.error('Valid --email is required');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('--password must be at least 8 characters');
    process.exit(1);
  }
  if (roleArg && roleArg !== 'user' && roleArg !== 'super_admin') {
    console.error('--role must be "user" or "super_admin"');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const db = postgres(url, { max: 1 });

  try {
    const existing = await db<{ id: string; role: string }[]>`
      SELECT id, role FROM users WHERE LOWER(email) = ${email} LIMIT 1
    `;

    if (existing.length > 0) {
      const userId = existing[0].id;
      const nextRole = roleArg ?? existing[0].role;
      await db`
        UPDATE users
        SET password_hash = ${passwordHash},
            role = ${nextRole},
            is_active = true,
            updated_at = NOW()
        WHERE id = ${userId}
      `;
      console.log(`Updated password for ${email} (id=${userId}, role=${nextRole})`);
    } else {
      const role = roleArg ?? 'user';
      const [created] = await db<{ id: string }[]>`
        INSERT INTO users (email, password_hash, role, email_verified, is_active)
        VALUES (${email}, ${passwordHash}, ${role}, NOW(), true)
        RETURNING id
      `;
      await db`
        INSERT INTO profiles (id, email)
        VALUES (${created.id}, ${email})
        ON CONFLICT (id) DO NOTHING
      `;
      console.log(`Created user ${email} (id=${created.id}, role=${role})`);
    }
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error('reset-password failed:', err);
  process.exit(1);
});
