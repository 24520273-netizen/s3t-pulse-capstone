import { createContext } from "react";
import type { Dispatch } from "react";
import type { AppAction, AppState } from "./appReducer";

export const AppStateContext =
  createContext<AppState | null>(null);

export const AppDispatchContext =
  createContext<Dispatch<AppAction> | null>(null);
