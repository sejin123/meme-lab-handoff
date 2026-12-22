import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// A ZIP or shallow checkout may not contain the earlier commits. These reverse
// edits reconstruct the two small historical differences from the shipped B file.
// Both the Git and ZIP paths must produce exactly the recorded Git blob bytes.
function previousA(b) {
  return b
    .replace(/    const typed = !!pendingEdit.*\n    undo\.disabled.*\n    redo\.disabled.*\n/,
      '    undo.disabled = !past.length;\n    redo.disabled = !future.length;\n')
    .replace(/  function finishInput\(\) \{[^}]*\}/, [
      '  function finishInput() {',
      '    if (pendingEdit) {',
      '      record(pendingEdit);',
      '      pendingEdit = null;',
      '    }',
      '  }',
    ].join('\n'))
    .replace('    changed();\n    updateHistory();\n  }\n  function liveText', '    changed();\n  }\n  function liveText')
    .replace('if (was.moved && !sameProjectData(was.before, p))', 'if (was.moved)');
}
function baseline(a) {
  return a
    .replace('const HISTORY_LIMIT = 20;\n', '')
    .replace(/\/\/ Compare project content.*\nfunction sameProjectData[\s\S]*?\n}\n\n/, '')
    .replace('past.length > HISTORY_LIMIT', 'past.length > 35')
    .replace('    if (!sameProjectData(before, p)) {\n      record(before);\n      changed();\n    }',
      '    record(before);\n    changed();')
    .replace(/ else if \(e\.ctrlKey && .*key === 'y'\) \{[^}]*\}/, '');
}
const snapshots = [
  ['baseline', '개선 전', '8c9db5a8e5af1f10cfd964f5099abeaf26be37b7', 'afc0c98d9d3617a1dfe46a76082173169a979082'],
  ['a', 'A 단계', '42c9c29dc18fa7c7af1dd6320f45257f01d809a6', '8ee1de9b4b1869c0fe9edfc14689c89c7edff9be'],
  ['b', 'B 단계', '278091147b4cc10ffccac3f186c703f70a984d1b', 'bd907ab28d784497a269027548dc9dd97f54e23c'],
];

export async function loadVersions(root) {
  const b = (await readFile(join(root, 'js/editor.js'), 'utf8')).replaceAll('\r\n', '\n');
  const a = previousA(b);
  const archived = { b, a, baseline: baseline(a) };
  return snapshots.map(([id, name, commit, blob]) => {
    let editor;
    try {
      editor = execFileSync('git', ['show', commit + ':js/editor.js'], {
        cwd: root, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true,
      });
    } catch {
      editor = Buffer.from(archived[id]);
    }
    const actual = createHash('sha1').update('blob ' + editor.length + '\0').update(editor).digest('hex');
    if (actual !== blob) throw Error(name + ' 편집기가 기록된 Git 파일과 다릅니다.');
    return { id, name, commit: commit.slice(0, 7), editor };
  });
}
