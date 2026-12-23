import { initializeApp } from "firebase/app";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";

export interface ClientUser {
  uid: string;
  email: string | null;
}

export interface AuthPort {
  subscribe(listener: (user: ClientUser | null) => void): () => void;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  getToken(): Promise<string>;
}

export function createFirebaseAuth(): AuthPort | null {
  const config = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID
  };

  if (Object.values(config).some(value => !value)) {
    return null;
  }

  const auth = getAuth(initializeApp(config));

  return {
    subscribe(listener) {
      return onAuthStateChanged(auth, user => {
        listener(user ? {
          uid: user.uid,
          email: user.email
        } : null);
      });
    },

    async login(email, password) {
      await signInWithEmailAndPassword(auth, email, password);
    },

    async logout() {
      await signOut(auth);
    },

    async getToken() {
      if (!auth.currentUser) {
        throw new Error("Authentication required");
      }

      return auth.currentUser.getIdToken();
    }
  };
}

export function createMockAuth(): AuthPort {
  let user: ClientUser | null = {
    uid: "mock-user",
    email: "student@example.com"
  };

  const listeners = new Set<
    (user: ClientUser | null) => void
  >();

  function notify() {
    listeners.forEach(listener => listener(user));
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      listener(user);

      return () => {
        listeners.delete(listener);
      };
    },

    async login(email) {
      user = {
        uid: "mock-user",
        email
      };

      notify();
    },

    async logout() {
      user = null;
      notify();
    },

    async getToken() {
      if (!user) {
        throw new Error("Authentication required");
      }

      return "mock-token";
    }
  };
}
