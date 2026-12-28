const photoControls = `
  <div class="theme-mode">
    <button id="illustrations">Illustrations</button>
    <button id="my-photo">${icon('photo-icon')} My photo</button>
  </div>
  <section id="photo-editor" hidden>
    <input type="file" accept="image/*" id="photo-file" hidden>
    <button id="choose-photo" class="drop-photo">
      ${icon('photo-icon')} Choose a photo
      <small>From your camera roll or device</small>
    </button>
    <div id="photo-settings" hidden>
      <div id="photo-position" class="crop" tabindex="0" role="group" aria-label="Drag or use arrow keys to position your picture">
        <img alt="" draggable="false">
        <button id="replace-photo">${icon('photo-icon')} Replace</button>
      </div>
      <div class="photo-adjust">
        <span>Drag to position</span>
        <button class="link" id="center-photo">Center</button>
        <button class="link" id="remove-photo">Remove</button>
      </div>
      <label class="zoom">Zoom <input type="range" id="photo-zoom" step="5" min="100" max="250" value="100"></label>
      <fieldset class="patterns photo-layout"><legend>Show my photo</legend>
        <button class="pattern" data-layout="frame">Frame</button>
        <button class="pattern" data-layout="background">Background</button>
        <button class="pattern" data-layout="both">Both</button>
      </fieldset>
    </div>
    <div role="status" id="photo-status"></div>
    <small class="photo-hint">Photos stay on this device until you create a link. Anyone with the link can see the picture.</small>
  </section>`;

// Decode locally and keep just a downscaled JPEG. The original file, its name
// and camera metadata are never placed in the link or the saved HTML.
async function preparePhoto(file) {
  if (!file.size || file.type === 'image/svg+xml')
    throw Error('Choose a photo such as a JPG, PNG or WebP.');
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode().catch(() => {
      throw Error('This browser couldn’t open that image. Try a JPG or PNG.');
    });
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    const maxSide = Math.max(image.naturalWidth, image.naturalHeight);
    for (const edge of [1920, 1500, 1100]) {
      const scale = Math.min(1, edge / maxSide);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const src = canvas.toDataURL('image/jpeg', 0.87);
      if (src.startsWith('data:image/jpeg;base64,') && src.length < 1999000) return src;
    }
    throw Error('Try a smaller photo.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function setupPhotoEditor(next, update) {
  const chooser = $('#photo-file');
  const viewport = $('#photo-position');
  const img = viewport.querySelector('img');
  const zoom = $('#photo-zoom');
  const status = $('#photo-status');
  let selected = next.photo;
  let loading = false;
  let mode = Boolean(selected);
  function refresh() {
    next.photo = mode ? selected : null;
    $('#illustrations').setAttribute('aria-pressed', String(!mode));
    $('#my-photo').setAttribute('aria-pressed', String(mode));
    $('.themes').hidden = mode;
    $('#photo-editor').hidden = !mode;
    $('#backgrounds').hidden = mode && selected?.layout !== 'frame';
    $('#choose-photo').hidden = !!selected;
    $('#photo-settings').hidden = !selected;
    $('#apply-theme').disabled = mode && (!selected || loading);
    $('#choose-photo').disabled = $('#replace-photo').disabled = loading;
    if (selected) {
      if (img.getAttribute('src') !== selected.src) img.src = selected.src;
      zoom.value = selected.zoom;
      img.style.objectPosition = img.style.transformOrigin = selected.x + '% ' + selected.y + '%';
      img.style.transform = 'scale(' + selected.zoom / 100 + ')';
      for (const button of modal.querySelectorAll('[data-layout]')) {
        button.setAttribute('aria-pressed', String(selected.layout === button.dataset.layout));
      }
    }
    update();
  }
  $('#my-photo').onclick = () => {
    mode = true;
    refresh();
  };
  $('#illustrations').onclick = () => {
    mode = false;
    refresh();
  };
  $('#choose-photo').onclick = $('#replace-photo').onclick = () => chooser.click();
  $('#remove-photo').onclick = () => {
    selected = null;
    img.removeAttribute('src');
    status.textContent = '';
    mode = false;
    refresh();
  };
  chooser.onchange = async () => {
    const file = chooser.files[0];
    if (!file) return;
    chooser.value = '';
    loading = true;
    status.textContent = 'Preparing your photo…';
    refresh();
    try {
      const src = await preparePhoto(file);
      selected = { src, x: 50, y: 50, zoom: 100, layout: selected?.layout || 'both' };
      status.textContent = '';
    } catch (err) {
      status.textContent = err.message;
    } finally {
      loading = false;
      if (chooser.isConnected && modal.open) refresh();
    }
  };
  for (const b of modal.querySelectorAll('[data-layout]')) {
    b.onclick = () => {
      selected.layout = b.dataset.layout;
      refresh();
    };
  }
  $('#center-photo').onclick = () => {
    Object.assign(selected, { x: 50, y: 50, zoom: 100 });
    refresh();
  };
  zoom.oninput = () => {
    selected.zoom = Number(zoom.value);
    refresh();
  };
  let drag;
  const bounded = (n) => Math.round(Math.min(100, Math.max(n, 0)));
  viewport.onpointerdown = (event) => {
    if (event.target.closest('button')) return;
    viewport.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, px: selected.x, py: selected.y };
  };
  viewport.onpointermove = (event) => {
    if (!drag || !viewport.hasPointerCapture(event.pointerId)) return;
    const w = viewport.clientWidth,
      h = viewport.clientHeight;
    const ratio = img.naturalWidth / img.naturalHeight || 1;
    const factor = selected.zoom / 100;
    selected.x = bounded(
      drag.px -
        ((event.clientX - drag.x) * 100) / Math.max(w * 0.25, Math.max(w, h * ratio) * factor - w),
    );
    selected.y = bounded(
      drag.py -
        ((event.clientY - drag.y) * 100) / Math.max(h * 0.25, Math.max(h, w / ratio) * factor - h),
    );
    refresh();
  };
  viewport.onlostpointercapture = () => {
    drag = null;
  };
  viewport.onkeydown = (e) => {
    const delta = { ArrowUp: [0, -5], ArrowDown: [0, 5], ArrowLeft: [-5, 0], ArrowRight: [5, 0] }[
      e.key
    ];
    if (!delta) return;
    e.preventDefault();
    selected.x = bounded(selected.x + delta[0]);
    selected.y = bounded(selected.y + delta[1]);
    refresh();
  };
  refresh();
}
