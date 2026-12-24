export function deferEffectResource(
  setup: () => () => void
): () => void {
  let disposed = false;
  let cleanup: (() => void) | undefined;

  queueMicrotask(() => {
    if (disposed) return;

    const release = setup();

    if (disposed) {
      release();
    } else {
      cleanup = release;
    }
  });

  return () => {
    if (disposed) return;
    disposed = true;

    const release = cleanup;
    cleanup = undefined;
    release?.();
  };
}
