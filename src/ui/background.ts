// What sits behind the picture: a colour or an image of the user's, with the grid on or off.
// The picture's canvas is screen-blended onto the stage, so the stage's own background shows through.

/** h 0..360, s and v 0..1 -> #rrggbb */
export function hex(h: number, s: number, v: number): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${f(5)}${f(3)}${f(1)}`;
}

export function bindBackground(): void {
  const stage = document.getElementById('eq-src')?.parentElement;
  const file = document.getElementById('bg-file') as HTMLInputElement | null;
  const area = document.getElementById('bg-area');
  const hue = document.getElementById('bg-hue') as HTMLInputElement | null;
  const gridBtn = document.getElementById('bg-grid');
  if (!stage || !file || !area || !hue || !gridBtn) return;
  const dot = area.firstElementChild as HTMLElement;
  const remove = document.getElementById('bg-remove') as HTMLButtonElement;
  const thumb = document.getElementById('bg-thumb')!;
  let url = '';
  let grid = true;
  let s = 0.6;
  let v = 0.4;

  // The grid lines are the stylesheet's layers; an image goes below them
  const css = getComputedStyle(stage);
  const [lines, sizes] = [css.backgroundImage, css.backgroundSize];
  const paint = () => {
    thumb.hidden = !url;
    if (url) thumb.querySelector('img')!.src = url;
    const images = [grid ? lines : '', url ? `url("${url}")` : ''].filter(Boolean);
    stage.style.backgroundImage = images.join(', ') || 'none';
    stage.style.backgroundSize = [grid ? sizes : '', url ? 'cover' : ''].filter(Boolean).join(', ');
    stage.style.backgroundPosition = [grid ? '0 0, 0 0, 0 0, 0 0' : '', url ? 'center' : ''].filter(Boolean).join(', ');
  };
  const dropImage = () => {
    if (url) URL.revokeObjectURL(url);
    url = '';
  };
  const mark = () => {
    area.style.setProperty('--hue', hex(Number(hue.value), 1, 1));
    dot.style.left = `${s * 100}%`;
    dot.style.top = `${(1 - v) * 100}%`;
  };
  const pick = () => {
    mark();
    dropImage();
    const c = hex(Number(hue.value), s, v);
    stage.style.backgroundColor = c;
    paint();
  };
  const drag = (e: PointerEvent) => {
    const r = area.getBoundingClientRect();
    s = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    v = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    pick();
  };
  area.addEventListener('pointerdown', (e) => {
    area.setPointerCapture(e.pointerId);
    drag(e);
  });
  area.addEventListener('pointermove', (e) => {
    if (area.hasPointerCapture(e.pointerId)) drag(e);
  });
  hue.addEventListener('input', pick);
  mark();

  gridBtn.addEventListener('click', () => {
    grid = gridBtn.classList.toggle('active');
    paint();
  });
  document.getElementById('bg-image')?.addEventListener('click', () => file.click());
  file.addEventListener('change', () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    dropImage();
    url = URL.createObjectURL(f);
    paint();
  });
  remove.addEventListener('click', () => {
    dropImage();
    paint();
  });
  document.getElementById('bg-reset')?.addEventListener('click', () => {
    dropImage();
    stage.style.backgroundColor = '';
    grid = true;
    gridBtn.classList.add('active');
    paint();
  });
}
