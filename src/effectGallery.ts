// Dev helper: /?treated=<file> loads public/effect-gallery/<file> into the studio as a normal upload.
// The gallery page is public/effect-gallery.html. No engine code is touched.
const name = new URLSearchParams(location.search).get('treated');
if (name && /^[\w.-]+\.png$/.test(name)) {
  const tick = window.setInterval(async () => {
    const app = (window as any).__app;
    if (!app || !app.images || app.images.length < 5) return;
    window.clearInterval(tick);
    if (app.images.length >= 5) app.images.pop(); // studio holds 5 pictures: the gallery pick replaces the last slot
    const blob = await (await fetch(`/effect-gallery/${name}`)).blob();
    await app.handleFiles([new File([blob], name, { type: 'image/png' })]);
  }, 300);
}
export {};
