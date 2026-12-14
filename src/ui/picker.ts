// A colour button that opens the studio's colour square and hue bar, with OK.
// It writes a hidden <input type="color">, so the panel's data-cpath binding does the rest.
import { hex } from './background';

export function bindPickers(): void {
  document.querySelectorAll<HTMLElement>('[data-picker]').forEach((chip) => {
    const input = document.getElementById(chip.dataset.picker!) as HTMLInputElement;
    const pop = document.getElementById(`${chip.dataset.picker}-pop`)!;
    const area = pop.querySelector<HTMLElement>('.sv-area')!;
    const dot = area.firstElementChild as HTMLElement;
    const hue = pop.querySelector<HTMLInputElement>('.hue-bar')!;
    let s = 1;
    let v = 1;
    const chosen = () => hex(Number(hue.value), s, v);
    const mark = () => {
      area.style.setProperty('--hue', hex(Number(hue.value), 1, 1));
      dot.style.left = `${s * 100}%`;
      dot.style.top = `${(1 - v) * 100}%`;
      pop.style.setProperty('--pick', chosen());
    };
    const show = () => (chip.style.background = input.value);
    input.addEventListener('sync', show);
    show();
    chip.addEventListener('click', () => {
      pop.hidden = !pop.hidden;
      if (pop.hidden) return;
      // start from the colour in use
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(input.value.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hue.value = String(Math.round(h * 60));
      s = max ? d / max : 0;
      v = max;
      mark();
    });
    const drag = (e: PointerEvent) => {
      const box = area.getBoundingClientRect();
      s = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
      v = 1 - Math.max(0, Math.min(1, (e.clientY - box.top) / box.height));
      mark();
    };
    area.addEventListener('pointerdown', (e) => {
      area.setPointerCapture(e.pointerId);
      drag(e);
    });
    area.addEventListener('pointermove', (e) => {
      if (area.hasPointerCapture(e.pointerId)) drag(e);
    });
    hue.addEventListener('input', mark);
    pop.querySelector('.pick-ok')!.addEventListener('click', () => {
      input.value = chosen();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      show();
      pop.hidden = true;
    });
  });
}
