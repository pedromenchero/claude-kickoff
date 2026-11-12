// Clears answers saved by older versions. Never throws.
export const STORAGE_KEY = 'kickoff:v1';

// Answers are not kept between visits. Remove any copy an older version saved.
export function forgetSavedAnswers(storage) {
  try { storage?.removeItem(STORAGE_KEY); } catch { /* nothing to do */ }
}
