import fs from 'node:fs';

const localConfigPath = 'firebase-applet-config.json';

// Use local configuration for local builds.
// On Vercel, use environment variables instead.
const localConfig =
  process.env.VERCEL === '1' || !fs.existsSync(localConfigPath)
    ? {}
    : JSON.parse(fs.readFileSync(localConfigPath, 'utf8'));

const config = {
  projectId: process.env.FIREBASE_PROJECT_ID || localConfig.projectId,
  appId: process.env.FIREBASE_APP_ID || localConfig.appId,
  apiKey: process.env.FIREBASE_API_KEY || localConfig.apiKey,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || localConfig.authDomain,
  firestoreDatabaseId:
    process.env.FIREBASE_DATABASE_ID ||
    localConfig.firestoreDatabaseId ||
    '(default)',
  storageBucket:
    process.env.FIREBASE_STORAGE_BUCKET || localConfig.storageBucket,
  messagingSenderId:
    process.env.FIREBASE_MESSAGING_SENDER_ID ||
    localConfig.messagingSenderId,
  measurementId:
    process.env.FIREBASE_MEASUREMENT_ID || localConfig.measurementId || '',
  oAuthClientId:
    process.env.FIREBASE_OAUTH_CLIENT_ID || localConfig.oAuthClientId || '',
  recaptchaSiteKey:
    process.env.FIREBASE_RECAPTCHA_SITE_KEY ||
    localConfig.recaptchaSiteKey ||
    '',
};

const required = [
  'projectId',
  'appId',
  'apiKey',
  'authDomain',
  'storageBucket',
  'messagingSenderId',
];

const missing = required.filter((key) => !config[key]);

if (missing.length > 0) {
  console.error(`Missing Firebase configuration: ${missing.join(', ')}`);
  process.exit(1);
}

fs.writeFileSync(
  localConfigPath,
  JSON.stringify(config, null, 2)
);

console.log('Firebase configuration generated successfully.');