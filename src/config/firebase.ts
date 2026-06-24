import { initializeApp, getApps, App, cert, ServiceAccount } from 'firebase-admin/app';
import { getMessaging as _getMessaging, Messaging } from 'firebase-admin/messaging';
import path from 'path';
import fs from 'fs';

function initFirebase(): App {
  if (getApps().length > 0) return getApps()[0]!;

  const serviceAccountPath = process.env['FIREBASE_SERVICE_ACCOUNT_PATH'];
  const serviceAccountJson = process.env['FIREBASE_SERVICE_ACCOUNT_JSON'];

  let serviceAccount: ServiceAccount;

  if (serviceAccountJson) {
    serviceAccount = JSON.parse(serviceAccountJson) as ServiceAccount;
  } else if (serviceAccountPath) {
    const resolved = path.resolve(serviceAccountPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Firebase service account not found at: ${resolved}`);
    }
    serviceAccount = JSON.parse(fs.readFileSync(resolved, 'utf8')) as ServiceAccount;
  } else {
    throw new Error('Set FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_SERVICE_ACCOUNT_JSON in .env');
  }

  return initializeApp({ credential: cert(serviceAccount) });
}

export function getMessaging(): Messaging {
  initFirebase();
  return _getMessaging();
}
