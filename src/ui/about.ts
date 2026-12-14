// The DETAILS modal behind the header's menu button: two views, ABOUT and DOWNLOAD.
// A native <dialog>, so focus trapping and Escape come from the browser.
import './about.css';

const REPO = 'https://github.com/nibbatochan/part-kled';

const RELEASE = REPO + '/releases/latest';

/** Line icons in the header's style: 24 box, 1.6 stroke. */
const icon = (d: string) => `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS: Record<string, string> = {
  about: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 11v6M12 7v1',
  download: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  android: 'M7 3h10v18H7zM11 18h2',
  windows: 'M3 4h18v12H3zM9 20h6M12 16v4',
  EFFECTS: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z',
  FINISH: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  'TRAIL / DEPTH': 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  EMITTERS: 'M12 10v4M10 12h4M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2',
  'CURSOR HOVER': 'M5 4l14 7-6 2-2 6z',
  SWEEP: 'M4 4v16M9 6v12M14 9v6M19 11v2',
  BACKGROUND: 'M4 4h16v16H4zM4 10h16M10 4v16',
  MUSIC: 'M9 18V5l10-2v13M9 18a3 2 0 1 1-6 0a3 2 0 1 1 6 0M19 16a3 2 0 1 1-6 0a3 2 0 1 1 6 0',
};

/** A numbered block heading. */
const head = (n: string, title: string) => `<h3><i>${n}</i>${title}</h3>`;

const STEPS: [string, string][] = [
  ['DROP', 'Put photos on the stage, or use the add button in the picture strip.'],
  ['SHAPE', 'Pick a look, stack effects, add a finish.'],
  ['KEEP', 'Save an image or a video, or copy the settings.'],
];

const CONTROLS: [string, string][] = [
  ['EFFECTS', 'The looks. STACK sits beside them. RESET turns every effect off.'],
  ['FINISH', 'Fringe, vignette, mix, paper, soft fill, bloom, streak, blur, grain, depth of field, light and grade.'],
  ['TRAIL / DEPTH', 'FAITHFUL, SUBTLE or EXPRESSIVE. Then MOVEMENT, DEPTH and SIDE BIAS.'],
  ['EMITTERS', 'Where particles start: HOT SPOTS, START JITTER, LENGTH and ANGLE VARIETY.'],
  ['CURSOR HOVER', 'STRONG, GENTLE, SWIRL, PULL, RIPPLE or SCATTER.'],
  ['SWEEP', 'A moving scan over the picture. Choose style and power.'],
  ['BACKGROUND', 'Grid on or off, a colour, or your own image.'],
  ['MUSIC', 'A FILE or TAB SOUND. LOOK moves the particles. EQUALIZER draws the sound.'],
];

const KEYS: [string[], string][] = [
  [['SPACE'], 'next picture'],
  [['1', '2', '3', '4'], 'pick a picture'],
  [['S'], 'light on or off'],
  [['F'], 'full screen'],
  [['H'], 'hide the panel'],
];

const PLATFORMS: { id: string; name: string; facts: string[] }[] = [
  {
    id: 'android',
    name: 'ANDROID',
    facts: [
      'A live wallpaper that moves with what the phone plays.',
      'Settings has REACT TO SOUND and EQUALIZER.',
      'The lock screen depends on the phone maker.',
    ],
  },
  {
    id: 'windows',
    name: 'WINDOWS',
    facts: [
      'The monitor button or the tray menu sets your wallpaper.',
      'It follows the system sound.',
      'The Windows lock screen cannot animate.',
    ],
  },
];

const ABOUT = `
  <p class="about-lead">Your photos, as moving particles.</p>
  <p>A depth model reads each photo on your device. Nothing is uploaded.</p>

  ${head('01', 'THREE MOVES')}
  <ol class="about-steps">${STEPS.map(([t, d]) => `<li class="about-tick"><b>${t}</b><span>${d}</span></li>`).join('')}</ol>

  ${head('02', 'CONTROLS')}
  <dl class="about-grid">${CONTROLS.map(([t, d]) => `<div><dt>${icon(ICONS[t])}${t}</dt><dd>${d}</dd></div>`).join('')}</dl>

  ${head('03', 'KEYS')}
  <ul class="about-keys">${KEYS.map(([keys, d]) => `<li>${keys.map((k) => `<kbd>${k}</kbd>`).join('')}<span>${d}</span></li>`).join('')}</ul>

  ${head('04', 'TAKE IT WITH YOU')}
  <p>For your website or web app: COPY ALL VALUES in the header copies every setting as JSON. EXPORT saves an image or a video to use as an asset.</p>
  <p><a href="${REPO}" target="_blank" rel="noopener">${REPO}</a></p>`;

const DOWNLOAD = `<div class="about-platforms">${PLATFORMS.map((p, i) => `
  <article class="about-platform about-tick">
    <h3><i>0${i + 1}</i>${icon(ICONS[p.id])}${p.name}</h3>
    <div class="about-stage" aria-hidden="true">
      <div class="about-device is-${p.id}"><span class="about-dots"></span><span class="about-scan"></span><span class="about-bar"></span></div>
    </div>
    <ul class="about-facts">${p.facts.map((f) => `<li>${f}</li>`).join('')}</ul>
    <a class="about-cta" href="${RELEASE}" target="_blank" rel="noopener">${icon(ICONS.download)}DOWNLOAD FOR ${p.name}</a>
  </article>`).join('')}</div>`;

const CREDITS: [name: string, note: string][] = [
  ['Depth Anything V2 Small', 'depth model, Apache-2.0'],
  ['Transformers.js', 'Apache-2.0'],
  ['GATHER', 'particle stage inspiration, gather.be-of-dao.com'],
  ['audioMotion-analyzer', 'equalizer styles, AGPL-3.0'],
  ['@foobar404/wave', 'equalizer styles, MIT'],
  ['slay LUTs', 'AMBER, FADE, NEON, FILM, CC BY 4.0'],
  ['t0saki', 'DUSK grade, MIT'],
];

export function bindAbout(): void {
  const opener = document.getElementById('menu-btn');
  if (!opener) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'about';
  dialog.setAttribute('aria-label', 'About and download');
  dialog.innerHTML = `
    <div class="about-frame">
      <header class="about-head">
        <nav class="about-nav" aria-label="Sections">
          <button type="button" data-about="about">${icon(ICONS.about)}ABOUT</button>
          <button type="button" data-about="download">${icon(ICONS.download)}DOWNLOAD</button>
        </nav>
        <button type="button" class="about-close">CLOSE</button>
      </header>
      <div class="about-body">
        <section data-about-panel="about">
          ${ABOUT}
          <footer>
            <p class="about-sign">DESIGN BY SUMANTH REDDY</p>
            <details>
              <summary>resources &amp; credits</summary>
              <ul>${CREDITS.map(([name, note]) => `<li><b>${name}</b> ${note}</li>`).join('')}</ul>
            </details>
          </footer>
        </section>
        <section data-about-panel="download">${DOWNLOAD}</section>
      </div>
    </div>`;
  document.body.append(dialog);

  const body = dialog.querySelector<HTMLElement>('.about-body')!;
  const show = (id: string) => {
    for (const b of dialog.querySelectorAll<HTMLElement>('[data-about]')) {
      if (b.dataset.about === id) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    }
    for (const s of dialog.querySelectorAll<HTMLElement>('[data-about-panel]')) s.hidden = s.dataset.aboutPanel !== id;
    body.scrollTop = 0;
  };
  show('about');

  dialog.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    // the frame fills the dialog, so a click on the dialog itself is a click on the backdrop
    if (t === dialog || t.closest('.about-close')) dialog.close();
    const tab = t.closest<HTMLElement>('[data-about]');
    if (tab) show(tab.dataset.about!);
  });
  // keep the studio's shortcuts (SPACE, 1-4, S, F, H) quiet while the modal is open
  dialog.addEventListener('keydown', (e) => e.stopPropagation());

  opener.setAttribute('aria-haspopup', 'dialog');
  opener.addEventListener('click', () => dialog.showModal());
}
