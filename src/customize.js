function editPuzzles() {
  dialog(
    'Edit puzzles',
    `
    <p>Keep the answers in order. Use +, −, ×, ÷ or parentheses.</p>
    <form id="sums" autocomplete="off">
    ${targets
      .map(
        (value, i) => `
      <div class="sum-row">
        <label for="sum-${i}" class="label">Puzzle ${i + 1}</label>
        <div class="sum-line">
          <input id="sum-${i}" type="text" maxlength="36" spellcheck="false" aria-describedby="hint-${i}">
          <b>= ${value}</b>
        </div>
        <div class="error" id="hint-${i}" aria-live="polite"></div>
      </div>`,
      )
      .join('')}
    <button class="button" id="apply-sums">${icon('ok')} Save puzzles</button>
    <button type="button" class="link" id="reset-sums">Use original puzzles</button>
    </form>`,
  );
  const fields = [...modal.querySelectorAll('.sum-line input')];
  function check() {
    const sums = fields.map((field, i) => {
      const hint = $('#hint-' + i);
      try {
        const sum = readSum(field.value, targets[i]);
        hint.textContent = '';
        field.removeAttribute('aria-invalid');
        return sum;
      } catch (err) {
        field.setAttribute('aria-invalid', 'true');
        hint.textContent = err.message;
        return null;
      }
    });
    $('#apply-sums').disabled = sums.includes(null);
    return sums;
  }
  function fill(sums) {
    fields.forEach((field, i) => {
      field.value = sums[i];
    });
    check();
  }
  fill(draft.sums);
  fields[0].focus();
  $('#reset-sums').onclick = () => fill(originalSums);
  $('#sums').oninput = check;
  $('#sums').onsubmit = (event) => {
    event.preventDefault();
    const sums = check();
    if (sums.includes(null)) return;
    draft.sums = sums;
    modal.close();
    pop();
  };
}

function editTheme() {
  const next = {
    mascot: draft.mascot,
    color: draft.color,
    pattern: draft.pattern,
    photo: draft.photo ? { ...draft.photo } : null,
  };
  const names = { her: 'Bunny', him: 'Bear', mail: 'Love mail', flower: 'Daisy' };
  dialog(
    'Your theme',
    `
    ${photoControls}
    <div class="themes">
      ${Object.entries(names)
        .map(
          ([id, label]) => `
        <button class="design" type="button" data-id="${id}" style="--swatch:${palettes[id]}">
          <span class="mini-art"></span>${label}
        </button>`,
        )
        .join('')}
    </div>
    <div class="color-row">
      <label class="label" for="color">Accent color</label>
      <div class="swatches">
        ${[...Object.values(palettes), '#ffae73']
          .map(
            (value, i) => `
          <button type="button" class="swatch" data-color="${value}" aria-label="${['Pink', 'Blue', 'Lavender', 'Mint', 'Peach'][i]}" style="background:${value}"></button>`,
          )
          .join('')}
        <input type="color" id="color" aria-label="Custom accent color" title="Pick a custom color">
      </div>
    </div>
    <fieldset class="patterns" id="backgrounds"><legend>Background</legend>
      ${patterns.map((pattern, i) => `<button class="pattern" data-pattern="${pattern}">${['Gingham', 'Dots', 'Plain'][i]}</button>`).join('')}
    </fieldset>
    <button class="button" id="apply-theme">${icon('ok')} Save theme</button>
    <button class="link" id="reset-theme">Use original theme</button>`,
  );
  function update() {
    theme(next);
    for (const b of modal.querySelectorAll('[data-id], [data-color], [data-pattern]')) {
      const selected =
        b.dataset.id === next.mascot ||
        b.dataset.color === next.color ||
        b.dataset.pattern === next.pattern;
      b.setAttribute('aria-pressed', String(selected));
    }
    $('#color').value = next.color;
  }
  for (const b of modal.querySelectorAll('[data-id]')) {
    const picture = art.querySelector('[data-for="' + b.dataset.id + '"]').cloneNode(true);
    picture.removeAttribute('hidden');
    b.querySelector('span').append(picture);
    b.onclick = () => {
      next.mascot = b.dataset.id;
      next.color = palettes[next.mascot];
      update();
    };
  }
  for (const b of modal.querySelectorAll('[data-color]')) {
    b.onclick = () => {
      next.color = b.dataset.color;
      update();
    };
  }
  for (const b of modal.querySelectorAll('[data-pattern]')) {
    b.onclick = () => {
      next.pattern = b.dataset.pattern;
      update();
    };
  }
  $('#color').oninput = (event) => {
    next.color = event.target.value;
    update();
  };
  $('#apply-theme').onclick = () => {
    Object.assign(draft, next);
    customStyle = true;
    modal.close();
    pop();
  };
  $('#reset-theme').onclick = () => {
    Object.assign(draft, {
      mascot: draft.to,
      color: palettes[draft.to],
      pattern: 'checks',
      photo: null,
    });
    customStyle = false;
    theme(draft);
    modal.close();
  };
  // Restore the draft before closing so an immediate reopen sees the right photo.
  modal.oncancel = () => theme(draft);
  $('.close').onclick = () => {
    theme(draft);
    modal.close();
  };
  setupPhotoEditor(next, update);
}
