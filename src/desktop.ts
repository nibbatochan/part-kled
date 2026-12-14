// The desktop app (desktop/, Electron) gives the page window.desktop. In a browser there is none and nothing here runs.
export interface DesktopApi {
  isDesktop: true;
  setWallpaper(on: boolean): Promise<boolean>;
  onWallpaper(cb: (on: boolean) => void): void;
  onPause(cb: (paused: boolean) => void): void;
}

export function desktopApi(): DesktopApi | null {
  return (window as unknown as { desktop?: DesktopApi }).desktop ?? null;
}

/** As a wallpaper only the picture shows: no console, no grid lines of the UI, no buttons. */
function setPictureOnly(v: boolean): void {
  document.body.dataset.wallpaper = v ? '1' : '';
  document.getElementById('ui-layer')?.classList.toggle('hide-ui', v);
}

/** Desktop app: the computer button in the header turns the wallpaper on and off (the tray menu does too). */
export function initDesktopMode(desk: DesktopApi): void {
  document.body.dataset.desktop = '1';
  const btn = document.getElementById('get-desk');
  btn?.removeAttribute('hidden');
  let on = false;
  const show = (v: boolean) => {
    on = v;
    setPictureOnly(v);
    if (btn) btn.dataset.tip = v ? 'STOP WALLPAPER' : 'SET AS WALLPAPER';
  };
  show(false);
  desk.onWallpaper(show);
  btn?.addEventListener('click', () => void desk.setWallpaper(!on).then(show));
}

/** Lock screen is paused (Windows refuses the image from this app). */
