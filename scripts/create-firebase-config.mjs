import fs from 'node:fs';

const config = {
  projectId: process.env.FIREBASE_PROJECT_ID,
  appId: process.env.FIREBASE_APP_ID,
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN,
  firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || '(default)',
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
  measurementId: process.env.FIREBASE_MEASUREMENT_ID || '',
  oAuthClientId: process.env.FIREBASE_OAUTH_CLIENT_ID || '',
  recaptchaSiteKey: process.env.FIREBASE_RECAPTCHA_SITE_KEY || '',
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
  'firebase-applet-config.json',
  JSON.stringify(config, null, 2)
);

console.log('Firebase configuration generated successfully.');