# DrawLog Desktop

공유가 아니라 성장. 러프부터 완성까지 그림의 변화를 기록하는 개인 그림 일기장의 Windows 데스크톱 앱이다.
DrawLog Personal(웹, Site v17)을 Tauri 2로 옮긴 버전이며, 그림과 기록은 서버가 아니라 이 PC에만 저장된다.

## 데이터 위치

| 내용 | 위치 |
| --- | --- |
| 기록(Project, Version, Daily, 회고 등) | `%APPDATA%\com.watshoimaker.drawlog\stores\*.json` |
| 그림 원본 | `%APPDATA%\com.watshoimaker.drawlog\images\` |

앱의 **백업** 탭에서 위치를 확인하고 바로 열 수 있다. 앱을 지워도 이 폴더는 남는다.

## 웹 버전에서 옮겨오기

1. 웹 DrawLog Personal의 백업 탭에서 `백업 내려받기`로 JSON을 저장한다.
2. 데스크톱 앱의 백업 탭 → `백업 복원`에서 그 JSON을 고른다.

v1~v4 백업 형식을 모두 읽는다.

## 개발

필요한 것: Node.js 22+, Rust(stable), Windows는 WebView2(기본 설치됨)와 Visual Studio C++ Build Tools.

```bash
npm install
npm run tauri dev      # 앱으로 실행
npm run dev            # 브라우저로 UI만 확인 (IndexedDB 개발 모드)
npm run tauri build    # 설치 파일 만들기 (서명 키 필요, 아래 참고)
```

### 서명 키 없이 설치 파일 만들기

`tauri.conf.json`은 자동 업데이트용 서명 파일(`.sig`)을 함께 만들도록 설정돼 있어서, 서명 키가 없으면
설치 파일은 만들어진 뒤 마지막에 `A public key has been found, but no private key` 오류로 끝난다.
로컬에서 설치 파일만 확인할 때는 업데이트 서명 단계를 끄는 설정을 덧붙인다.

```bash
npm run tauri build -- --config src-tauri/tauri.nosign.conf.json
```

이렇게 만든 설치 파일은 업데이트 서명이 없으므로 배포용이 아니다. 배포는 아래 GitHub Actions로 한다.

로컬에서 서명까지 확인하려면 키를 환경 변수로 넣고 빌드한다. (PowerShell)

```powershell
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content -Raw "키 파일 경로"
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
npm run tauri build
```

## 새 버전 배포 (자동 업데이트)

1. `package.json`의 `version`을 올린다. (예: `0.1.0` → `0.1.1`)
2. `CHANGELOG.md`에 변경 내용을 적는다.
3. 커밋한 뒤 같은 버전의 태그를 올린다.

```bash
git commit -am "v0.1.1"
git tag v0.1.1
git push && git push --tags
```

GitHub Actions(`Release`)가 Windows 설치 파일(`.exe`)과 `latest.json`을 Releases에 올린다.
설치된 앱은 시작할 때, 또는 백업 탭의 `업데이트 확인`에서 새 버전을 찾아 설치한다.

### 처음 한 번만: 서명 키 등록

업데이트 파일은 서명된 것만 설치된다. 저장소 Settings → Secrets and variables → Actions에서
`TAURI_SIGNING_PRIVATE_KEY` 시크릿에 개인 키 내용을 넣는다. (키 파일은 저장소에 올리지 않는다.)
공개 키는 `src-tauri/tauri.conf.json`의 `plugins.updater.pubkey`에 들어 있다.

키를 잃어버리면 이미 설치된 앱이 새 업데이트를 받지 못한다. 개인 키 파일은 안전한 곳에 따로 보관한다.

현재 키는 비밀번호 없이 만들어져 있어 `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`는 빈 값이다. 키 내용만 있으면 누구나 업데이트에 서명할 수 있으므로 시크릿 외의 곳에 두지 않는다.

## 검증 현황

| 범위 | 상태 |
| --- | --- |
| 프런트 빌드(`npm run build`), Rust 컴파일, capabilities 권한 이름 검증 | 통과 |
| Linux(WebKitGTK) 디버그 빌드 자동 점검: Project 생성, 그림 업로드, 홈·타임라인·프로젝트 이미지 표시, 재시작 후 유지, 각 탭 열림, 데이터 폴더 표시, v4 백업 복원, 같은 백업 2회 복원 시 파일 중복 없음, 휴지통·영구 삭제 시 파일 삭제, 확인 창 취소 | 통과 |
| 업데이트 서명: 저장소의 공개 키와 개인 키 짝, 빌드 산출물 서명 검증 | 통과 |
| Windows(WebView2) 실제 실행: 위 흐름 전체, 저장 대화상자(백업·그림·진단 정보), 한글 경로 저장, 폴더 열기, NSIS 설치 파일 | **미확인 — Windows에서 확인 필요** |
| 웹 버전 실제 백업(v1~v3) 복원 | **미확인 — 실제 백업 파일로 확인 필요** |
| 업데이트 확인·설치 | **미확인 — 첫 릴리스 후 확인 필요** |

기술 부채와 검토 항목은 `TECHNICAL_DEBT.md`에 있다.
