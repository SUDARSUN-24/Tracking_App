// Draws the photo glow-up off the page's main thread, so dragging the preview slider never freezes the app.
import { renderBlob } from './photo.js';

self.onmessage = async (e) => {
  const { id, photo, c } = e.data;
  try {
    self.postMessage({ id, blob: await renderBlob(photo, c) });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message ? err.message : err) });
  }
};
