// Storage can be missing or full (private windows). A choice is then not kept.
export function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Nothing to do: the choice still applies to this page.
  }
}
