import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import type { ReactNode } from "react";
import type { AuthPort, ClientUser } from "../auth";

interface ClientAuthValue {
  auth: AuthPort | null;
  user: ClientUser | null;
}

const ClientAuthContext = createContext<ClientAuthValue>({
  auth: null,
  user: null
});

export function ClientAuthProvider({
  auth,
  children
}: {
  auth: AuthPort | null;
  children: ReactNode;
}) {
  const [session, setSession] = useState<{
    auth: AuthPort | null;
    user: ClientUser | null;
  }>({ auth, user: null });

  useEffect(() => {
    if (!auth) return;

    return auth.subscribe(user => {
      setSession({ auth, user });
    });
  }, [auth]);

  const user = session.auth === auth ? session.user : null;

  const value = useMemo(
    () => ({ auth, user }),
    [auth, user]
  );

  return (
    <ClientAuthContext.Provider value={value}>
      {children}
    </ClientAuthContext.Provider>
  );
}

export function useClientAuth() {
  return useContext(ClientAuthContext);
}
