// Menu di condivisione del sistema se c'è (telefoni, alcuni browser), altrimenti WhatsApp Web in una nuova scheda.
// Il messaggio contiene solo un riferimento e il link all'app, mai il contenuto.
export async function share(text: string, path: string): Promise<void> {
  const url = new URL(path, location.origin).href;
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener,noreferrer');
}
