import { useReducer } from "react";
import type { ReactNode } from "react";
import { appReducer, initialState } from "./appReducer";
import {
  AppStateContext,
  AppDispatchContext
} from "./AppContexts";

export function AppProvider({
  children
}: {
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  return (
    <AppDispatchContext.Provider value={dispatch}>
      <AppStateContext.Provider value={state}>
        <div className="app-theme" data-theme={state.theme}>
          {children}
        </div>
      </AppStateContext.Provider>
    </AppDispatchContext.Provider>
  );
}
