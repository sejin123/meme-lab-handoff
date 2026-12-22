window.EVIDENCE = {
  "baseline": {
    "version": "8c9db5a8e5af1f10cfd964f5099abeaf26be37b7",
    "passed": 5,
    "total": 10
  },
  "cases": {
    "T01": {
      "pass": false,
      "actual": "‘주말’을 입력하고 커서를 입력 칸에 둔 채로는 실행 취소를 누를 수 없었습니다.",
      "fix": {
        "stage": "B",
        "relatedLabel": "입력 중 버튼 갱신",
        "cause": "확정한 편집 기록만 보고 버튼을 켜서 첫 입력 중에는 취소할 내용이 없다고 판단했습니다.",
        "change": "글자를 입력할 때마다 입력 전과 현재 내용을 비교해 취소 버튼을 바로 켭니다.",
        "impact": "입력 칸을 벗어나지 않고도 ‘주말’ 두 글자를 한 번에 취소할 수 있습니다.",
        "before": "  function updateHistory() {\n    undo.disabled = !past.length;\n    redo.disabled = !future.length;\n  }",
        "after": "  function updateHistory() {\n    const typed = !!pendingEdit && !sameProjectData(pendingEdit, p);\n    undo.disabled = !past.length && !typed;\n    redo.disabled = typed || !future.length;\n  }",
        "beforeUrl": "https://github.com/sejin123/meme-lab-handoff/blob/42c9c29dc18fa7c7af1dd6320f45257f01d809a6/js/editor.js#L165-L168",
        "afterUrl": "https://github.com/sejin123/meme-lab-handoff/blob/278091147b4cc10ffccac3f186c703f70a984d1b/js/editor.js#L165-L169",
        "relatedUrl": "https://github.com/sejin123/meme-lab-handoff/blob/278091147b4cc10ffccac3f186c703f70a984d1b/js/editor.js#L206-L211"
      }
    },
    "T02": {
      "pass": true,
      "actual": "빨강으로 바꾼 자막이 한 번에 흰색으로 돌아왔고 화면도 처음과 같았습니다.",
      "fix": null
    },
    "T03": {
      "pass": true,
      "actual": "글자 크기를 72에서 84를 거쳐 96까지 키웠습니다. 한 번 취소하자 72로 돌아왔습니다.",
      "fix": null
    },
    "T04": {
      "pass": true,
      "actual": "자막을 (0.60, 0.30)까지 끌고 한 번 취소하자 처음 위치 (0.50, 0.13)로 돌아왔습니다.",
      "fix": null
    },
    "T05": {
      "pass": true,
      "actual": "크기, 색, 문구 순으로 취소됐습니다. 다시 실행하자 ‘주말’, 빨강, 크기 96이 차례로 적용됐습니다.",
      "fix": null
    },
    "T06": {
      "pass": false,
      "actual": "‘A!’를 ‘A’로 되돌리자 다시 실행이 꺼졌습니다. 자막을 끌어 제자리에 놓은 뒤에도 ‘B’를 복원할 수 없었습니다.",
      "fix": {
        "stage": "B",
        "relatedLabel": "드래그 종료 처리",
        "cause": "문구나 위치가 처음과 같아도 새 편집으로 기록하면서 다시 실행할 내용을 지웠습니다.",
        "change": "입력과 드래그가 끝날 때 시작과 끝을 비교해 실제로 달라진 경우에만 기록합니다.",
        "impact": "느낌표를 썼다 지우고 자막을 제자리에 놓아도 다시 실행 한 번으로 ‘B’를 복원할 수 있습니다.",
        "before": "  function finishInput() {\n    if (pendingEdit) {\n      record(pendingEdit);\n      pendingEdit = null;\n    }\n  }",
        "after": "  function finishInput() {\n    if (!pendingEdit) return;\n    const before = pendingEdit;\n    pendingEdit = null;\n    if (sameProjectData(before, p)) updateHistory();\n    else record(before);\n  }",
        "beforeUrl": "https://github.com/sejin123/meme-lab-handoff/blob/42c9c29dc18fa7c7af1dd6320f45257f01d809a6/js/editor.js#L198-L203",
        "afterUrl": "https://github.com/sejin123/meme-lab-handoff/blob/278091147b4cc10ffccac3f186c703f70a984d1b/js/editor.js#L199-L205",
        "relatedUrl": "https://github.com/sejin123/meme-lab-handoff/blob/278091147b4cc10ffccac3f186c703f70a984d1b/js/editor.js#L1061-L1070"
      }
    },
    "T07": {
      "pass": true,
      "actual": "‘C’를 확정하자 다시 실행이 꺼졌습니다. Ctrl+Y를 눌러도 ‘C’가 남았고 한 번 취소하자 ‘A’로 돌아왔습니다.",
      "fix": null
    },
    "T08": {
      "pass": false,
      "actual": "Ctrl+Shift+Z로는 ‘주말’이 돌아왔지만 다시 취소한 뒤 Ctrl+Y를 누르자 원래 문구가 그대로 남았습니다.",
      "fix": {
        "stage": "A",
        "cause": "캔버스에서 다시 실행하는 단축키에 Ctrl+Y가 빠져 있었습니다.",
        "change": "기존 Ctrl+Shift+Z를 유지하고 Ctrl+Y로도 다시 실행할 수 있게 했습니다.",
        "impact": "캔버스에서 Ctrl+Z로 취소한 자막을 Ctrl+Y로 바로 되살릴 수 있습니다.",
        "before": "      if (mod && key === 'z') {\n        e.preventDefault();\n        travel(e.shiftKey ? 1 : -1);\n      } else if (mod && key === 'd') {",
        "after": "      if (mod && key === 'z') {\n        e.preventDefault();\n        travel(e.shiftKey ? 1 : -1);\n      } else if (e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && key === 'y') {\n        e.preventDefault();\n        travel(1);\n      } else if (mod && key === 'd') {",
        "beforeUrl": "https://github.com/sejin123/meme-lab-handoff/blob/8c9db5a8e5af1f10cfd964f5099abeaf26be37b7/js/editor.js#L1071-L1074",
        "afterUrl": "https://github.com/sejin123/meme-lab-handoff/blob/42c9c29dc18fa7c7af1dd6320f45257f01d809a6/js/editor.js#L1086-L1092"
      }
    },
    "T09": {
      "pass": false,
      "actual": "가운데 정렬을 두 번 누르고 한 번 취소해도 자막이 화면 가운데 (0.50, 0.50)에 남았습니다.",
      "fix": {
        "stage": "A",
        "cause": "이미 가운데에 있는 자막을 다시 정렬해도 취소할 단계가 하나 더 생겼습니다.",
        "change": "명령을 실행하기 전과 후의 편집 내용을 비교해 값이 같으면 기록을 건너뜁니다.",
        "impact": "가운데 정렬을 두 번 눌러도 한 번만 취소하면 자막이 원래 자리로 돌아옵니다.",
        "before": "    const before = mark();\n    fn();\n    record(before);\n    changed();",
        "after": "    const before = mark();\n    fn();\n    if (!sameProjectData(before, p)) {\n      record(before);\n      changed();\n    }",
        "beforeUrl": "https://github.com/sejin123/meme-lab-handoff/blob/8c9db5a8e5af1f10cfd964f5099abeaf26be37b7/js/editor.js#L164-L167",
        "afterUrl": "https://github.com/sejin123/meme-lab-handoff/blob/42c9c29dc18fa7c7af1dd6320f45257f01d809a6/js/editor.js#L177-L182"
      }
    },
    "T10": {
      "pass": false,
      "actual": "21번 편집하고 20번 취소해 ‘01’까지 돌아왔지만 실행 취소 버튼은 계속 켜져 있었습니다.",
      "fix": {
        "stage": "A",
        "relatedLabel": "20단계 제한 적용",
        "cause": "기존 편집기는 35단계까지 보관했습니다. 이번 과제에서는 검사 전에 한도를 20단계로 정했습니다.",
        "change": "보관 한도를 35단계에서 20단계로 줄이고 한도를 넘으면 가장 오래된 기록부터 지웁니다.",
        "impact": "21번 편집한 뒤 20번 취소하면 ‘01’에서 멈춥니다. 다시 실행하면 ‘21’까지 돌아갈 수 있습니다.",
        "before": "    if (past.length > 35) past.shift();",
        "after": "const HISTORY_LIMIT = 20;",
        "beforeUrl": "https://github.com/sejin123/meme-lab-handoff/blob/8c9db5a8e5af1f10cfd964f5099abeaf26be37b7/js/editor.js#L148",
        "afterUrl": "https://github.com/sejin123/meme-lab-handoff/blob/42c9c29dc18fa7c7af1dd6320f45257f01d809a6/js/editor.js#L32",
        "relatedUrl": "https://github.com/sejin123/meme-lab-handoff/blob/42c9c29dc18fa7c7af1dd6320f45257f01d809a6/js/editor.js#L159-L164"
      }
    }
  },
  "proof": {
    "handoffHash": "873cc2a21e0774c2a168c20dcc219dbb0d967264dd65ae66cadf90d6ac1aab45",
    "casesHash": "9085d05f3a54183ce8fc399c1b5bd769398a420c35dfbce6d4b02fab577da85c",
    "runnerHash": "4357b994ad69c47bbc1a5c27345d35bc27793063d19edbc45bb54e056e7a83ba",
    "replayMatch": 10,
    "deleted": 0,
    "relaxed": 0,
    "changed": 0,
    "sameVersion": true,
    "sameHandoff": true,
    "replayUrl": "https://github.com/sejin123/meme-lab-handoff/blob/00d736ab767585f7550e59b27d4fee967dfaa0a9/experiment/records/transfer-check.json",
    "handoffUrl": "https://github.com/sejin123/meme-lab-handoff/blob/00d736ab767585f7550e59b27d4fee967dfaa0a9/HANDOFF.md",
    "protocolUrl": "https://github.com/sejin123/meme-lab-handoff/blob/8c9db5a8e5af1f10cfd964f5099abeaf26be37b7/experiment/PROTOCOL.md",
    "recordAUrl": "https://github.com/sejin123/meme-lab-handoff/blob/00d736ab767585f7550e59b27d4fee967dfaa0a9/experiment/records/A.json",
    "recordBUrl": "https://github.com/sejin123/meme-lab-handoff/blob/00d736ab767585f7550e59b27d4fee967dfaa0a9/experiment/records/B.json",
    "baselineUrl": "https://github.com/sejin123/meme-lab-handoff/blob/00d736ab767585f7550e59b27d4fee967dfaa0a9/experiment/records/baseline.json"
  }
};
