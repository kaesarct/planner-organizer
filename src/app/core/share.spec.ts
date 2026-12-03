import { share } from './share';

describe('share', () => {
  let open: ReturnType<typeof vi.spyOn>;

  function setShare(value: unknown): void {
    Object.defineProperty(navigator, 'share', { value, configurable: true, writable: true });
  }

  beforeEach(() => {
    open = vi.spyOn(window, 'open').mockReturnValue(null);
  });

  afterEach(() => {
    setShare(undefined);
    vi.restoreAllMocks();
  });

  it('usa il menu di condivisione del sistema con il link completo', async () => {
    const native = vi.fn().mockResolvedValue(undefined);
    setShare(native);
    await share('Incarico: Sede:', '/incarichi/t1');
    expect(native).toHaveBeenCalledWith({ text: 'Incarico: Sede:', url: `${location.origin}/incarichi/t1` });
    expect(open).not.toHaveBeenCalled();
  });

  it('se chi condivide annulla, non apre altro', async () => {
    setShare(vi.fn().mockRejectedValue(new DOMException('annullato', 'AbortError')));
    await share('x', '/incarichi/t1');
    expect(open).not.toHaveBeenCalled();
  });

  it('senza menu di sistema apre WhatsApp in una nuova scheda, con testo codificato', async () => {
    setShare(undefined);
    await share('Resoconto Co.Ca. — 01/12/2026:', '/resoconti/r1');
    expect(open).toHaveBeenCalledWith(
      `https://wa.me/?text=${encodeURIComponent(`Resoconto Co.Ca. — 01/12/2026: ${location.origin}/resoconti/r1`)}`,
      '_blank',
      'noopener,noreferrer',
    );
  });
});
