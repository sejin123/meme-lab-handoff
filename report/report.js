(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const report = window.REPORT;
  const evidence = window.EVIDENCE;
  if (report?.checks?.length !== 10 || !evidence?.proof ||
      report.checks.some(({id}) => !evidence.cases[id])) {
    $('#load-error').hidden = false;
    return;
  }

  const { proof } = evidence;
  const stages = ['baseline', 'A', 'B'];
  const names = {baseline: '개선 전', A: '초기 작업', B: '후속 작업'};
  const total = report.checks.length;
  const result = (row, stage) => stage === 'baseline' ? evidence.cases[row.id] : row[stage];
  const count = stage => report.checks.filter(row => result(row, stage).pass).length;
  const node = (tag, cls, value) => {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (value != null) element.textContent = value;
    return element;
  };
  const icon = (id, cls = '') => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    svg.setAttribute('class', 'ic ' + cls);
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '#i-' + id);
    svg.append(use);
    return svg;
  };
  const link = (title, url, id) => {
    const a = node('a', 'link', title);
    if (id) a.id = id;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.href = url;
    a.append(icon('out'));
    return a;
  };
  const field = (title, text) => {
    const div = node('div');
    const dd = node('dd');
    dd.append(text);
    div.append(node('dt', '', title), dd);
    return div;
  };
  const source = file => report.sourceUrl + '/blob/main/' + file;
  const badge = stage => node('span', 'badge stage-' + stage.toLowerCase(), stage);

  function trajectory() {
    const container = $('#trajectory');
    for (const [index, stage] of stages.entries()) {
      const passed = count(stage);
      const previous = stages[index - 1];
      const percent = Math.round(passed / total * 100);
      if (previous) container.append(icon('next', 'connector'));
      const step = node('button', 'step stage-' + stage.toLowerCase());
      step.type = 'button';
      step.dataset.filterTarget = ['baseline', 'fail', 'all'][index];
      const title = node('span', 'step-title');
      if (index) title.append(badge(stage));
      else title.append(icon('commit'));
      title.append(names[stage]);
      const number = node('span', 'rate');
      const metric = node('strong', '', percent);
      metric.append(node('small', '', '%'));
      number.append(metric, node('span', 'fraction', passed + ' / ' + total + '개 통과'));
      const graph = node('span', 'segments');
      graph.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < total; i++) {
        const block = node('i', i < passed ? 'filled' : '');
        block.style.setProperty('--delay', (index * 7 + i) * 30 + 'ms');
        graph.append(block);
      }
      const action = ['개선 전 실패 항목 보기', 'A 또는 B에서 실패한 항목 보기', '전체 검사 보기'][index];
      step.title = action;
      step.setAttribute('aria-label', (index ? stage + ' ' : '') + names[stage] + ' 통과율 ' + percent + '%. ' + action);
      step.append(title, number, graph);
      container.append(step);
    }
  }

  function metrics() {
    const duration = stage => {
      const seconds = Math.round(report[stage].seconds);
      return [Math.floor(seconds / 60), '분 ', seconds % 60, '초'];
    };
    for (const [symbol, title, values] of [
      ['clock', '작업 시간', duration],
      ['message', '사용자 요청 수', stage => [report[stage].requests, '회']],
      ['alert', '오류 회차', stage => [report[stage].errorRuns, '회']],
      ['result', '최종 통과 수', stage => [count(stage), ' / ' + total + '개']]
    ]) {
      const row = node('tr');
      const th = node('th');
      th.scope = 'row';
      th.append(icon(symbol), title);
      row.append(th);
      for (const stage of ['A','B']) {
        const cell = node('td', 'stage-' + stage.toLowerCase());
        for (const value of values(stage)) {
          cell.append(typeof value === 'number' ? node('b', '', value) : value);
        }
        row.append(cell);
      }
      $('#metrics').append(row);
    }
    $('#measurement-links').append(
      link('사전 약정', proof.protocolUrl), link('개선 전 검사', proof.baselineUrl),
      link('A 실측 기록', proof.recordAUrl), link('B 실측 기록', proof.recordBUrl)
    );
  }


  function codeChange(fix) {
    const box = node('div', 'fix');
    const h = node('h4');
    h.append(badge(fix.stage), '수정 내역');
    const explanation = node('dl', 'fields');
    explanation.append(field('실패 원인', fix.cause), field('수정 방법', fix.change), field('달라진 점', fix.impact));
    const diff = node('div', 'diff');
    for (const key of ['before', 'after']) {
      const before = key === 'before';
      const side = node('div', key);
      const heading = node('div', 'diff-head');
      heading.append(node('b', '', before ? '수정 전' : '수정 후'), link('js/editor.js', fix[key + 'Url']));
      const code = node('pre');
      for (const line of fix[key].split('\n')) {
        const changed = !fix[before ? 'after' : 'before'].split('\n').includes(line);
        const numbered = node('span', changed ? 'changed' : '');
        const mark = node('i', '', changed ? (before ? '−' : '+') : ' ');
        mark.setAttribute('aria-hidden', 'true');
        numbered.append(mark, node('code', '', line));
        code.append(numbered);
      }
      side.append(heading, code);
      diff.append(side);
    }
    box.append(h, explanation, diff);
    if (fix.relatedUrl) box.append(link(fix.relatedLabel, fix.relatedUrl));
    return box;
  }

  function makeCase(item) {
    const entry = node('details', 'case');
    entry.id = item.id;
    const heading = node('summary', 'case-row');
    const title = node('span', 'test-title');
    title.append(node('code', '', item.id), node('span', '', item.title));
    heading.append(title);
    const body = node('div', 'case-body');
    const form = node('dl', 'fields');
    form.append(field('입력', item.input), field('기대값', item.expected));
    const actual = node('dl', 'actual');
    for (const stage of stages) {
      const outcome = result(item, stage);
      const mark = node('span', 'state ' + (outcome.pass ? 'pass' : 'fail'));
      const label = stage === 'baseline' ? '개선 전' : stage;
      mark.append(node('span', 'sr-only', label + ' '), icon(outcome.pass ? 'check' : 'close'),
        node('span', 'state-label', outcome.pass ? '통과' : '실패'));
      heading.append(mark);
      const value = field(label + ' 실제 결과', outcome.actual);
      value.firstChild.append(mark.cloneNode(true));
      actual.append(value);
    }
    heading.append(icon('chevron', 'chevron'));
    body.append(form, actual);
    const fix = evidence.cases[item.id].fix;
    if (fix) body.append(codeChange(fix));
    entry.append(heading, body);
    $('#cases').append(entry);
    return entry;
  }

  function matrix() {
    const cards = report.checks.map(makeCase);
    const expand = $('#expand');
    const buttons = $$('.filters button');
    const filters = {
      all: () => true,
      pass: row => stages.every(stage => result(row, stage).pass),
      fail: row => !row.A.pass || !row.B.pass,
      baseline: row => !result(row, 'baseline').pass
    };
    const notes = {
      all: '‘실패’는 A나 B에서 실패한 항목입니다. ‘모두 통과’는 개선 전부터 세 버전 모두 통과한 항목입니다.',
      fail: 'A 또는 B에서 실패한 항목입니다. A에서 실패한 T01과 T06은 B에서 모두 통과했습니다.',
      pass: '개선 전부터 A와 B까지 세 버전 모두 통과한 항목입니다.',
      baseline: '개선 전 새 기준을 충족하지 못한 항목입니다. A에서 3개, B에서 2개를 해결했습니다.'
    };
    const visible = () => cards.filter(card => !card.hidden);
    const allOpen = () => visible().every(card => card.open);
    const refresh = () => {
      const open = allOpen();
      expand.textContent = open ? '모두 접기' : '모두 펼치기';
      expand.setAttribute('aria-expanded', String(open));
      expand.append(icon('chevron', 'chevron'));
    };
    function select(filter) {
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
      cards.forEach((card, index) => card.hidden = !filters[filter](report.checks[index]));
      $('#case-count').textContent = notes[filter];
      refresh();
    }
    for (const button of buttons) {
      const key = button.dataset.filter;
      button.querySelector('b').textContent = report.checks.filter(filters[key]).length;
      button.addEventListener('click', () => select(key));
    }
    for (const card of cards) card.addEventListener('toggle', refresh);
    expand.addEventListener('click', () => {
      const open = !allOpen();
      for (const card of visible()) card.open = open;
      refresh();
    });
    for (const step of $$('.step[data-filter-target]')) {
      step.addEventListener('click', () => {
        select(step.dataset.filterTarget);
        const target = $('#checks');
        target.scrollIntoView({ block: 'start' });
        $('.filters [aria-pressed="true"]').focus({preventScroll: true});
      });
    }
    select('all');
    const showTarget = () => {
      const target = cards.find(card => '#' + card.id === location.hash);
      if (target) {
        if (target.hidden) select('all');
        target.open = true;
        target.scrollIntoView({block: 'start'});
      }
    };
    window.addEventListener('hashchange', showTarget);
    showTarget();
    $('#check-links').append(
      link('검사 정의', source('tests/history-cases.json')),
      link('자동 검사 코드', source('tests/history-browser.mjs')),
      link('A 검사 기록', source('experiment/records/A-run-1.json')),
      link('B 검사 기록', source('experiment/records/B-run-1.json'))
    );
  }

  function timeline() {
    const kst = value => new Date(Date.parse(value) + 9 * 3600 * 1000).toISOString();
    $('#timeline-date').textContent = kst(report.A.start).slice(0, 10).replaceAll('-', '.') + ' · 한국 표준시';
    const records = [
      ['두 단계에 같은 요청과 상한 적용', '실제로 바뀐 내용만 최근 20단계까지 기록하고, 연속 조작을 한 번에 취소하도록 요청했습니다. 입력 중 취소와 Ctrl+Y도 포함했습니다. 두 단계 모두 최대 40분과 요청 10회로 제한했습니다.', '사전 약정', proof.protocolUrl],
      ['사전 약정에 따라 첫 검사 후 중단', 'A는 단축키, 같은 정렬의 반복, 기록 한도에 관한 T08·T09·T10을 해결했습니다. 첫 실패 T01과 뒤이은 T06의 재현 방법을 문서에 남겼습니다.', 'A 검사 원문', source('experiment/records/A-run-1.json')],
      ['같은 버전으로 새 세션 시작', '새 폴더에 A 종료 버전을 복제하고 인수인계 문서에 적힌 명령으로 10개를 재실행했습니다. 판정이 모두 같아 해당 버전의 압축 파일과 문서를 B에 건넸습니다.', '재현 결과', proof.replayUrl],
      ['첫 입력 취소와 다시 실행 복원 확인', '입력 중 취소 버튼이 켜졌고, 한 번 누르자 원래 문구로 돌아왔습니다. 입력이나 드래그를 처음 상태로 되돌린 후에도 다시 실행으로 자막 ‘B’가 복원됐습니다.', 'B 검사 원문', source('experiment/records/B-run-1.json')]
    ];
    const buttons = [];
    const panels = [];
    function activate(index) {
      buttons.forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === index));
        panels[i].hidden = i !== index;
      });
    }
    for (const [stage, event, label, description] of [
      ['A', 'start', '작업 시작', '검사 10개와 요청 조건 고정'],
      ['A', 'end', '인수인계', '8개 통과, 두 문제의 재현 절차 기록'],
      ['B', 'start', '새 세션', 'A 종료 버전과 문서로 작업 재개'],
      ['B', 'end', '작업 완료', '네 함수를 수정해 10개 모두 통과']
    ]) {
      const li = node('li', 'stage-' + stage.toLowerCase());
      const index = buttons.length;
      const title = node('button', 'moment');
      title.type = 'button';
      title.append(badge(stage), label, icon('chevron','chevron'));
      title.setAttribute('aria-controls', 'moment-' + index);
      title.addEventListener('click', () => activate(index));
      buttons.push(title);
      const [heading, note, text, url] = records[index];
      const panel = node('div', 'moment-info');
      panel.id = 'moment-' + index;
      const body = node('div');
      body.append(node('b', '', heading), node('p', '', note));
      panel.append(body, link(text, url));
      panels.push(panel);
      $('#milestones').append(panel);
      const time = node('time','',kst(report[stage][event]).slice(11, 23));
      time.dateTime = report[stage][event];
      const id = report[stage][event + 'Version'];
      const commit = link(id.slice(0, 7), report.sourceUrl + '/tree/' + id);
      commit.title = id;
      commit.prepend(icon('commit'));
      li.append(title, time, node('p', '', description), commit);
      if (event === 'end') li.append(node('span', 'precise', report[stage].seconds.toFixed(3) + '초'));
      $('#timeline').append(li);
    }
    activate(1);
    const summary = $('#proof-summary');
    for (const [title, value] of [
      ['인계 버전', proof.sameVersion ? '일치' : '불일치'],
      ['문서 해시', proof.sameHandoff ? '일치' : '불일치'],
      ['재현 판정', proof.replayMatch + ' / ' + total + '건 일치']
    ]) {
      const row = node('p');
      row.append(title, node('b', '', value));
      summary.append(row);
    }
    for (const entry of report.transfer) {
      if (entry.title === '새 폴더 재현') {
        $('#transfer-details').append(field('고정 검사', '검사 삭제 ' + proof.deleted + '건, 기준 완화 ' +
          proof.relaxed + '건, 기대값 변경 ' + proof.changed + '건입니다. 재현 검사는 두 단계의 실측에서 제외했습니다.'));
      } else $('#transfer-details').append(field(entry.title, entry.text));
    }
    for (const [title, code] of [
      ['A 시작', report.A.startVersion], ['A 종료', report.A.endVersion], ['B 시작', report.B.startVersion],
      ['B 종료', report.B.endVersion], ['인수인계 문서', proof.handoffHash], ['검사 정의', proof.casesHash], ['검사 코드', proof.runnerHash]
    ]) $('#hashes dl').append(field(title, node('code', '', code)));
    $('#proof-links').append(
      link('재현 대조 기록', proof.replayUrl),
      link('A 종료 코드', report.codeAUrl, 'code-a'),
      link('B 종료 코드', report.codeBUrl, 'code-b')
    );
    report.handoff.forEach(({title, text}, index) => {
      const item = node('details', 'fold');
      const label = node('summary');
      label.append(node('span', '', '0' + (index + 1)), title, icon('chevron', 'chevron'));
      item.append(label, node('p', '', text));
      item.open = index === 0;
      $('#handoff').append(item);
    });
    $('#handoff-links').append(link('원본 보기', proof.handoffUrl, 'handoff-link'),
      link('보완 문서', report.notesUrl, 'notes-link'));
  }

  function verification() {
    $('#selection').textContent = report.selection + ' 이 기준으로 후속 수정에는 B를 먼저 쓰고 설계와 기록 정리에는 A를 활용하겠습니다.';
    const labels = ['접속 위치', '수행 절차', '통과 표시', '실패 표시'];
    report.verify.forEach((text, i) => $('#method').append(field(labels[i], text)));
    $('#editor').href = location.protocol === 'file:' ? report.publishedEditorUrl : report.editorUrl;
    if (location.protocol === 'file:') {
      const pdf = $('.pdf');
      pdf.href = new URL('report/meme-lab-report.pdf', report.publishedEditorUrl).href;
      pdf.target = '_blank';
      pdf.rel = 'noopener noreferrer';
    }
    $('#resources').append(link('제출문', source('SUBMISSION.md')), link('소스 코드', report.sourceUrl, 'source-link'),
      link('검증 기록', report.sourceUrl + '/tree/main/experiment/records'));
  }

  function printing() {
    let restore;
    window.addEventListener('beforeprint', () => {
      if (restore) return;
      const snapshot = $$('.fold, .case').map(item => ({item, open: item.open, hidden: item.hidden}));
      const editor = $('#editor');
      const previous = editor.href;
      restore = () => {
        for (const {item, open, hidden} of snapshot) Object.assign(item, {open, hidden});
        editor.href = previous;
      };
      for (const {item} of snapshot) Object.assign(item, {open: true, hidden: false});
      editor.href = report.publishedEditorUrl;
    });
    window.addEventListener('afterprint', () => {
      restore?.();
      restore = null;
    });
    $('#print').addEventListener('click', () => window.print());
  }

  function navigation() {
    const links = $$('#sections a');
    const sections = links.map(a => $(a.hash));
    const menu = $('#menu');
    const nav = $('#sections');
    const mast = $('.mast');
    const track = $('.scroll-track');
    function setMenu(open) {
      nav.classList.toggle('open', open);
      menu.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-label', open ? '목차 닫기' : '목차 열기');
      menu.replaceChildren(icon(open ? 'close' : 'menu'));
    }
    menu.addEventListener('click', event => {
      const open = !nav.classList.contains('open');
      setMenu(open);
      if (open && event.detail === 0) links[0].focus();
    });
    document.addEventListener('click', event => {
      if (nav.classList.contains('open') && !event.composedPath().includes(menu)) setMenu(false);
    });
    document.addEventListener('focusin', event => {
      if (nav.classList.contains('open') && !mast.contains(event.target)) setMenu(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && nav.classList.contains('open')) {
        setMenu(false);
        menu.focus();
      }
    });
    const mobile = matchMedia('(max-width: 880px)');
    mobile.addEventListener('change', () => setMenu(false));
    let frame;
    function sync() {
      frame = 0;
      const height = document.documentElement.scrollHeight - innerHeight;
      const progress = height > 0 ? Math.min(1, Math.max(0, scrollY / height)) : 0;
      track.style.transform = 'scaleX(' + progress + ')';
      const current = sections.filter(section => section.getBoundingClientRect().top <= mast.offsetHeight + 64).at(-1);
      const id = scrollY >= height - 2 ? sections.at(-1).id : current?.id;
      for (const link of links) {
        if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    window.addEventListener('scroll', schedule, {passive:true});
    new ResizeObserver(schedule).observe(document.body);
    window.addEventListener('resize', schedule);
    sync();
    const art = $('.art');
    const motion = matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
    art.addEventListener('pointermove', event => {
      if (!motion.matches) return;
      const rect = art.getBoundingClientRect();
      art.style.setProperty('--rx', (0.5 - (event.clientY - rect.top) / rect.height) * 13 + 'deg');
      art.style.setProperty('--ry', ((event.clientX - rect.left) / rect.width - 0.5) * 17 + 'deg');
    });
    art.addEventListener('pointerleave', () => {
      art.style.removeProperty('--rx');
      art.style.removeProperty('--ry');
    });
  }

  trajectory();
  metrics();
  matrix();
  timeline();
  verification();
  printing();
  navigation();
})();
