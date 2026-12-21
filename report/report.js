(() => {
  'use strict';

  const report = window.REPORT;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const sides = ['A', 'B'];
  const labels = { pass: '통과', fail: '실패', pending: '대기' };
  const hasNumber = value => Number.isFinite(value) && value >= 0;
  const make = (tag, className = '', text = null) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };

  if (!report || report.checks?.length !== 10 || report.handoff?.length !== 7 ||
      report.verify?.length !== 4 || sides.some(side => !report[side])) {
    $('#load-error').hidden = false;
    return;
  }

  function timeAt(value) {
    if (!value) return NaN;
    let stamp = value.trim().replace(/\s*KST$/i, '').replace(' ', 'T');
    if (/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(stamp)) stamp += '+09:00';
    return Date.parse(stamp);
  }

  function duration(phase) {
    if (hasNumber(phase.seconds)) return Math.round(phase.seconds);
    const delta = timeAt(phase.end) - timeAt(phase.start);
    return delta >= 0 ? Math.round(delta / 1000) : null;
  }

  function status(result) {
    return result?.pass === true ? 'pass' : result?.pass === false ? 'fail' : 'pending';
  }

  function passed(side) {
    if (report.checks.some(check => status(check[side]) === 'pending')) return null;
    return report.checks.filter(check => check[side].pass).length;
  }

  function stageValue(value, unit, total) {
    const box = make('span', 'value');
    box.append(make('b', '', value), make('span', '', unit));
    if (total) box.append(make('small', '', ' / ' + total));
    return box;
  }

  function clockValue(value) {
    const box = make('span', 'duration');
    if (value >= 60) box.append(stageValue(Math.floor(value / 60), '분'));
    box.append(stageValue(value % 60, '초'));
    return box;
  }

  function plot(value, maximum, segmented) {
    const track = make('span', 'track' + (segmented ? ' segmented' : ''));
    track.setAttribute('aria-hidden', 'true');
    if (!hasNumber(value)) {
      track.classList.add('waiting');
    } else if (segmented) {
      for (let i = 0; i < maximum; i++) track.append(make('i', i < value ? 'filled' : ''));
    } else {
      const bar = make('i', 'filled');
      bar.style.width = Math.min(100, value / maximum * 100) + '%';
      track.append(bar);
    }
    return track;
  }

  function metrics() {
    const errors = Math.max(1, ...sides.flatMap(side => [report[side].runs, report[side].errorRuns]).filter(hasNumber));
    const rows = [
      { name: '작업 시간', read: side => duration(report[side]), format: clockValue, max: 2400 },
      { name: '사용자 요청 수', read: side => report[side].requests, format: n => stageValue(n, '회'), max: 10 },
      { name: '오류 회차', read: side => report[side].errorRuns, format: n => stageValue(n, '회'), max: errors },
      { name: '통과 수', read: passed, format: n => stageValue(n, '개', '10개'), max: 10, segmented: true }
    ];
    for (const row of rows) {
      const tr = make('tr');
      const title = make('th', '', row.name);
      title.scope = 'row';
      tr.append(title);
      for (const side of sides) {
        const value = row.read(side);
        const cell = make('td', side.toLowerCase());
        const line = make('div', 'measure');
        line.append(hasNumber(value) ? row.format(value) : make('span', 'wait', '대기'));
        line.append(plot(value, row.max, row.segmented));
        cell.append(line);
        tr.append(cell);
      }
      $('#metrics').append(tr);
    }
    $('#findings span').textContent = report.summary;
    $('#selection span').textContent = report.selection || '대기';
  }

  function field(label, text, side = '') {
    const block = make('div', side.toLowerCase());
    const heading = make('dt');
    if (side) heading.append(make('span', 'badge', side));
    heading.append(label);
    block.append(heading, make('dd', text ? '' : 'wait', text || '대기'));
    return block;
  }

  function makeCase(item, index) {
    const card = make('details', 'case');
    card.open = index === 0;
    const heading = make('summary');
    heading.append(make('code', '', item.id), make('span', 'title', item.title));
    const statuses = make('span', 'states');
    const body = make('dl', 'results');
    body.append(field('입력', item.input), field('기대값', item.expected));
    for (const side of sides) {
      const result = item[side], state = status(result);
      const tag = make('span', 'state ' + state);
      tag.append(make('b', '', side), make('span', '', labels[state]));
      statuses.append(tag);
      body.append(field('실제 결과', result?.actual, side));
    }
    heading.append(statuses, make('span', 'arrow'));
    card.append(heading, body);
    $('#cases').append(card);
    return card;
  }

  function checks() {
    const cards = report.checks.map(makeCase);
    const expand = $('#expand');
    const filterButtons = $$('.filters button');
    const matches = (index, filter) => filter === 'all' ||
      sides.some(side => status(report.checks[index][side]) === filter);
    const visible = () => cards.filter(card => !card.hidden);
    const allOpen = () => visible().every(card => card.open);
    function setExpand() {
      expand.disabled = visible().length === 0;
      expand.textContent = !expand.disabled && allOpen() ? '모두 접기' : '모두 펼치기';
    }
    function select(filter) {
      filterButtons.forEach(button =>
        button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
      cards.forEach((card, index) => card.hidden = !matches(index, filter));
      const n = visible().length;
      $('#empty').hidden = n > 0;
      $('#empty').textContent = n ? '' : labels[filter] + ' 상태인 검사가 없습니다.';
      $('#case-count').textContent = (labels[filter] || '전체') + ' 검사 ' + n + '개';
      setExpand();
    }
    for (const button of filterButtons) {
      const filter = button.dataset.filter;
      button.querySelector('b').textContent = cards.filter((card, index) => matches(index, filter)).length;
      button.addEventListener('click', () => select(filter));
    }
    cards.forEach(card => card.addEventListener('toggle', setExpand));
    expand.addEventListener('click', () => {
      const open = !allOpen();
      visible().forEach(card => card.open = open);
      setExpand();
    });
    select('all');
    let printState = null;
    window.addEventListener('beforeprint', () => {
      if (printState) return;
      printState = cards.map(({ open, hidden }) => ({ open, hidden }));
      cards.forEach(card => Object.assign(card, { open: true, hidden: false }));
    });
    window.addEventListener('afterprint', () => {
      if (!printState) return;
      cards.forEach((card, index) => Object.assign(card, printState[index]));
      printState = null;
      setExpand();
    });
    $('#print').addEventListener('click', () => window.print());
  }

  function timeline() {
    for (const [side, key, label] of [
      ['A', 'start', '시작'], ['A', 'end', '인수인계'], ['B', 'start', '시작'], ['B', 'end', '완료']
    ]) {
      const row = make('li', side.toLowerCase());
      row.append(make('b', '', side + ' ' + label));
      const raw = report[side][key], stamp = timeAt(raw);
      if (Number.isFinite(stamp)) {
        const time = make('time');
        time.dateTime = new Date(stamp).toISOString();
        const kst = new Date(stamp + 9 * 3600 * 1000).toISOString();
        time.append(make('span', '', kst.slice(0, 10).replaceAll('-', '.')), ' ', kst.slice(11, 23));
        row.append(time);
      } else {
        row.append(make('span', 'wait', raw || '대기'));
      }
      const version = report[side][key + 'Version'];
      const id = make('div', 'version', '버전 ID ');
      id.append(make('code', version ? '' : 'wait', version || '대기'));
      row.append(id);
      if (key === 'end' && hasNumber(report[side].seconds)) {
        row.append(make('div', 'precise', '작업 시간 ' + report[side].seconds.toFixed(3) + '초'));
      }
      $('#timeline').append(row);
    }
    for (const item of report.transfer) $('#transfer-details').append(field(item.title, item.text));
    for (const item of report.handoff) $('#handoff').append(field(item.title, item.text));
  }

  function method() {
    const keys = ['접속 위치', '수행 절차', '통과 표시', '실패 표시'];
    report.verify.forEach((text, index) => $('#method').append(field(keys[index], text)));
    const editor = location.protocol === 'file:' ? report.publishedEditorUrl : report.editorUrl;
    for (const [id, address] of [
      ['#editor', editor], ['#source-link', report.sourceUrl], ['#handoff-link', report.handoffUrl],
      ['#notes-link', report.notesUrl], ['#code-a', report.codeAUrl], ['#code-b', report.codeBUrl]
    ]) {
      if (!address) continue;
      const url = new URL(address, location.href);
      if (['http:', 'https:'].includes(url.protocol)) {
        $(id).href = url.href;
        $(id).hidden = false;
      }
    }
  }

  function navigation() {
    const sections = $$('main section');
    const links = $$('nav a');
    function sync() {
      const active = sections.filter(section => section.getBoundingClientRect().top <= 130).at(-1);
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const id = end ? sections.at(-1).id : active?.id;
      for (const link of links) {
        if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  }

  metrics();
  checks();
  timeline();
  method();
  navigation();
})();
