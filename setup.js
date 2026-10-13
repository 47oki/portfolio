const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');

const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  console.log('Plik .env już istnieje — nie zmieniam ustawień.');
  process.exit(0);
}
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%_-';
const randomPassword = Array.from(crypto.randomBytes(28), (byte) => alphabet[byte % alphabet.length]).join('');
const secret = crypto.randomBytes(48).toString('base64url');
const env = [
  'NODE_ENV=development',
  'PORT=3000',
  `ADMIN_PASSWORD=${randomPassword}`,
  `SESSION_SECRET=${secret}`,
  ''
].join('\n');
fs.writeFileSync(envPath, env, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
console.log('\nUtworzono plik .env z unikalnymi danymi logowania.');
console.log('HASŁO PANELU ADMINA:');
console.log(randomPassword);
console.log('\nHasło jest też zapisane w pliku .env. Nie udostępniaj go i zmień je przed publikacją publiczną.');
