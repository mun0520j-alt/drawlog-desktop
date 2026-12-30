# DrawLog Desktop 변경 기록

앱 버전은 `package.json`의 `version`을 기준으로 하며, `v0.1.0`처럼 태그를 올리면 GitHub Actions가 Windows 설치 파일과 업데이트 정보를 만든다.

## v0.1.0 — 2026-12-30 (기록 v18)

- DrawLog Personal Site v17을 Tauri 기반 Windows 데스크톱 앱으로 이식
- 그림을 브라우저 IndexedDB 대신 PC의 데이터 폴더에 원본 파일로 저장
  - 기록: `%APPDATA%\com.watshoimaker.drawlog\stores\*.json`
  - 그림: `%APPDATA%\com.watshoimaker.drawlog\images\`
- 업로드 제한을 20MB/30MB에서 200MB로 완화
- 백업 탭에서 데이터 폴더 위치 확인과 폴더 열기
- 백업·진단 정보·그림 파일을 저장 위치를 골라 저장
- GitHub Releases 기반 업데이트 확인, 앱 시작 시 새 버전 알림, 설치 후 자동 재시작
- `drawlog-personal-v1`~`v4` 백업 불러오기 유지, 내보내기는 `drawlog-personal-v4` 유지
- 같은 백업을 다시 불러와도 그림 파일이 중복으로 쌓이지 않도록 정리

이전 웹 버전(Site v1~v17) 기록은 `CHANGELOG-web.md`에 있다.
