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

function theme({ mascot, color, pattern, photo }) {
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
  const hasPhoto = Boolean(photo?.src);
  const background = hasPhoto && photo.layout !== 'frame';
  const framed = hasPhoto && photo.layout !== 'background';
  art.hidden = hasPhoto;
  $('#snapshot').hidden = !framed;
  $('#backdrop').hidden = !background;
  root.dataset.photo = hasPhoto ? photo.layout : 'none';
  for (const img of document.querySelectorAll('#backdrop img, #snapshot img')) {
    if (!hasPhoto || img.parentElement.closest('[hidden]')) {
      img.removeAttribute('src');
      continue;
    }
    if (img.getAttribute('src') !== photo.src) img.src = photo.src;
    const position = photo.x + '% ' + photo.y + '%';
    img.style.objectPosition = img.style.transformOrigin = position;
    img.style.transform = 'scale(' + photo.zoom / 100 + ')';
  }
}
function show(content, focus = true) {
  document.querySelectorAll('.confetti').forEach((particle) => particle.remove());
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
  for (let i = 0; i < 16; i++) {
    const particle = document.createElement('span');
    particle.className = 'confetti';
    particle.setAttribute('aria-hidden', 'true');
    particle.textContent = '♥';
    particle.style.left = (i % 2 === 0 ? 1 : 86) + Math.random() * 10 + '%';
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
      <h1 id="title" class="teaser" tabindex="-1" aria-describedby="hint-520">Wanna know what 520 means?</h1>
      <p id="hint-520">You’ll find out at the end. Pinky promise ♡</p>
      <p class="lead" id="nickname-question">But first… if you had a ${partner}, what cute nickname would you give ${pronoun}?</p>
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
      reply('yes');
      hearts();
    };
    $('#no').onclick = () => reply('no');
    $('#time').onclick = () => reply('time');
    $('#change').onclick = askNickname;
  }

  const endings = {
    yes: {
      title: 'It’s a yes!',
      compose: 'A little happy dance?',
      subject: 'They said yes! ♡',
      sender:
        'You took a deep breath and asked. They said yes! Now comes the fun part. What’s your first date going to be?',
      reader:
        'You just gave someone a very good reason to smile. Pick a day for that first date together. ♡',
      symbol: 'heart',
    },
    no: {
      title: 'A hug for your heart',
      compose: 'A kind, honest no',
      subject: 'They said no. A little hug for you',
      sender:
        'A no can hurt. It took courage to say how you feel. Give yourself time, respect their answer, and remember that you’re still just as lovable.',
      reader:
        'You can care about someone and still say no. Thank you for being clear about how you feel.',
      symbol: 'daisy',
    },
    time: {
      title: 'Give it a little time',
      compose: 'Take your time',
      subject: 'They need a little time',
      sender:
        'You’ve said what’s in your heart. Give them room to think and let them come back to you. In the meantime, go do something you love.',
      reader:
        'You don’t have to know just yet. Take the time you need, then tell them how you feel when you’re ready.',
      symbol: 'post',
    },
  };

  const meaningNote = `<aside id="meaning-520" class="postscript" aria-label="The secret behind 520">
    <strong>520 means “I love you” ♡</strong>
    <p>In Mandarin, 520 (<span lang="zh-Latn">wǔ èr líng</span>) sounds a little like <span lang="zh">我爱你</span> (<span lang="zh-Latn">wǒ ài nǐ</span>).</p>
  </aside>`;

  function finishReply(choice, message, manual = false) {
    const ending = endings[choice];
    show(`<div class="game finale ${choice}">
      <svg class="keepsake" aria-hidden="true"><use href="#${ending.symbol}"/></svg>
      <h1 id="title" tabindex="-1">${preview || choice === 'yes' ? ending.title : choice === 'no' ? 'Thank you for being honest' : 'No rush at all'}</h1>
      ${preview ? '<p class="preview-caption">In the sender’s email</p><blockquote id="their-words" dir="auto"></blockquote>' : ''}
      <p class="lead" id="comfort"></p>
      <p class="postscript" id="meaning-520">P.S. In China, May 20 (5/20) is a day to say <strong>“I love you” ♡</strong></p>
      <p class="fine" id="result" role="status"></p>
      ${preview ? '<button class="button" id="another">Try another answer</button>' : ''}
    </div>`);
    $('#comfort').textContent = preview ? ending.sender : ending.reader;
    $('#result').textContent = preview
      ? 'Preview only. No email was sent.'
      : manual
        ? 'Check your email or chat app to make sure your reply went through.'
        : 'SilentForms accepted your reply for ' + note.from + '.';
    if (preview) {
      $('#their-words').textContent = message || ending.subject;
      $('#another').onclick = confess;
    }
    if (choice === 'yes') hearts();
    pop(choice === 'yes' ? 960 : 520);
  }

  function reply(choice) {
    const replies = {
      yes: 'Yes, I’d love to be yours! Can I start calling you “' + nickname + '” now? 💗',
      no: 'My answer is no, but I’m glad you trusted me enough to ask. I don’t feel the same way, and I wanted to be honest with you.',
      time: 'I need a little time to think about it. Thank you for telling me how you feel. Can we talk again when I’m ready?',
    };
    pop(choice === 'yes' ? 950 : 570);
    if (note.formKey || note.email || preview) {
      emailReply(choice, replies[choice]);
      return;
    }
    show(`<div class="game reply">
      <h1 id="title" tabindex="-1" aria-describedby="meaning-520">${endings[choice].compose}</h1>
      ${meaningNote}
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
      (choice === 'yes' ? '' : '\nThe nickname I picked was “' + nickname + '”.');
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

  function emailReply(choice, defaultText) {
    const label = { yes: 'Yes', no: 'No', time: 'I need time' }[choice];
    const subject = 'Dear You · ' + endings[choice].subject;
    show(`<div class="game reply">
      <h1 id="title" tabindex="-1" aria-describedby="meaning-520">${endings[choice].compose}</h1>
      ${meaningNote}
      <p class="lead">Your answer to <bdi id="recipient"></bdi> is “<strong id="decision"></strong>”.</p>
      <label class="label" for="response">Your message (editable)</label>
      <textarea id="response" rows="4" dir="auto" maxlength="480"></textarea>
      <div class="trap" aria-hidden="true"><input name="sf_extra" tabindex="-1" autocomplete="off"></div>
      <p class="fine" id="sending-info"></p>
      <p id="status" class="feedback" role="status"></p>
      <button class="button" id="send-reply">${icon('send')} ${preview ? 'Preview reply' : 'Send answer'}</button>
      <div id="fallback" hidden>
        <p class="fine" id="manual-info">Open the draft and press Send in your email app. Your email address will be visible to <strong id="destination"></strong>.</p>
        <a class="button" id="open-email" aria-describedby="manual-info">${icon('mail-icon')} Open email app</a>
        <textarea id="backup-text" hidden readonly aria-label="Copyable reply" rows="3"></textarea>
        <div class="links">
          <button class="link" id="copy">${icon('copy-icon')} Copy reply</button>
          <button class="link" id="manual-done" hidden>Done</button>
        </div>
        <p class="feedback" id="copy-status" role="status"></p>
      </div>
      <button class="link" id="again">Change my answer</button>
    </div>`);
    $('#recipient').textContent = note.from;
    $('#decision').textContent = label;
    $('#response').value = defaultText;
    $('#sending-info').textContent = preview
      ? 'Preview only. No email will be sent.'
      : 'SilentForms emails your answer and message to the sender and saves a copy in their dashboard.';
    const send = $('#send-reply');
    const again = $('#again');
    const response = $('#response');
    const status = $('#status');
    const fallback = $('#fallback');
    again.onclick = confess;

    function offerBackup(reason) {
      const open = $('#open-email');
      const backup = $('#backup-text');
      const done = $('#manual-done');
      const feedback = $('#copy-status');
      $('#destination').textContent = note.email || '';
      open.hidden = $('#manual-info').hidden = !note.email;
      status.textContent = reason;
      $('#sending-info').hidden = !note.formKey;
      send.hidden = !note.formKey;
      send.textContent = 'Try sending again';
      fallback.hidden = false;
      function updateDraft() {
        const message = response.value.trim();
        const text = label + (message ? '\n\n' + message : '');
        backup.value = text;
        backup.hidden = done.hidden = true;
        feedback.textContent = '';
        if (note.email) open.href = emailDraft(note.email, subject, text);
      }
      updateDraft();
      response.oninput = updateDraft;
      open.onclick = () => {
        done.hidden = false;
        feedback.textContent = 'If no app opened, copy your reply and send it in your chat.';
      };
      $('#copy').onclick = async () => {
        backup.hidden = false;
        const copied = await copyText(backup.value, backup);
        backup.hidden = copied;
        done.hidden = false;
        feedback.textContent = copied
          ? 'Copied! Paste your reply into your chat.'
          : 'Copy the selected text into your chat.';
      };
      done.onclick = () => finishReply(choice, response.value.trim(), true);
      if (note.formKey) {
        send.focus({ preventScroll: true });
        status.scrollIntoView({ block: 'center' });
      }
    }

    if (!preview && !note.formKey) {
      offerBackup('This older link supports replies by email app or chat. Ask for a new link to reply here.');
      return;
    }

    send.onclick = async () => {
      if (send.disabled) return;
      send.disabled = again.disabled = response.readOnly = true;
      const message = response.value.trim();
      fallback.hidden = true;
      status.textContent = 'Sending your answer…';
      try {
        if (!preview) {
          await postEmail(note.formKey, {
            subject,
            sf_extra: $('[name=sf_extra]').value,
            Answer: label,
            ...(message ? { message } : {}),
            'From Dear You': endings[choice].sender,
          });
        }
        if (!send.isConnected) return;
        finishReply(choice, message);
      } catch (err) {
        if (!send.isConnected) return;
        send.disabled = again.disabled = response.readOnly = false;
        offerBackup(err.message === 'Invalid key'
          ? 'The sender’s inbox is unavailable. Ask for a new link or copy your reply into chat.'
          : err.message === 'Rate limit'
            ? 'Please wait a minute before sending again. Your reply is still here.'
            : 'We couldn’t confirm sending. Your reply is still here.');
      }
    };
  }
}

const envelope = JSON.parse($('#payload').textContent);
if (envelope) play(envelope);
