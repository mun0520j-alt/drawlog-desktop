# DrawLog Personal 변경 기록

모든 Sites 저장 버전은 배포 가능 아카이브로 보관하며, 같은 번호의 상세 기록을 `docs/releases/`에 남긴다.

## Site v17 — 2026-09-18

- 비어 있는 브라우저에서 선택할 수 있는 체험 기록 추가
- 개인 작품 대신 비식별 추상 샘플 두 장 사용
- 기존 기록이 있으면 체험 데이터를 추가하지 않으며 체험 기록만 별도 삭제 가능
- Local First 및 개인정보 안내 추가
- 대회 제출 준비를 위한 Feature Freeze 시작

## Site v16 — 2026-09-17

- 휴지통 Project와 Drawing Version 영구 삭제
- Project 영구 삭제 시 연결된 모든 Version 함께 정리
- 백업이 없거나 마지막 백업 후 7일이 지나면 경고
- v1~v4 백업 호환성 자동 검사 추가
- 모바일 휴지통 작업 버튼 배치 보완

### 호환성

- IndexedDB schema v4 유지
- `drawlog-personal-v4` 백업 유지
- 영구 삭제를 선택하기 전까지 기존 데이터 변경 없음

## Site v15 — 2026-09-17

- 월별 그림 수·활동일·완성작·Tag 요약
- 그 달의 첫 그림과 마지막 그림 비교
- 잘한 점·배운 점·다음 달 목표를 직접 작성하는 월간 회고
- `reviews` store와 `drawlog-personal-v4` 백업 추가
- 기존 v1·v2·v3 백업 복원 유지

## Site v14 — 2026-09-17

- Project·Version·메모·Tag 전체 검색
- 작업 단계·Tag·시작일·종료일 복합 필터
- 검색 결과에서 그림 확대와 기록 수정
- 기존 데이터를 읽기만 하므로 데이터 형식 변경 없음

## Site v13 — 2026-09-17

- Project별 이미지 용량과 큰 Drawing Version 목록
- 활성 그림과 휴지통 이미지 용량 분리 표시
- 마지막 백업 시각 기록
- 기존 그림 데이터와 백업 형식 변경 없음

## Site v12 — 2026-09-17

### 추가 및 개선

- PNG·JPG·WebP는 파일당 20MB, GIF는 파일당 30MB로 사이트 업로드 제한
- 파일 선택 즉시 형식·용량을 검사하고 저장 가능 여부 표시
- 선택한 그림만 기기 공유창으로 전송하며 미지원 환경은 이미지 다운로드로 대체
- 브라우저 예상 저장공간 사용률을 초록·주황·빨강 게이지로 표시
- 대용량 원본의 로컬판 사용 안내 추가

### 호환성

- IndexedDB schema v3와 `drawlog-personal-v3` 백업 형식 유지
- 기존 그림과 백업 복원에는 새 업로드 제한을 소급 적용하지 않음
- 이미지 Blob, Project, Version 데이터 구조 변경 없음

## Site v11 — 2026-09-16

### 추가 및 개선

- Home 메인 대표작 영역 복원
- Drawing Version에서 메인 대표작 설정
- Project마다 원하는 Version을 표지 이미지로 설정
- 대표작 이미지 클릭 시 확대 점검

### 호환성

- Version의 선택적 `featured`와 Project의 선택적 `coverVersionId`만 사용
- IndexedDB schema v3와 `drawlog-personal-v3` 백업 형식 유지
- 기존 데이터는 최근 Version을 기본 대표작·표지로 표시

## Site v10 — 2026-09-16

### 개선

- Tag를 한 번 추가한 뒤 Project와 Drawing Version에서 버튼으로 복수 선택
- 기존 기록에 포함된 Tag도 선택 목록에 자동 표시
- 성장 비교 화면의 각 이미지를 클릭해 확대 점검

### 호환성

- IndexedDB schema v3에 `tags` store 추가
- 기존 Project·Version의 `tags` 배열을 그대로 유지
- `drawlog-personal-v1`, `drawlog-personal-v2` 백업 복원 유지
- 새 백업은 Tag 목록을 포함하는 `drawlog-personal-v3`

## Site v9 — 2026-09-14

### 추가

- 사용자 정의 Collection과 Project 분류
- Project·Drawing Version Tag
- Collection·Tag 필터와 Project 정렬
- Collection·Tag를 포함하는 v2 백업

### 호환성

- IndexedDB schema v2에 `collections` store 추가
- 기존 객체는 미분류와 빈 Tag로 호환
- `drawlog-personal-v1` 백업 복원 유지

## Site v8 — 2026-09-13

### 추가

- 그림 확대 점검 Modal
- 좌우 반전, 흑백, 실루엣, 색상 반전
- 저장 원본을 변경하지 않는 표시 전용 점검

### 호환성

- 데이터와 IndexedDB schema 변경 없음
- 사용자 백업 식별자 `drawlog-personal-v1` 유지

## Site v7 — 2026-09-13

### 추가

- Daily 날짜별 일정 추가, 완료 전환, 삭제
- 그림·메모·완료 일정 기반 출석 인정
- Calendar, Home 활동일, 통계 잔디에 출석 반영

### 호환성

- Daily 객체에 선택적 `schedules` 필드만 추가
- 기존 기록은 빈 일정으로 호환
- IndexedDB schema와 사용자 백업 식별자 유지

## Site v6 — 2026-08-09

### 추가

- Project와 Drawing Version 휴지통 이동
- Settings 휴지통 목록과 복원
- 휴지통 기록을 Home, Projects, Timeline, Calendar, Compare, Statistics에서 제외
- 휴지통 기록과 이미지 Blob을 사용자 JSON 백업에 포함

### 호환성

- 기존 객체에 선택적 `deletedAt` 필드만 추가
- IndexedDB object store와 schema version 변경 없음
- 사용자 백업 식별자 `drawlog-personal-v1` 유지
- v1~v5 기록은 `deletedAt`이 없으므로 모두 활성 기록으로 호환

## Site v5 — 2026-08-09

### 추가

- Project 제목과 설명 편집
- Drawing Version 이름, 작업 단계, 기록 날짜, 작업 메모 편집
- 날짜 변경 후 Calendar, Timeline, 최근 기록, 활동일, 통계 재계산
- 저장·취소가 분리된 접근 가능한 편집 Modal

### 호환성

- 기존 Project와 Version 객체 필드만 갱신
- 이미지 Blob, ID, Project 연결 유지
- IndexedDB schema와 JSON 백업 형식 변경 없음

## Site v4 — 2026-08-09

### 추가

- 월간 Calendar와 이전 달·다음 달·오늘 이동
- 그림 기록과 Daily 메모가 존재하는 날짜 표시
- 선택 날짜의 그림 목록과 Daily 메모 확인·저장
- 월별 활동일 수와 모바일 Calendar 레이아웃

### 호환성

- IndexedDB 이름과 스키마 버전 변경 없음
- `versions.recordedAt`과 `daily.date`를 그대로 사용
- JSON 백업 형식 변경 없음
- 기존 그림과 Daily 메모 변경 없음

## Site v3 — 2026-08-09

### 추가

- 설정 화면에서 현재 Site·IndexedDB·사용자 백업 형식 버전 확인
- Site v1부터 현재 버전까지 업데이트 내역 선택 조회
- 프로젝트 이름, 그림, 메모를 제외한 디버그 진단 JSON 다운로드
- 저장된 Sites 버전을 기준으로 안전하게 롤백할 수 있는 사용자 안내

### 호환성

- IndexedDB 이름과 스키마 버전 변경 없음
- JSON 백업 형식 변경 없음
- 기존 사용자 기록 변경 없음

## Site v2 — 2026-08-09

### 추가

- Sites 저장 버전과 소스 변경 기록을 같은 번호로 관리하는 정책
- 현재 버전, IndexedDB 스키마, 사용자 백업 형식을 기록하는 `site-version.json`
- 버전 기록 누락과 번호 불일치를 빌드 전에 확인하는 검사 스크립트

### 호환성

- 사용자 화면과 기능 변경 없음
- IndexedDB 이름 `drawlog-personal` 유지
- IndexedDB 스키마 버전 `1` 유지
- JSON 백업 형식 `drawlog-personal-v1` 유지
- 기존 프로젝트, 그림 버전, 이미지 Blob, Daily Record 변경 없음

## Site v1 — 2026-08-09

### 최초 구현

- 프로젝트 생성 및 삭제
- 그림 버전 업로드와 단계·날짜·버전명·메모 기록
- 홈, Timeline, Daily Record, 성장 비교, 통계
- IndexedDB 기반 기기 로컬 저장
- JSON 백업 및 복원
