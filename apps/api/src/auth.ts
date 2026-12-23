import {
  initializeApp,
  applicationDefault,
  getApps,
  getApp
} from "firebase-admin/app";

import { getAuth } from "firebase-admin/auth";

export function createTokenVerifier(projectId: string) {
  const app = getApps().length > 0
    ? getApp()
    : initializeApp({
        credential: applicationDefault(),
        projectId
      });

  const auth = getAuth(app);

  return async (token: string): Promise<string> => {
    const decoded = await auth.verifyIdToken(token, true);
    return decoded.uid;
  };
}
