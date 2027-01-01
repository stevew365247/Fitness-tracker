/**
 * A single owner of the history entries used by dismissable layers (sheets and
 * full-screen overlays), so Android's back gesture closes exactly one layer.
 *
 * Each layer pushing and popping its own history entry does not work once
 * layers nest: the `history.back()` that closes the top layer fires a popstate
 * that the layer underneath also hears, and both close at once. Here a single
 * listener owns the stack and dismisses only the topmost layer.
 */

interface Layer {
  id: number;
  close: () => void;
}

const stack: Layer[] = [];
let seq = 0;
let listening = false;
/** popstate events caused by our own history.back(), which must not close a layer. */
let suppress = 0;

function handlePop() {
  if (suppress > 0) {
    suppress--;
    return;
  }
  stack.pop()?.close();
}

function ensureListener() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('popstate', handlePop);
}

/**
 * Registers a layer and adds a history entry for it.
 * Returns a release function for when the layer closes by its own controls.
 */
export function pushLayer(close: () => void): () => void {
  ensureListener();
  const id = ++seq;
  stack.push({ id, close });
  history.pushState({ atlasLayer: id }, '');

  return () => {
    const index = stack.findIndex((l) => l.id === id);
    // Already removed — the back gesture handled it, and the entry is gone.
    if (index === -1) return;
    stack.splice(index, 1);
    suppress++;
    history.back();
  };
}

/** Test seam. */
export function layerDepth(): number {
  return stack.length;
}
