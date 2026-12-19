# daily-short

매일 새 Short를 만들어 RIU 채널(Stick Man Clips)에 올리는 도구 모음입니다.

- **오전 10시 반쯤 (한국 시간)**: 예약 작업이 새 세션을 열고 `DAILY.md`대로 영상을 만듭니다. Claude가 주제를 고르고, v5까지 다듬고 멈춥니다.
- **오후 3시**: 다른 예약 작업이 `UPLOAD.md`대로 `upload` 브랜치의 영상을 Zapier로 유튜브에 공개로 올립니다.

| 경로 | 내용 |
|---|---|
| `kit/` | Remotion + three.js 프로젝트 (style-short 스킬의 키트에서 출발, MIT) |
| `films/` | 지금까지 만든 영상마다 대본, 두 더미, 회차 기록 |
| `setup.sh` | 새 클라우드 컨테이너 준비 (스킬, Piper 목소리, Python, npm) |
| `upload` 브랜치 | 오늘 올릴 `video.mp4`와 `meta.json` 하나만 (매일 덮어씀) |

목소리는 무료 로컬 음성 Piper ryan(첫 영상과 같은 남성 목소리, 2026-12-19부터), 음악은 코드로 만든 잔잔한 음악, 효과음도 코드로 만듭니다. 유료 서비스는 쓰지 않습니다.
