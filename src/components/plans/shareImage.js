const SHARE_TEXT = 'Saans – family breath budget';
const WHATSAPP_TEXT = 'Saans – my family breath plan (image saved, attach it)';

const canvasToBlob = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

/** Uses the phone's share sheet when it can send files; returns false if unavailable or cancelled. */
async function nativeShare(file) {
  if (!navigator.canShare?.({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file], text: SHARE_TEXT });
    return true;
  } catch {
    return false; // the person cancelled the share sheet
  }
}

function downloadAndOpenWhatsApp(blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'saans.png';
  link.click();
  window.open(`https://wa.me/?text=${encodeURIComponent(WHATSAPP_TEXT)}`, '_blank');
}

/** Renders a DOM node to a PNG and shares it (share sheet first, otherwise download plus WhatsApp). */
export async function shareElementAsImage(element) {
  const { default: html2canvas } = await import('html2canvas'); // loaded only when someone shares
  const canvas = await html2canvas(element, { scale: 2, backgroundColor: null });
  const blob = await canvasToBlob(canvas);
  const file = new File([blob], 'saans.png', { type: 'image/png' });
  if (!(await nativeShare(file))) downloadAndOpenWhatsApp(blob);
}
