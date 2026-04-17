/** Uppercase, no spaces; keeps hyphens for display matching. */
export function normalizeInviteInput(input) {
  return input.trim().toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '');
}

/** Firestore document id for `invites/{id}` — stable across "ABC-DEF" vs "ABCDEF" input. */
export function canonicalInviteDocId(input) {
  return normalizeInviteInput(input).replace(/-/g, '');
}
