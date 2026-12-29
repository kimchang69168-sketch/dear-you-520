'use strict';

// Keep an untouched copy of the stationery, before showing any sender controls.
const blank = $('#stationery').cloneNode(true);
blank.querySelectorAll('script, #guide, #back, #modal, #share-app').forEach((node) => node.remove());
const defaultMessage = 'You’re my favorite reason to smile.';
const draft = {
  to: 'her',
  from: '',
  message: defaultMessage,
  mascot: 'her',
  color: palettes.her,
  pattern: 'checks',
  photo: null,
  sums: [...originalSums],
};
let customStyle = false;
const modal = $('#modal');
const guide = $('#guide');
const back = $('#back');
guide.setAttribute('aria-label', 'How it works');
guide.onclick = instructions;
back.onclick = () => editor(true);

function editor(returning = false) {
  guide.hidden = false;
  $('#share-app').hidden = false;
  $('#share-app').onclick = () => shareDialog(hostedEditor, true);
  back.hidden = true;
  theme(draft);
  show(
    `<form id="compose" autocomplete="off">
    <h1 id="title" tabindex="-1">Make a love note</h1>
    <p class="lead">Three little puzzles. One big question.</p>
    <label class="label" for="from">Your name</label>
    <div class="name">${icon('person')}<input type="text" id="from" placeholder="Your name or nickname" maxlength="36" dir="auto" aria-describedby="error"></div>
    <div class="email-label"><span class="label" id="inbox-label">Reply email</span><small>For shared links</small></div>
    <button type="button" id="inbox" aria-labelledby="inbox-label inbox-state inbox-action">
      ${icon('mail-icon')}<span id="inbox-state"></span><span id="inbox-action"></span>
    </button>
    <p id="inbox-feedback" class="feedback" role="status"></p>
    <p class="error" id="error" role="alert"></p>
    <fieldset>
      <legend>Who’s it for?</legend>
      <div class="options">
        <label><input type="radio" name="to" value="her"><span><svg aria-hidden="true"><use href="#heart"/></svg>For her</span></label>
        <label><input type="radio" name="to" value="him"><span><svg aria-hidden="true"><use href="#heart"/></svg>For him</span></label>
      </div>
    </fieldset>
    <div class="tools">
      <button type="button" class="link" id="edit">${icon('pen')}Message</button>
      <button type="button" class="link" id="math">${icon('calc')}Puzzles</button>
      <button type="button" class="link" id="theme">${icon('palette')}Theme</button>
    </div>
    <button class="button" type="submit">${icon('chain')} Create link</button>
    <div class="links">
      <button type="button" class="link" id="offline">${icon('save')}Save HTML</button>
      <i></i>
      <button type="button" class="link" id="preview">${icon('eye')}Preview</button>
    </div>
  </form>`,
    returning,
  );
  const form = $('#compose');
  const name = $('#from');
  name.value = draft.from;
  updateInbox();
  $('#inbox').onclick = () => connectInbox(false);
  form.noValidate = true;
  form.elements.to.value = draft.to;
  form.onchange = (event) => {
    if (event.target.name !== 'to') return;
    draft.to = form.elements.to.value;
    if (!customStyle) {
      draft.mascot = draft.to;
      draft.color = palettes[draft.to];
    }
    theme(draft);
    pop();
  };
  $('#edit').onclick = personalize;
  $('#math').onclick = editPuzzles;
  $('#theme').onclick = editTheme;
  $('#offline').onclick = () => {
    draft.from = name.value.trim();
    if (!draft.from) return error(name, 'Add your name so they know who it’s from.');
    saveLetter();
  };
  $('#preview').onclick = () => {
    draft.from = name.value.trim();
    back.hidden = false;
    guide.hidden = true;
    $('#share-app').hidden = true;
    pop();
    play({ ...draft, from: draft.from || 'Your name' }, true);
    window.scrollTo(0, 0);
    $('#title').focus({ preventScroll: true });
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    draft.from = name.value.trim();
    if (!draft.from) {
      error(name, 'Add your name so they know who it’s from.');
      return;
    }
    createLink();
  };
}

function dialog(title, content) {
  modal.oncancel = null;
  modal.innerHTML = `<button aria-label="Close" class="close">${icon('x')}</button>
    <h2 id="dialog-title">${title}</h2>${content}`;
  $('.close').onclick = () => modal.close();
  modal.showModal();
  pop();
}
function instructions() {
  dialog(
    'How it works',
    `<ol>
    <li>Sign your name. Choose <strong>Connect inbox</strong> and get a free SilentForms key by verifying your email. Paste the public form key and check your test email.</li>
    <li>Choose the wording, then edit the message, puzzles and theme.</li>
    <li>To use a picture, open <strong>Theme</strong>, pick <strong>My photo</strong>, then choose how it appears.</li>
    <li>Choose <strong>Create link</strong> and then <strong>Copy link</strong>. Share it privately. They can send an answer right here. Only add a backup email if you want them to see that address.</li>
    <li><strong>Save HTML</strong> gives you an offline copy. Replies to that file use chat instead of email.</li>
    </ol>
    <button class="button" id="done">Got it</button>`,
  );
  $('#done').onclick = () => modal.close();
}
function personalize() {
  dialog(
    'Your message',
    `<p>This appears right before “Will you be mine?”</p>
    <textarea dir="auto" maxlength="240" rows="4" aria-label="Your message" id="message"></textarea>
    <button class="button" id="apply">${icon('ok')} Save message</button>
    <button class="link" id="reset">Use original message</button>`,
  );
  const message = $('#message');
  message.value = draft.message;
  message.focus();
  $('#apply').onclick = () => {
    draft.message = message.value.trim() || defaultMessage;
    modal.close();
    pop();
  };
  $('#reset').onclick = () => {
    message.value = defaultMessage;
    message.focus();
  };
}

function renderLetter() {
  const shell = blank.cloneNode(true);
  for (const image of shell.querySelectorAll('#mascot > *')) {
    if (draft.photo || image.dataset.for !== draft.mascot) image.remove();
    else image.removeAttribute('hidden');
  }
  // Only copy the fixed resources that the recipient needs. Keep user text in
  // inert JSON and escape tag boundaries, including pasted closing script tags.
  const resources = Array.from(document.head.childNodes)
    .map((node) => {
      if (node.nodeType === Node.COMMENT_NODE && node.data.includes('SIL Open Font License')) {
        return '<!--' + node.data + '-->';
      }
      return node.matches?.(
        'meta[charset], meta[name="viewport"], meta[name="theme-color"], meta[name="referrer"], link[rel="icon"], style#css',
      )
        ? node.outerHTML
        : '';
    })
    .join('\n');
  const payload = JSON.stringify(draft)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
  return new Blob(
    [
      '<!doctype html><html lang="en" data-to="',
      draft.mascot,
      '"><head>',
      resources,
      '<title>Dear You · A note for you</title></head><body>',
      document.querySelector('noscript')?.outerHTML || '',
      shell.outerHTML,
      '<script type="application/json" id="payload">',
      payload,
      '<\/script>',
      $('#reader').outerHTML,
      '</body></html>',
    ],
    { type: 'text/html;charset=utf-8' },
  );
}

function saveLetter() {
  const blob = renderLetter();
  const filename = 'A-note-for-you.html';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  dialog(
    'Ready to send!',
    `
    <p>Attach <strong>${filename}</strong> from your downloads to a chat. Ask them to save it and open it in their browser.</p>
    <p>This offline file leaves out your email. They can share or paste their reply in your chat. Use Create link for email replies.</p>
    <button class="button" id="done">Done</button>
    <button class="link" id="retry">${icon('save')} Download again</button>`,
  );
  $('#done').onclick = () => modal.close();
  $('#retry').onclick = () => {
    modal.close();
    saveLetter();
  };
}
