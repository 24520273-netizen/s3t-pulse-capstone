import {
  useAppDispatch,
  useAppState
} from "../context/useAppContext";

export function ThemeToggle() {
  const { theme } = useAppState();
  const dispatch = useAppDispatch();

  return (
    <button
      type="button"
      role="switch"
      aria-label="Dark theme"
      aria-checked={theme === "dark"}
      onClick={() => dispatch({
        type: "SET_THEME",
        payload: theme === "light" ? "dark" : "light"
      })}
    >
      Dark theme: {theme === "dark" ? "On" : "Off"}
    </button>
  );
}
