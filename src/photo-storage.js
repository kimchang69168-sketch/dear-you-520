// Uploads are opt-in when a link is made. The browser puts a fresh AES key in
// the fragment; the service only gets an IV followed by authenticated ciphertext.
const photoAPI = location.protocol === 'file:' ? hostedEditor + 'photos' : '/photos';
let uploaded = null;
const hexId = (id) => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id);

function parsePhotoRef(data) {
  if (!Array.isArray(data)) throw Error('Invalid photo');
  const [id, key, layout, x, y, zoom] = data;
  if (
    !hexId(id) ||
    typeof key !== 'string' ||
    !/^[A-Za-z0-9+/]{43}=$/.test(key) ||
    !['frame', 'background', 'both'].includes(layout) ||
    ![x, y, zoom].every(Number.isInteger) ||
    Math.min(x, y) < 0 ||
    Math.max(x, y) > 100 ||
    zoom < 100 ||
    zoom > 250
  )
    throw Error('Invalid photo settings');
  return { id, key, layout, x, y, zoom };
}
async function storePhoto(photo) {
  if (uploaded?.src === photo.src) return;
  const bytes = Uint8Array.from(atob(photo.src.split(',')[1]), (c) => c.charCodeAt(0));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  const body = new Blob([iv, cipher], { type: 'application/octet-stream' });
  const response = await fetch(photoAPI, {
    method: 'POST',
    body,
    headers: { 'X-Dear-You': '1' },
    signal: AbortSignal.timeout(30000),
  });
  if (response.status === 429) throw Error('Busy');
  if (!response.ok) throw Error('Upload failed');
  const { id, receipt } = await response.json();
  if (!hexId(id) || !hexId(receipt)) throw Error('Upload failed');
  const raw = await crypto.subtle.exportKey('raw', key);
  uploaded = {
    src: photo.src,
    id,
    receipt,
    key: btoa(String.fromCharCode(...new Uint8Array(raw))),
  };
}

async function loadPhoto(note) {
  const { id, key, layout, x, y, zoom } = note.photoRef;
  const res = await fetch(photoAPI + '/' + id, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw Error('Missing photo');
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length < 32 || bytes.length > 1500000) throw Error('Invalid photo');
  const secret = await crypto.subtle.importKey(
    'raw',
    Uint8Array.from(atob(key), (c) => c.charCodeAt(0)),
    'AES-GCM',
    false,
    ['decrypt'],
  );
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(0, 12) },
    secret,
    bytes.slice(12),
  );
  const jpeg = new Uint8Array(plain);
  if (jpeg[0] !== 255 || jpeg[1] !== 216 || jpeg[2] !== 255) throw Error('Invalid image');
  let binary = '';
  for (let i = 0; i < jpeg.length; i += 8192)
    binary += String.fromCharCode(...jpeg.subarray(i, i + 8192));
  const src = 'data:image/jpeg;base64,' + btoa(binary);
  const image = new Image();
  image.src = src;
  await image.decode();
  note.photo = { src, layout, x, y, zoom };
  uploaded = { src, id, key };
  delete note.photoRef;
}

async function prepareLink(mode = 'note') {
  if (!draft.photo || uploaded?.src === draft.photo.src) return packNote(draft, mode);
  if (modal.open) modal.close();
  dialog(
    'Saving your photo',
    `<p>Encrypting and uploading a smaller copy for this link…</p><div role="status" id="upload-state"></div>`,
  );
  const state = $('#upload-state');
  const pending = draft.photo;
  try {
    await storePhoto(pending);
    if (!state.isConnected || !modal.open || pending !== draft.photo) return null;
    modal.close();
    return packNote(draft, mode);
  } catch (err) {
    if (!state.isConnected || !modal.open) return null;
    $('#dialog-title').textContent = 'Photo upload paused';
    state.previousElementSibling.textContent =
      err.message === 'Busy'
        ? 'Too many uploads. Wait a minute and try again.'
        : 'Your photo is still here. Check your connection and try again, or use Save HTML to share offline.';
    state.innerHTML = '<button class="button">Back to my note</button>';
    state.querySelector('button').onclick = () => modal.close();
    return null;
  }
}

function addDeletePhoto() {
  if (!draft.photo || !uploaded?.receipt) return;
  const remove = document.createElement('button');
  remove.className = 'link setup-again';
  remove.id = 'delete-upload';
  remove.textContent = 'Delete uploaded photo';
  modal.append(remove);
  remove.onclick = async () => {
    if (
      !confirm(
        'Remove the photo from every link using this upload? The text and any saved copies will remain.',
      )
    )
      return;
    remove.disabled = true;
    const current = uploaded;
    try {
      const res = await fetch(photoAPI + '/' + current.id, {
        method: 'DELETE',
        headers: { 'X-Photo-Receipt': current.receipt },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw Error();
      if (current === uploaded) uploaded = null;
      if (remove.isConnected && modal.open) {
        modal.close();
        dialog(
          'Photo deleted',
          '<p>Those links now show the illustration instead. Your local draft still has the photo.</p>',
        );
      }
    } catch {
      remove.disabled = false;
      remove.textContent = 'Couldn’t delete. Try again';
    }
  };
}
