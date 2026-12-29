// Creating a link never contacts the email service. A photo upload is the only
// network request needed before the sender can copy their link.
async function createLink() {
  const url = await prepareLink();
  if (url) shareDialog(url, false);
}

function enableEmailSetup() {
  const activate = $('#activate');
  const status = $('#setup-status');
  const local = location.protocol === 'file:';
  const address = draft.email;
  $('#setup-address').textContent = address;
  if (local) activate.textContent = 'Set up online';
  activate.onclick = async () => {
    if (local) {
      const url = await prepareLink('setup');
      if (url) location.assign(url);
      return;
    }
    activate.disabled = true;
    status.textContent = 'Requesting your setup email…';
    try {
      await postEmail(address, {
        _subject: 'Dear You · Email setup',
        message: 'Your email is ready to receive answers to your Dear You notes.',
      });
      activate.hidden = true;
      status.textContent =
        'Check your inbox and spam folder. Click Activate Form in the FormSubmit email. If you received a test message instead, you’re all set.';
    } catch {
      status.textContent =
        'We couldn’t confirm setup. Check your inbox or try again later. Your link still works, and they can reply from their email app.';
      activate.disabled = false;
    }
  };
}

function shareDialog(url, appOnly) {
  const title = appOnly ? 'Share Dear You' : 'Your link is ready';
  const description = appOnly
    ? 'Invite a friend to make their own love note. Your draft stays here.'
    : 'Share privately. Anyone with this link can see your note' +
      (draft.photo ? ', photo' : '') +
      ' and reply email.';
  dialog(
    title,
    `
    <p>${description}</p>
    <input type="text" class="url" aria-label="${appOnly ? 'App link' : 'Your note link'}" id="url" readonly>
    <button class="button" id="copy-link" autofocus>${icon('copy-icon')} Copy link</button>
    <p class="feedback" id="link-status" role="status"></p>
    <div class="links">
      <button class="link" id="share-link">${icon('send')} Share link</button>
      <button class="link" id="done">Done</button>
    </div>
    ${appOnly ? '' : `<section id="email-setup" aria-label="Automatic email replies">
      <p>Replies go to <strong id="setup-address"></strong></p>
      <p class="fine">First time? Activate this address once with FormSubmit for automatic replies. If sending fails, they can use their email app.</p>
      <button class="link" id="activate">${icon('mail-icon')} Send setup email</button>
      <p class="feedback" id="setup-status" role="status"></p>
    </section>`}`,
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
  if (!appOnly) enableEmailSetup();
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
