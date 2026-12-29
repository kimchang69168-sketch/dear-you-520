// A connected sender goes straight to the copy button. The inbox test only
// runs when the sender explicitly asks for it in the connection dialog.
async function createLink(justConnected = false) {
  if (!inbox) return connectInbox(true);
  const url = await prepareLink(inbox);
  if (url) shareDialog(url, false, justConnected);
}

function shareDialog(url, appOnly, justConnected = false) {
  const title = appOnly ? 'Share Dear You' : 'Your link is ready';
  const description = appOnly
    ? 'Invite a friend to make their own love note. Your draft stays here.'
    : 'Share privately. Anyone with this link can read your note and send a reply.' +
      (inbox.backup ? ' Your backup email is visible too.' : '');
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
    ${appOnly ? '' : `<p id="delivery-summary">${icon('mail-icon')} ${justConnected ? 'Check your inbox for the test before sharing.' : 'Replies go straight to your inbox.'}</p>`}`,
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
}

async function start() {
  const hash = location.hash.slice(1);
  // Keep older personal links readable while directing new senders to Vercel.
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
    // A legacy setup URL may restore a draft, never an inbox or a send action.
    const { email, formKey, ...content } = note;
    Object.assign(draft, content);
    customStyle = true;
    history.replaceState(null, '', location.pathname);
    editor();
  } catch {
    show(`<h1 id="title" tabindex="-1">This link looks incomplete</h1>
      <p class="lead">Ask the sender to copy the whole link and send it again.</p>`);
  }
}
window.addEventListener('hashchange', () => location.reload());
start();
