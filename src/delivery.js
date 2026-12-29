// Links contain a versioned note in the URL fragment. Photos use an opaque reference.
// SilentForms public form keys can receive submissions, never read them.
// A note cannot choose an arbitrary network destination.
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
function validFormKey(value) {
  return (
    typeof value === 'string' &&
    /^[a-z0-9_.+~-]{8,160}={0,2}$/i.test(value) &&
    !/^your_access_key(?:_here)?$/i.test(value)
  );
}
function packNote(note, inbox) {
  if (!validFormKey(inbox?.key)) throw Error('Connect an inbox first');
  const payload = [
    3,
    note.from,
    note.to,
    note.message,
    note.sums,
    note.mascot,
    note.color,
    note.pattern,
    inbox.backup,
    inbox.key,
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
  return hostedEditor + '#note=' + encoded;
}
function unpackNote(fragment) {
  if (!fragment || fragment.length > 4500 || !/^[\w-]+$/.test(fragment))
    throw Error('Invalid link');
  const binary = atob(fragment.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const [version, from, to, message, sums, mascot, color, pattern, email, route, picture] = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(bytes),
  );
  // Old links include a reply address but have no SilentForms destination.
  const photo = version === 3 ? picture : version === 2 ? route : undefined;
  const formKey = version === 3 ? route : null;
  const validDestination = version === 3
    ? validFormKey(formKey) && (email === '' || validAddress(email))
    : validAddress(email);
  const validText = (s, max) => typeof s === 'string' && s.length <= max && s.trim();
  if (
    ![1, 2, 3].includes(version) ||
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
    !validDestination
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
    formKey,
    ...(photo !== undefined || version === 2 ? { photoRef: parsePhotoRef(photo) } : {}),
    sums: sums.map((s, i) => readSum(s, targets[i])),
  };
}

async function postEmail(key, fields) {
  if (!validFormKey(key)) throw Error('Invalid key');
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 15000);
  try {
    const response = await fetch('https://silentforms.com/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      referrerPolicy: 'origin',
      credentials: 'omit',
      redirect: 'error',
      signal: control.signal,
      body: JSON.stringify({ accessKey: key, from_name: 'Dear You', sf_extra: '', ...fields }),
    });
    if ([401, 403].includes(response.status)) throw Error('Invalid key');
    if (response.status === 429) throw Error('Rate limit');
    if (!response.ok) throw Error('Submission failed');
    const result = await response.json();
    if (result.status !== 'success' || result.success === false || result.ok === false)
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
