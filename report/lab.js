(() => {
  const root = document.getElementById('version-lab');
  if (!root) return;
  // The build adds the three verified editors alongside the report. Source
  // previews and file: copies use the actual initial canvas capture instead.
  const built = false;
  const live = built && /^https?:$/.test(location.protocol);
  const publicBase = 'https://sejin123.github.io/meme-lab-handoff/';
  const versions = [
    ['baseline', '개선 전', '8c9db5a', '최대 35단계 · Ctrl+Shift+Z로 복원'],
    ['a', 'A 단계', '42c9c29', '최근 20단계 · Ctrl+Y 추가'],
    ['b', 'B 단계', '2780911', '입력 중 취소 · 원상 복귀 후 다시 실행'],
  ];
  const icons = {
    open: 'M6 18 18 6M7 6h11v11',
    play: 'M6 4v16l14-8Z',
    pause: 'M7 5v14M17 5v14',
    next: 'M5 5v14l11-7ZM20 5v14',
    reset: 'M3 4v6h6M3.5 9.5a9 9 0 1 1 .5 6',
    hand: 'M5 12V6a1.5 1.5 0 0 1 3 0v4-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v8l2-2a1.8 1.8 0 0 1 3 2l-5 6q-1 2-5 2h-1q-6 0-6-10Z',
    check: 'M5 12l5 5L20 7',
  };
  const icon = key => `<svg width="18" height="18" viewBox="0 0 24 24" fill="${key === 'play' ? 'currentColor' : 'none'}"
    stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
  const $ = selector => root.querySelector(selector);
  const link = id => (live ? '../' : publicBase) + 'versions/' + id + '/index.html#editor';
  root.innerHTML = `
    <div class="lab-versions" role="group" aria-label="체험할 편집기 버전">
      ${versions.map(([id, label, commit, change]) => `
        <div class="lab-version">
          <button type="button" data-version="${id}" aria-pressed="${id === 'b'}">
            <span class="lab-revision"><i></i>${label} <code>${commit}</code></span>
            <span class="lab-change">${change}</span>
          </button>
          <a href="${link(id)}" target="_blank" rel="noopener noreferrer" aria-label="${label} 전체 편집기 열기 (새 창)">
            <span>편집기 열기</span>${icon('open')}
          </a>
        </div>`).join('')}
    </div>
    <div class="lab-studio">
      <div class="lab-screen">
        <div class="lab-still"><img src="./lab-still.webp" width="1080" height="1080" alt="기본 밈 캔버스 캡처. 과제 안내를 읽는 고양이와 처음 두 자막"></div>
      </div>
      <div class="lab-player"></div>
    </div>
    <p class="lab-note">${icon('hand')}<span></span></p>`;

  const player = $('.lab-player');
  const note = $('.lab-note span');
  const choices = [...root.querySelectorAll('[data-version]')];
  function fallback(message) {
    clearTimeout(timer);
    $('.lab-screen iframe')?.remove();
    $('.lab-still').hidden = false;
    root.classList.add('lab-static');
    for (const button of choices) {
      button.replaceWith(Object.assign(document.createElement('div'), {
        className: 'lab-label', innerHTML: button.innerHTML,
      }));
    }
    player.innerHTML = `
      <p class="lab-kicker">기본 화면 캡처</p>
      <h3>같은 자막으로 비교해 보세요</h3>
      <ol class="lab-steps">
        <li><b>1</b>‘주말’을 입력하는 동안 실행 취소 버튼을 확인합니다.</li>
        <li><b>2</b>입력을 마친 뒤 캔버스에서 Ctrl+Z와 Ctrl+Y를 누릅니다.</li>
        <li><b>3</b>다시 취소하고, 글자를 붙였다 지운 뒤 다시 실행해 봅니다.</li>
      </ol>
      <a class="lab-primary" href="${publicBase}report/#lab" target="_blank" rel="noopener noreferrer">온라인 시연 보기 ${icon('open')}</a>`;
    note.textContent = message;
  }

  let timer, frame, editor, selected = 'b', scene = 0, step = 0;
  let playing = false, manual = false, ready = false;
  if (!live) {
    fallback('이 사본에서는 기본 캔버스 캡처를 보여 줍니다. 인터넷에 연결한 뒤 위 링크에서 원하는 버전의 전체 편집기를 열 수 있습니다.');
    return;
  }

  // Each iframe has its own document. The real editor's keyboard shortcuts
  // cannot intercept keystrokes in the report. No storage callbacks are wired.
  const find = selector => frame.contentDocument.querySelector(selector);
  const undo = () => find('[aria-label="실행 취소"]');
  const redo = () => find('[aria-label="다시 실행"]');
  const value = () => editor.getProject().elements[0]?.text;
  function type(text, finish = false) {
    const field = find('textarea');
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    if (finish) field.dispatchEvent(new Event('blur'));
  }
  function key(key) {
    find('canvas').dispatchEvent(new KeyboardEvent('keydown', {
      key, ctrlKey: true, bubbles: true, cancelable: true,
    }));
  }
  const scenes = [
    {
      name: '입력 중 취소',
      title: '입력을 마치기 전에 취소할 수 있을까요?',
      actions: [
        ['첫 글자 ‘주’ 입력', () => type('주')],
        ['‘말’까지 이어서 입력', () => type('주말')],
        ['실행 취소 버튼 한 번 누르기', () => undo().click()],
      ],
      result: () => value() === '주말'
        ? '입력 중에는 취소 버튼이 꺼져 있어 ‘주말’이 남았습니다.'
        : '두 글자를 한 번에 취소해 처음 자막으로 돌아왔습니다.',
    },
    {
      name: '단축키',
      title: 'Ctrl+Y로 자막을 복원할 수 있을까요?',
      actions: [
        ['‘주말’ 입력 후 확정', () => type('주말', true)],
        ['Ctrl+Z로 실행 취소', () => key('z')],
        ['Ctrl+Y로 다시 실행', () => key('y')],
      ],
      result: () => value() === '주말'
        ? 'Ctrl+Y를 누르자 ‘주말’이 다시 나타났습니다.'
        : 'Ctrl+Y에 반응하지 않았습니다. Ctrl+Shift+Z로 복원할 수 있습니다.',
    },
    {
      name: '원상 복귀',
      title: '입력값을 되돌려도 다시 실행이 될까요?',
      actions: [
        ['‘A’와 ‘B’를 차례로 확정한 뒤 취소', () => { type('A', true); type('B', true); undo().click(); }],
        ['‘A’ 뒤에 느낌표 붙이기', () => type('A!')],
        ['느낌표를 지워 ‘A’로 복귀', () => type('A', true)],
        ['다시 실행 버튼 한 번 누르기', () => redo().click()],
      ],
      result: () => value() === 'B'
        ? '입력 전후가 같아 다시 실행이 유지됐고 ‘B’가 복원됐습니다.'
        : '입력 전후가 같아도 다시 실행 기록이 사라져 ‘A’가 남았습니다.',
    },
  ];

  function showControls() {
    player.innerHTML = `
      <div class="lab-modes" role="group" aria-label="시연할 동작">
        ${scenes.map((s, n) => `<button type="button" data-scene="${n}" aria-pressed="${n === scene}">${s.name}</button>`).join('')}
      </div>
      <h3>${scenes[scene].title}</h3>
      <ol class="lab-steps">${scenes[scene].actions.map(([label], n) => `<li><b>${n + 1}</b>${label}</li>`).join('')}</ol>
      <p class="lab-status" role="status"></p>
      <div class="lab-actions">
        <button type="button" class="lab-primary" data-play></button>
        <button type="button" data-next>${icon('next')} 한 단계씩</button>
        <button type="button" data-reset aria-label="편집기와 시연 초기화" title="처음으로">${icon('reset')}</button>
      </div>`;
    note.textContent = '자막을 직접 바꾸거나 끌어 보세요. 이 시연은 검사 기록과 별개로 실행되며, 버전·동작을 바꾸거나 시연을 시작하면 예시가 초기화됩니다.';
    refresh();
  }

  function refresh() {
    const done = step === scenes[scene].actions.length;
    const replay = done || manual;
    const play = $('[data-play]');
    play.innerHTML = playing ? icon('pause') + ' 일시 정지'
      : replay ? icon('reset') + ' 다시 시연' : icon('play') + (step ? ' 이어 보기' : ' 자동 시연');
    play.disabled = !ready;
    $('[data-next]').disabled = !ready || playing || replay;
    $('[data-reset]').disabled = !ready;
    player.querySelectorAll('.lab-steps li').forEach((row, n) => {
      row.classList.toggle('lab-done', n < step && !manual);
      row.firstChild.innerHTML = n < step && !manual ? icon('check') : n + 1;
    });
    const message = $('.lab-status');
    message.classList.toggle('lab-result', done && !manual);
    message.textContent = !ready ? '편집기를 준비하고 있습니다.'
      : manual ? '직접 편집 중입니다. 다시 시연을 누르면 기본 자막으로 돌아갑니다.'
      : done ? scenes[scene].result()
      : !step ? '자동으로 보거나 한 단계씩 진행해 보세요.'
      : `${step}단계 · 실행 취소 ${undo().disabled ? '불가' : '가능'}  /  다시 실행 ${redo().disabled ? '불가' : '가능'}`;
  }

  function pause() {
    clearTimeout(timer);
    playing = false;
  }
  function reset() {
    pause();
    step = 0;
    manual = false;
    if (ready) {
      editor?.destroy();
      editor = frame.contentWindow.mountEditor(find('#host'));
      find('.ed-canvas-toolbar').dataset.label = frame.title.replace('미니 ', '');
    }
    refresh();
  }
  function advance() {
    const { actions } = scenes[scene];
    const [, act] = actions[step];
    act();
    ++step;
    if (step === actions.length) pause();
    if (playing) timer = setTimeout(advance, 1450);
    refresh();
  }
  function enterManual(event) {
    if (!event.isTrusted || event.key === 'Tab') return;
    pause();
    manual = true;
    refresh();
  }
  function loadVersion(id) {
    pause();
    selected = id;
    ready = false;
    step = 0;
    manual = false;
    editor?.destroy();
    editor = null;
    frame?.remove();
    choices.forEach(el => el.setAttribute('aria-pressed', el.dataset.version === id));
    $('.lab-still').hidden = false;
    showControls();
    const next = document.createElement('iframe');
    frame = next;
    next.title = versions.find(v => v[0] === id)[1] + ' 미니 편집기';
    next.srcdoc = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
      <link rel="stylesheet" href="../css/style.css"><link rel="stylesheet" href="./lab.css">
      <script type="module">import { mountEditor } from '../versions/${id}/js/editor.js'; window.mountEditor = mountEditor;</script>
      </head><body id="version-lab" class="lab-projection"><div id="host"></div></body></html>`;
    next.onload = () => {
      if (next !== frame) return;
      if (!next.contentWindow.mountEditor) return fallback('편집기를 불러올 수 없어 기본 캔버스 캡처를 표시했습니다.');
      ready = true;
      reset();
      for (const name of ['pointerdown', 'keydown', 'input']) next.contentDocument.addEventListener(name, enterManual, true);
      $('.lab-still').hidden = true;
    };
    $('.lab-screen').append(next);
  }
  root.addEventListener('click', event => {
    const el = event.target.closest('button');
    if (!el) return;
    if (el.dataset.version && el.dataset.version !== selected) loadVersion(el.dataset.version);
    else if (el.hasAttribute('data-scene') && Number(el.dataset.scene) !== scene) {
      scene = Number(el.dataset.scene);
      showControls();
      reset();
      $('[data-scene][aria-pressed="true"]').focus({ preventScroll: true });
    } else if (el.hasAttribute('data-reset')) reset();
    else if (el.hasAttribute('data-next')) advance();
    else if (el.hasAttribute('data-play')) {
      if (playing) pause();
      else {
        if (manual || step === scenes[scene].actions.length) reset();
        playing = true;
        advance();
      }
      refresh();
    }
  });
  loadVersion('b');
})();
