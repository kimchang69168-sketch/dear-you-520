'use strict';

const $ = (selector) => document.querySelector(selector);
const panel = $('#panel');
const art = $('#mascot');
const icon = (name) => '<svg class="icon" aria-hidden="true"><use href="#' + name + '"/></svg>';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Effects start only after a click on the sound switch.
let audio;
const sound = $('#sound');
function pop(hz = 640) {
  if (!audio || sound.getAttribute('aria-pressed') !== 'true') return;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  const t = audio.currentTime;
  oscillator.frequency.setValueAtTime(hz * 0.7, t);
  oscillator.frequency.exponentialRampToValueAtTime(hz, t + 0.055);
  volume.gain.setValueAtTime(0.001, t);
  volume.gain.exponentialRampToValueAtTime(0.07, t + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start();
  oscillator.stop(t + 0.16);
}
if (!window.AudioContext) sound.hidden = true;
sound.onclick = () => {
  const on = sound.getAttribute('aria-pressed') === 'false';
  if (on) {
    audio ||= new AudioContext();
    audio.resume();
  }
  sound.setAttribute('aria-pressed', String(on));
  sound.title = 'Turn sound effects ' + (on ? 'off' : 'on');
  sound.innerHTML = icon(on ? 'loud' : 'mute');
  pop();
};

function theme({ mascot, color, pattern }) {
  const root = document.documentElement;
  root.dataset.pattern = pattern;
  root.dataset.to = mascot;
  root.style.setProperty('--tint', color);
  root.toggleAttribute(
    'data-custom',
    !['her', 'him'].includes(mascot) || color !== palettes[mascot],
  );
  document.querySelector('meta[name=theme-color]').content =
    getComputedStyle(root).getPropertyValue('--base');
  for (const item of art.children) item.toggleAttribute('hidden', item.dataset.for !== mascot);
}
function show(content, focus = true) {
  panel.innerHTML = content;
  panel.classList.remove('enter');
  void panel.offsetWidth;
  panel.classList.add('enter');
  if (focus) {
    $('#title').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}
function error(input, text) {
  $('#error').textContent = text;
  input.setAttribute('aria-invalid', 'true');
  input.focus();
  input.select();
  input.oninput = () => {
    input.removeAttribute('aria-invalid');
    $('#error').textContent = '';
  };
  const item = input.closest('.equation') || input;
  item.classList.remove('shake');
  void item.offsetWidth;
  item.classList.add('shake');
  pop(265);
}
function hearts() {
  if (reduceMotion.matches) return;
  for (let i = 0; i < 18; i++) {
    const particle = document.createElement('span');
    particle.className = 'confetti';
    particle.setAttribute('aria-hidden', 'true');
    particle.textContent = '♥';
    particle.style.left = 4 + Math.random() * 90 + '%';
    particle.style.top = 33 + Math.random() * 62 + '%';
    particle.style.animationDelay = Math.random() * 0.4 + 's';
    particle.style.color = ['#fe7190', '#ffabbc', '#f3ad3d'][i % 3];
    document.body.append(particle);
    setTimeout(() => particle.remove(), 2300);
  }
}

function progress(done) {
  const label = done === 3 ? '520' : 'Puzzle ' + (done + 1) + ' of 3';
  return (
    '<div class="progress" role="img" aria-label="' +
    label +
    '">' +
    targets
      .map((answer, i) => {
        const state = i < done ? 'solved' : i === done ? 'current' : 'future';
        return (
          '<span class="' +
          state +
          '"><svg><use href="#heart"/></svg><b>' +
          (i < done ? answer : i === done ? '?' : '') +
          '</b></span>'
        );
      })
      .join('<i></i>') +
    '</div>'
  );
}
function play(note, preview = false) {
  let step = 0;
  let nickname = '';
  theme(note);
  puzzle();

  function puzzle() {
    const answer = targets[step];
    const sum = readSum(note.sums[step], answer);
    show(
      `<form class="game" autocomplete="off">
      ${progress(step)}
      <h1 id="title" tabindex="-1">A note for you</h1>
      <p class="lead">Solve three little puzzles to open it.</p>
      <label class="equation ${sum.length > 8 ? 'long' : ''}"><span id="problem"></span>
        <input id="answer" type="text" inputmode="numeric" placeholder="?" aria-labelledby="problem" aria-describedby="error" enterkeyhint="done">
      </label>
      <p role="alert" class="error" id="error"></p>
      <button class="button">Check answer ${icon('ok')}</button>
    </form>`,
      step > 0,
    );
    $('#problem').textContent = sum + ' =';
    const input = $('#answer');
    if (step > 0) input.focus({ preventScroll: true });
    $('.game').onsubmit = (event) => {
      event.preventDefault();
      const value = input.value.normalize('NFKC').trim();
      if (!/^\d+$/.test(value) || Number(value) !== Number(answer)) {
        error(input, value ? 'Not quite! Give it another try.' : 'Type your answer first.');
        return;
      }
      pop(700 + step * 105);
      step++;
      if (step < targets.length) puzzle();
      else askNickname();
    };
  }

  function askNickname() {
    const partner = note.to === 'her' ? 'boyfriend' : 'girlfriend';
    const pronoun = note.to === 'her' ? 'him' : 'her';
    show(`<form class="game" autocomplete="off">
      ${progress(3)}
      <h1 id="title" tabindex="-1">Just curious…</h1>
      <p class="lead" id="nickname-question">If you had a ${partner}, what cute little nickname would you give ${pronoun}?</p>
      <div class="field"><input id="nickname" type="text" maxlength="36" placeholder="Babe, Mochi, Sunshine…" aria-labelledby="nickname-question" aria-describedby="error" dir="auto"></div>
      <p class="error" role="alert" id="error"></p>
      <button class="button">${icon('open')} Open my note</button>
    </form>`);
    const input = $('#nickname');
    input.value = nickname;
    $('.game').onsubmit = (event) => {
      event.preventDefault();
      nickname = input.value.trim();
      if (!nickname) return error(input, 'Pick a nickname first, even a silly one!');
      pop();
      confess();
    };
  }

  function confess() {
    show(`<div class="game">
      <p class="message" id="words" dir="auto"></p>
      <p class="message">I’d love to be your <bdi id="sweet"></bdi>.</p>
      <p class="closing">With love, <bdi id="signature"></bdi> ♡</p>
      <h1 class="question" id="title" tabindex="-1">Will you be mine?</h1>
      <div class="choices">
        <button class="button" id="yes">Yes! ♡</button>
        <button class="button secondary" id="no">No, sorry</button>
      </div>
      <div class="links"><button class="link" id="time">I need time</button>
      <i></i><button class="link" id="change">Edit nickname</button></div>
    </div>`);
    $('#words').textContent = note.message;
    $('#sweet').textContent = nickname;
    $('#signature').textContent = note.from;
    $('#yes').onclick = () => {
      hearts();
      reply('yes');
    };
    $('#no').onclick = () => reply('no');
    $('#time').onclick = () => reply('time');
    $('#change').onclick = askNickname;
  }

  function reply(choice) {
    const replies = {
      yes: 'Yes, I’d love to be yours! 💗',
      no: 'My answer is no, but thank you for telling me how you feel.',
      time: 'I need a little time to think about it. Can we talk?',
    };
    pop(choice === 'yes' ? 950 : 570);
    if (note.email || preview) {
      emailReply(choice);
      return;
    }
    show(`<div class="game">
      <h1 id="title" tabindex="-1">Your reply</h1>
      <p class="lead">Send this back to <bdi id="recipient"></bdi> in your chat. You can edit it first.</p>
      <div class="field"><textarea rows="4" aria-label="Your reply" id="response" dir="auto"></textarea></div>
      <button id="share" class="button">${icon('send')} Share reply</button>
      <button id="copy" class="button secondary">${icon('copy-icon')} Copy reply</button>
      <p id="status" class="feedback" role="status"></p>
      <button class="link" id="again">Change my answer</button>
    </div>`);
    $('#recipient').textContent = note.from;
    const response = $('#response');
    response.value =
      'Hey ' +
      note.from +
      '! ' +
      replies[choice] +
      '\nThe nickname I picked was “' +
      nickname +
      '”.';
    const status = $('#status');
    response.oninput = () => (status.textContent = '');
    const share = $('#share');
    const copy = $('#copy');
    const canShare = typeof navigator.share === 'function';
    share.hidden = !canShare;
    copy.classList.toggle('secondary', canShare);
    function ready() {
      if (response.value.trim()) return true;
      status.textContent = 'Write a reply first.';
      response.focus();
      return false;
    }
    share.onclick = async () => {
      if (!ready()) return;
      status.textContent = '';
      try {
        await navigator.share({ text: response.value.trim() });
      } catch (err) {
        if (err.name !== 'AbortError') status.textContent = 'Try copying your reply instead.';
      }
    };
    copy.onclick = async () => {
      if (!ready()) return;
      const copied = await copyText(response.value.trim(), response);
      status.textContent = copied
        ? 'Copied! Paste it into your chat.'
        : 'Select and copy the text above, then paste it into your chat.';
    };
    $('#again').onclick = confess;
  }

  function emailReply(choice) {
    const label = { yes: 'Yes', no: 'No', time: 'I need time' }[choice];
    show(`<div class="game">
      <h1 id="title" tabindex="-1">Your reply</h1>
      <p class="lead">Your answer to <bdi id="recipient"></bdi> is <strong id="decision"></strong>.</p>
      <label class="label" for="response">Add a little note (optional)</label>
      <textarea id="response" rows="3" dir="auto" maxlength="480"></textarea>
      <p class="fine" id="sending-info"></p>
      <button class="button" id="send-reply">${icon('send')} ${preview ? 'Preview reply' : 'Send answer'}</button>
      <p id="status" class="feedback" role="status"></p>
      <button class="link" id="again">Change my answer</button>
      <div id="fallback" hidden>
        <textarea id="backup-text" readonly aria-label="Copyable reply" rows="3"></textarea>
        <button class="link" id="copy">${icon('copy-icon')} Copy reply</button>
      </div>
    </div>`);
    $('#recipient').textContent = note.from;
    $('#decision').textContent = label;
    $('#response').value = 'The nickname I picked was “' + nickname + '”.';
    $('#sending-info').textContent = preview
      ? 'Preview only. No email will be sent.'
      : 'FormSubmit will email your answer and the text above to the sender. It keeps submissions for 30 days.';
    const send = $('#send-reply');
    const again = $('#again');
    const response = $('#response');
    const status = $('#status');
    again.onclick = confess;
    send.onclick = async () => {
      if (send.disabled) return;
      send.disabled = again.disabled = response.readOnly = true;
      const message = response.value.trim();
      $('#fallback').hidden = true;
      status.textContent = 'Sending your answer…';
      try {
        if (!preview) {
          await postEmail(note.email, {
            _subject: 'Dear You · Your answer is ' + label,
            Answer: label,
            ...(message ? { message } : {}),
          });
        }
        if (!send.isConnected) return;
        show(`<div class="game">
          <h1 id="title" tabindex="-1">${preview ? 'Preview complete' : 'Reply submitted'}</h1>
          <p class="lead" id="result" role="status"></p>
        </div>`);
        $('#result').textContent = preview
          ? 'No email was sent. Go back to the editor to share your note.'
          : 'FormSubmit accepted your answer for ' + note.from + '. Thank you for being honest. ♡';
        pop(820);
      } catch (err) {
        if (!send.isConnected) return;
        send.disabled = again.disabled = response.readOnly = false;
        status.textContent =
          err.message === 'Activation needed'
            ? 'The sender still needs to activate their email. You can copy your reply instead.'
            : 'We couldn’t confirm sending. Try again or copy your reply into your chat.';
        $('#fallback').hidden = false;
        const backup = $('#backup-text');
        response.oninput = () => {
          backup.value = label + '\n' + response.value.trim();
        };
        response.oninput();
        $('#copy').onclick = async () => {
          status.textContent = (await copyText(backup.value, backup))
            ? 'Copied! Paste your reply in your chat.'
            : 'Copy the selected text into your chat.';
        };
      }
    };
  }
}

const envelope = JSON.parse($('#payload').textContent);
if (envelope) play(envelope);
