// Cache only the last address fingerprint the sender explicitly marked as
// activated. FormSubmit handles inbox confirmation. No message is stored here.
const activationKey = 'dear-you:activated';
let sessionEmail = '';
async function emailTag(email) {
  if (!globalThis.crypto?.subtle) return null;
  const bytes = new TextEncoder().encode(email);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}
async function createLink() {
  let tag = null;
  let known = sessionEmail === draft.email;
  try {
    tag = await emailTag(draft.email);
    known ||= tag && localStorage.getItem(activationKey) === tag;
  } catch {
    /* Storage can be disabled in private browsing. */
  }
  if (known) showLink();
  else setupEmail(tag);
}

function setupEmail(tag) {
  const local = location.protocol === 'file:';
  dialog(
    'Connect your email',
    `
    <p>Replies go to <strong class="address"></strong> through FormSubmit. Activate this inbox once before sharing your link.</p>
    <p class="fine">Use an address you own. Anyone with the note link can read it. FormSubmit keeps submissions for 30 days.</p>
    <button class="button" id="activate">${icon('mail-icon')}${local ? 'Set up online' : 'Send activation email'}</button>
    <p class="feedback" id="setup-status" role="status"></p>
    <button class="link" id="confirmed">I’ve already activated this address</button>`,
  );
  modal.querySelector('.address').textContent = draft.email;
  const activate = $('#activate');
  const confirmed = $('#confirmed');
  const status = $('#setup-status');
  activate.onclick = async () => {
    if (local) {
      const url = await prepareLink('setup');
      if (url) location.assign(url);
      return;
    }
    activate.disabled = confirmed.disabled = true;
    status.textContent = 'Requesting your setup email…';
    try {
      await postEmail(draft.email, {
        _subject: 'Dear You · Email setup',
        message:
          'You requested this test to receive answers to your Dear You notes. If this reached your inbox, your email is ready.',
      });
      if (!activate.isConnected) return;
      activate.hidden = true;
      confirmed.className = 'button';
      confirmed.textContent = 'I’ve activated it';
      status.textContent =
        'Check your inbox and spam folder. Click Activate Form in the FormSubmit email, then come back here. If you got a test message instead, you’re already set.';
    } catch {
      status.textContent =
        'Couldn’t confirm the request. Check your inbox first, then try again if needed.';
    } finally {
      activate.disabled = confirmed.disabled = false;
    }
  };
  confirmed.onclick = () => {
    sessionEmail = draft.email;
    try {
      if (tag) localStorage.setItem(activationKey, tag);
    } catch {}
    modal.close();
    showLink();
  };
}

async function showLink() {
  const url = await prepareLink();
  if (url) shareDialog(url, false);
}

function shareDialog(url, appOnly) {
  const title = appOnly ? 'Share Dear You' : 'Your link is ready';
  const description = appOnly
    ? 'Invite a friend to make their own love note. Your draft stays here.'
    : 'Send this link privately. Anyone with it can see your note, ' +
      (draft.photo ? 'photo and ' : 'and ') +
      'reply email.';
  dialog(
    title,
    `
    <p>${description}</p>
    <input type="text" class="url" aria-label="${appOnly ? 'App link' : 'Your note link'}" id="url" readonly>
    <button class="button" id="copy-link">${icon('copy-icon')} Copy link</button>
    <div class="links">
      <button class="link" id="share-link">${icon('send')} Share link</button>
      <button class="link" id="done">Done</button>
    </div>
    <p class="feedback" id="link-status" role="status"></p>
    <button class="link setup-again" id="setup-again">Email setup</button>`,
  );
  if (!appOnly) addDeletePhoto();
  const field = $('#url');
  field.value = url;
  field.onclick = () => field.select();
  const status = $('#link-status');
  $('#copy-link').onclick = async () => {
    status.textContent = (await copyText(url, field))
      ? 'Link copied! Paste it into your chat.'
      : 'Copy the selected link and paste it into your chat.';
  };
  const share = $('#share-link');
  share.hidden = !navigator.share;
  share.onclick = async () => {
    try {
      await navigator.share({ title: appOnly ? 'Dear You 💌' : 'A note for you', url });
    } catch (err) {
      if (err.name !== 'AbortError') status.textContent = 'Try copying the link instead.';
    }
  };
  $('#done').onclick = () => modal.close();
  if (appOnly) {
    $('#setup-again').remove();
    return;
  }
  $('#setup-again').onclick = async () => {
    modal.close();
    setupEmail(await emailTag(draft.email).catch(() => null));
  };
}

async function start() {
  const hash = location.hash.slice(1);
  // Keep old personal links on the domain where the sender activated email.
  const previousHosts = ['xo520.vercel.app', 'dear-you-little-post.h-shnde-2790.chatgpt.site'];
  if (!hash && previousHosts.includes(location.hostname)) {
    location.replace('https://confess520.vercel.app/');
    return;
  }
  if (!hash) return editor();
  try {
    const match = /^(note|setup)=(.+)$/.exec(hash);
    if (!match) throw Error('Unknown link');
    const note = unpackNote(match[2]);
    if (note.photoRef) {
      show(
        '<h1 id="title" tabindex="-1">Opening your note…</h1><p class="lead">Loading the photo</p>',
        false,
      );
      try {
        await loadPhoto(note);
      } catch {
        delete note.photoRef;
        if (match[1] === 'setup') {
          editor();
          dialog(
            'Photo unavailable',
            '<p>Return to the original editor and try creating your link again.</p>',
          );
          return;
        }
        play(note);
        const warning = document.createElement('p');
        warning.className = 'fine';
        warning.textContent = 'The photo is unavailable. You can still open the note.';
        panel.append(warning);
        return;
      }
    }
    if (match[1] === 'note') {
      document.title = 'Dear You · A note for you';
      return play(note);
    }
    // A local editor can transfer its unsent draft to the live setup page.
    // Never request an activation email just by opening a link.
    Object.assign(draft, note);
    customStyle = true;
    history.replaceState(null, '', location.pathname);
    editor();
    createLink();
  } catch {
    show(`<h1 id="title" tabindex="-1">This link looks incomplete</h1>
      <p class="lead">Ask the sender to copy the whole link and send it again.</p>`);
  }
}
window.addEventListener('hashchange', () => location.reload());
start();
