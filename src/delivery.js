// Links contain a versioned note in the URL fragment. Photos use an opaque reference.
// No credentials or arbitrary network destinations are taken from a note.
// Use the site hosting this copy, including local preview and independent forks.
// Downloaded editors still need a public destination for links.
const hostedEditor =
  location.protocol === 'file:' ? 'https://confess520.vercel.app/' : location.origin + '/';
const palettes = { her: '#ff91a9', him: '#91caff', mail: '#c5a1fa', flower: '#89d9b4' };
const patterns = ['checks', 'dots', 'plain'];

function validAddress(value) {
  return (
    typeof value === 'string' &&
    value.length <= 254 &&
    /^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
      value,
    )
  );
}
function packNote(note, mode = 'note') {
  const payload = [
    note.photo ? 2 : 1,
    note.from,
    note.to,
    note.message,
    note.sums,
    note.mascot,
    note.color,
    note.pattern,
    note.email,
  ];
  if (note.photo) {
    const { layout, x, y, zoom } = note.photo;
    payload.push([uploaded.id, uploaded.key, layout, x, y, zoom]);
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const encoded = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  return hostedEditor + '#' + mode + '=' + encoded;
}
function unpackNote(fragment) {
  if (!fragment || fragment.length > 4500 || !/^[\w-]+$/.test(fragment))
    throw Error('Invalid link');
  const binary = atob(fragment.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const [version, from, to, message, sums, mascot, color, pattern, email, photo] = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(bytes),
  );
  const validText = (s, max) => typeof s === 'string' && s.length <= max && s.trim();
  if (
    ![1, 2].includes(version) ||
    !validText(from, 36) ||
    !['her', 'him'].includes(to) ||
    !validText(message, 240) ||
    !Array.isArray(sums) ||
    sums.length !== 3 ||
    !Object.hasOwn(palettes, mascot) ||
    typeof mascot !== 'string' ||
    typeof color !== 'string' ||
    !/^#[0-9a-f]{6}$/i.test(color) ||
    !patterns.includes(pattern) ||
    !validAddress(email)
  )
    throw Error('Invalid note');
  return {
    from,
    to,
    message,
    mascot,
    color,
    pattern,
    email,
    ...(version === 2 ? { photoRef: parsePhotoRef(photo) } : {}),
    sums: sums.map((s, i) => readSum(s, targets[i])),
  };
}

async function postEmail(address, fields) {
  if (!validAddress(address)) throw Error('Invalid email');
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 12000);
  try {
    const response = await fetch(
      'https://formsubmit.co/ajax/' + encodeURIComponent(address).replace('%40', '@'),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        referrerPolicy: 'origin',
        credentials: 'omit',
        signal: control.signal,
        body: JSON.stringify({ ...fields, _url: hostedEditor, _template: 'table' }),
      },
    );
    if (!response.ok) throw Error('Submission failed');
    const result = await response.json();
    // Some activation prompts use HTTP 200, even on a first reply.
    if (/\b(?:activat(?:e|ion)|unactivated|not activated)\b/i.test(result.message || '')) {
      if (fields.Answer) throw Error('Activation needed');
      return;
    }
    if (result.success === 'true' || result.success === true) return;
    throw Error('Submission failed');
  } finally {
    clearTimeout(timer);
  }
}

// Encode the subject and body separately so typed punctuation and line breaks
// remain part of the message. This creates a draft, never a delivery receipt.
function emailDraft(address, subject, text) {
  if (!validAddress(address)) throw Error('Invalid email');
  const to = encodeURIComponent(address).replace('%40', '@');
  const body = text.replace(/\r?\n/g, '\r\n');
  return 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}

async function copyText(text, field) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    field.focus();
    field.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }
}
