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
