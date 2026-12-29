// The public submission key belongs to this editor, never to a received note.
// Keep it out of exported HTML, previews and links to the blank app.
const inboxStorage = 'dear-you:silentforms-v1';
let inbox = null;
let rememberInbox = true;
try {
  const saved = JSON.parse(localStorage.getItem(inboxStorage));
  if (validFormKey(saved?.key) && (saved.backup === '' || validAddress(saved.backup)))
    inbox = { key: saved.key, backup: saved.backup };
} catch {
  // Storage is optional, including when opening the downloaded editor.
  rememberInbox = false;
}

function updateInbox(message = '') {
  $('#inbox-state').textContent = inbox ? 'Inbox connected' : 'Connect inbox';
  $('#inbox-action').textContent = inbox ? 'Manage' : 'Set up once';
  $('#inbox').classList.toggle('connected', Boolean(inbox));
  $('#inbox-feedback').textContent = message;
}

function setInbox(next, remember) {
  inbox = next;
  rememberInbox = remember;
  try {
    localStorage.removeItem(inboxStorage);
    if (next && remember) localStorage.setItem(inboxStorage, JSON.stringify(next));
  } catch {
    rememberInbox = false;
  }
}

function connectInbox(creating) {
  dialog(
    inbox ? 'Your reply inbox' : 'Connect your inbox',
    `<form id="connect" autocomplete="off" novalidate>
      <p>When they tap <strong>Send answer</strong>, their reply goes straight to your inbox.</p>
      <a class="button secondary" href="https://silentforms.com/get-access-key" id="get-key" target="_blank" rel="noopener noreferrer">Get a free key ↗</a>
      <p class="fine">Enter your email on SilentForms, click the confirmation link in your inbox, then paste the key here.</p>
      <label class="label" for="form-key">SilentForms access key</label>
      <input type="text" id="form-key" placeholder="Paste your public form key" spellcheck="false" autocapitalize="none" aria-describedby="key-help setup-status">
      <p class="fine" id="key-help">This key goes in your link. Never use a password or private API token.</p>
      <label class="remember"><input id="remember" type="checkbox"> Remember on this device</label>
      <details id="backup-option">
        <summary>Backup email (optional)</summary>
        <p class="fine">Only for manual replies if sending fails. Anyone with the link can see this address.</p>
        <input type="email" id="backup-email" aria-label="Backup email" placeholder="you@example.com" maxlength="254" autocomplete="off">
      </details>
      <p class="feedback" id="setup-status" role="status"></p>
      <button class="button" id="connect-submit">${icon('mail-icon')} ${inbox ? 'Send test & save' : 'Send test & connect'}</button>
      ${inbox ? '<button type="button" class="link" id="disconnect">Forget this inbox</button>' : ''}
    </form>`,
  );
  const form = $('#connect');
  const keyInput = $('#form-key');
  const remember = $('#remember');
  const backupInput = $('#backup-email');
  const status = $('#setup-status');
  const submit = $('#connect-submit');
  remember.checked = rememberInbox;
  if (inbox) {
    keyInput.value = inbox.key;
    backupInput.value = inbox.backup;
    $('#backup-option').open = Boolean(inbox.backup);
    $('#disconnect').onclick = () => {
      setInbox(null, false);
      modal.close();
      updateInbox('Inbox forgotten on this device. Existing links still work.');
    };
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const key = keyInput.value.trim();
    const backup = $('#backup-option').open ? backupInput.value.trim() : '';
    if (!validFormKey(key)) {
      status.textContent = 'Paste the public access key from SilentForms.';
      keyInput.focus();
      return;
    }
    if (backup && !validAddress(backup)) {
      $('#backup-option').open = true;
      status.textContent = 'Check your backup email or leave it blank.';
      backupInput.focus();
      return;
    }
    for (const control of form.elements) control.disabled = true;
    status.textContent = 'Sending a test to your inbox…';
    try {
      await postEmail(key, {
        subject: 'Dear You · Your inbox test',
        message: 'Your inbox is connected. When someone replies to your note, look for their answer here.',
      });
    } catch (err) {
      for (const control of form.elements) control.disabled = false;
      status.textContent = err.message === 'Invalid key'
        ? 'SilentForms rejected this key. Check the key and your form settings.'
        : err.message === 'Rate limit'
          ? 'Too many requests. Wait a minute and try again.'
          : 'We couldn’t confirm the test. Check your connection and try again.';
      return;
    }
    if (!form.isConnected || !modal.open) return;
    setInbox({ key, backup }, remember.checked);
    modal.close();
    updateInbox('Check your inbox for the test before sharing.' +
      (rememberInbox ? '' : ' Connected for this tab only.'));
    if (creating) createLink(true);
  };
}
