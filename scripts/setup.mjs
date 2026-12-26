// Creates .env.local with fresh random secrets. Never overwrites an existing one.
import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
if (existsSync('.env.local')) { console.log('.env.local already exists. Your passwords are in it.'); process.exit(0); }
const admin = randomBytes(6).toString('hex');
const gate = String(randomInt(0, 10000)).padStart(4, '0');
writeFileSync('.env.local', `SESSION_SECRET=${randomBytes(32).toString('hex')}
ADMIN_PASSWORD=${admin}
GATE_PIN=${gate}
# Leave empty to use the built-in local database (.data folder).
# For real use: postgres://user:password@host:5432/gateway
DATABASE_URL=
`, { mode: 0o600 });
console.log(`Admin password: ${admin}\nGate tablet PIN: ${gate}\n(Saved in .env.local)`);
