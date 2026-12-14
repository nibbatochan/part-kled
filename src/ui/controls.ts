// src/ui/controls.ts
// Small helpers behind the settings controls (styled in settings.css):
//   paintSlider  writes the filled span of a slider's track
//   initControls groups each named row with its sliders, and makes the ON buttons real switches

import { scrollRow } from './ScrollRow';

/** The filled span of the track, as two fractions of the range: from the left edge, or from zero on a two-sided slider. */
export function sliderFill(min: number, max: number, value: number): [number, number] {
  const span = max - min;
  if (!(span > 0)) return [0, 0];
  const at = (v: number) => Math.min(1, Math.max(0, (v - min) / span));
  const v = at(value);
  const origin = min < 0 && max > 0 ? at(0) : 0;
  return [Math.min(origin, v), Math.max(origin, v)];
}

export function paintSlider(input: HTMLInputElement): void {
  const [a, b] = sliderFill(parseFloat(input.min || '0'), parseFloat(input.max || '100'), parseFloat(input.value));
  input.style.setProperty('--a', a.toFixed(4));
  input.style.setProperty('--b', b.toFixed(4));
}

/** A row and the sliders after it become one group, up to the next row. */
function groupRows(container: HTMLElement): void {
  let group: HTMLElement | null = null;
  for (const child of Array.from(container.children)) {
    if (child.matches('.row')) {
      group = document.createElement('div');
      group.className = 'set-group';
      child.before(group);
      group.append(child);
    } else if (group && child.matches('.pair, .slider-group, .xy-pad')) {
      group.append(child);
    } else {
      group = null;
    }
  }
}

function offSwitch(set: HTMLElement): void {
  const buttons = Array.from(set.querySelectorAll<HTMLButtonElement>(':scope > button'));
  const off = buttons.find((b) => b.textContent?.trim() === 'OFF');
  if (!off || buttons.length < 2) return;
  // a grid of choices has its name in the row above; a row of choices keeps the switch at its end
  const host = set.classList.contains('pick-grid') ? (set.previousElementSibling?.querySelector('.row') ?? set.previousElementSibling) : (set.closest('.scroll-wrap') ?? set);
  if (!host) return;
  const sw = document.createElement('button');
  sw.type = 'button';
  sw.className = 'dot-switch';
  sw.setAttribute('role', 'switch');
  sw.setAttribute('aria-label', set.closest('.row')?.querySelector('.row-label')?.textContent?.trim() || host.textContent?.trim() || 'on');
  host.append(sw);
  off.hidden = true;
  let last = buttons.find((b) => b !== off)!;
  const sync = () => {
    const chosen = buttons.find((b) => b !== off && b.classList.contains('active'));
    if (chosen) last = chosen;
    const on = !off.classList.contains('active');
    sw.classList.toggle('active', on);
    sw.setAttribute('aria-checked', String(on));
  };
  sw.addEventListener('click', () => (off.classList.contains('active') ? last : off).click());
  const watch = new MutationObserver(sync);
  buttons.forEach((b) => watch.observe(b, { attributes: true, attributeFilter: ['class'] }));
  sync();
}

export function initControls(root: HTMLElement): void {
  const ranges = () => root.querySelectorAll<HTMLInputElement>('.panel-tab-body input[type="range"]');
  ranges().forEach(paintSlider);
  root.addEventListener('input', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'range') paintSlider(e.target);
  });

  root.querySelectorAll<HTMLElement>('.panel-tab-body .sec-body, .ecat-panel[data-ecat="stack"], .ecat-panel[data-ecat="finish"]').forEach((c) => {
    if (!c.querySelector(':scope > .ecat-panel')) groupRows(c);
  });

  // Using a control of something that is switched off turns it on
  const turnOn = (e: Event) => {
    const t = e.target as HTMLElement;
    const range = t instanceof HTMLInputElement && e.type === 'input';
    const param = t.closest<HTMLElement>('[data-param]')?.dataset.param ?? '';
    const key = e.type === 'click'
      ? t.closest('[data-trackstyle]') ? 'track'
        : t.closest('[data-mixmode]:not([data-mixmode="0"])') ? 'tentOn'
        : t.closest('#light-col-pop .pick-ok') ? 'redLightOn' : ''
      : !range ? ''
      : t.closest('#emit-panel') ? 'emitOn'
      : param === 'panAmount' ? 'panMode'
      : param.startsWith('trail') ? 'trails'
      : t.closest<HTMLElement>('.set-group')?.dataset.switch;
    const btn = key ? document.querySelector<HTMLButtonElement>(`.toggle-btn[data-toggle="${key}"]`) : null;
    if (btn && !btn.classList.contains('active')) btn.click();
  };
  document.addEventListener('input', turnOn); // document: the TILT amount sits on the stage
  document.addEventListener('click', turnOn);

  // Every row of choices stays on one line; a set too long for its row gets an arrow at each end
  root.querySelectorAll<HTMLElement>('.panel-tab-body .seg').forEach((seg) => {
    if (!seg.querySelector('.toggle-btn')) scrollRow(seg);
  });

  // An OFF choice is shown as a dot switch, not as one more pill. The hidden OFF button still does the work.
  root.querySelectorAll<HTMLElement>('.panel-tab-body .seg, .panel-tab-body .pick-grid').forEach(offSwitch);

  // ON buttons: a switch for assistive tech, and a group whose switch is off dims its sliders
  const sync = (btn: HTMLElement) => {
    const on = btn.classList.contains('active');
    btn.setAttribute('aria-checked', String(on));
    const group = btn.closest<HTMLElement>('.set-group');
    if (group && group.dataset.switch === btn.dataset.toggle) group.toggleAttribute('data-off', !on);
  };
  const watch = new MutationObserver((records) => records.forEach((r) => sync(r.target as HTMLElement)));
  root.querySelectorAll<HTMLElement>('.panel-tab-body .toggle-btn[data-toggle]').forEach((btn) => {
    btn.setAttribute('role', 'switch');
    const name = btn.closest('.row')?.querySelector('.row-label')?.textContent?.trim();
    if (name) btn.setAttribute('aria-label', name);
    const group = btn.closest<HTMLElement>('.set-group');
    // In STACK and FINISH a switch that is alone in its row owns the sliders under it.
    // Elsewhere (TRAILS, EMITTERS) the sliders after a switch are not all its own, so they never dim.
    const owns = btn.closest('.ecat-panel') !== null && btn.parentElement?.children.length === 1;
    if (group && !group.dataset.switch && owns && group.children.length > 1) {
      group.dataset.switch = btn.dataset.toggle;
    }
    sync(btn);
    watch.observe(btn, { attributes: true, attributeFilter: ['class'] });
  });
}
