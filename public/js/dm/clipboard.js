// A LAN host on plain HTTP may lack the clipboard API. Keep the full text
// selected for manual copying if neither browser mechanism is available.
export async function copyField(field) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(field.value);
      return true;
    } catch { /* Try copying the selection. */ }
  }
  field.focus();
  field.select();
  try {
    return !!document.execCommand?.("copy");
  } catch {
    return false;
  }
}
