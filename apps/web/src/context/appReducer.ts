export type Theme = "light" | "dark";

export interface AppState {
  readonly theme: Theme;
  readonly playerFilter: string;
  readonly stageFilter: string;
}

export type AppAction =
  | { type: "SET_THEME"; payload: Theme }
  | { type: "SET_PLAYER_FILTER"; payload: string }
  | { type: "SET_STAGE_FILTER"; payload: string }
  | { type: "RESET_FILTERS" };

export const initialState: AppState = {
  theme: "light",
  playerFilter: "all",
  stageFilter: "all"
};

export function appReducer(
  state: AppState,
  action: AppAction
): AppState {
  switch (action.type) {
    case "SET_THEME":
      return state.theme === action.payload
        ? state
        : { ...state, theme: action.payload };

    case "SET_PLAYER_FILTER":
      return state.playerFilter === action.payload
        ? state
        : { ...state, playerFilter: action.payload };

    case "SET_STAGE_FILTER":
      return state.stageFilter === action.payload
        ? state
        : { ...state, stageFilter: action.payload };

    case "RESET_FILTERS":
      return state.playerFilter === "all" &&
        state.stageFilter === "all"
        ? state
        : {
            ...state,
            playerFilter: "all",
            stageFilter: "all"
          };

    default:
      return state;
  }
}
