import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import siteVersion from "./site-version.json";
import { storage, isDesktop, type ImageRef, type StoreName } from "./storage";
import { appVersion, findUpdate, installUpdate, type UpdateInfo } from "./updater";

type Collection = { id: string; name: string; createdAt: string };
type Tag = { id: string; name: string; createdAt: string };
type Project = { id: string; title: string; description: string; createdAt: string; collectionId?: string; coverVersionId?: string; tags?: string[]; deletedAt?: string };
type Version = { id: string; projectId: string; name: string; stage: string; memo: string; recordedAt: string; image: ImageRef; imageName: string; featured?: boolean; tags?: string[]; deletedAt?: string };
type Schedule = { id: string; title: string; completed: boolean };
type Daily = { date: string; note: string; schedules?: Schedule[] };
type MonthlyReview = { month: string; proud: string; learned: string; nextGoal: string; updatedAt: string };
type Tab = "home" | "projects" | "timeline" | "daily" | "compare" | "search" | "review" | "stats" | "settings";
type InspectionMode = "original" | "flip" | "grayscale" | "silhouette" | "invert";

const DB_NAME = "drawlog-desktop";
const DB_VERSION = 4;
const releaseHistory = [
  { version: 18, date: "2026-12-30", title: "데스크톱 앱 전환", changes: ["Tauri 기반 Windows 데스크톱 앱으로 전환", "그림을 PC의 DrawLog 데이터 폴더에 원본 파일로 저장해 브라우저 용량 제한 제거", "GitHub Releases를 통한 앱 안 업데이트 확인과 설치"], compatibility: "drawlog-personal-v1~v4 백업을 그대로 불러오며, 내보내기도 drawlog-personal-v4 형식을 유지" },
  { version: 17, date: "2026-09-18", title: "제출용 체험 흐름", changes: ["빈 브라우저에서 선택형 체험 기록 불러오기", "개인 그림 대신 비식별 추상 샘플 사용", "체험 기록만 따로 삭제하고 Local First 안내 제공"], compatibility: "기존 store와 drawlog-personal-v4 백업 형식을 그대로 사용하며 사용자가 누른 경우에만 체험 기록 생성" },
  { version: 16, date: "2026-09-17", title: "공개 알파 안정화", changes: ["휴지통 기록 영구 삭제와 Project 하위 Version 정리", "백업이 없거나 7일이 지나면 경고", "백업 v1~v4 호환 검증과 모바일 UI 보완"], compatibility: "삭제·안내·QA만 추가하며 schema v4와 drawlog-personal-v4 형식을 유지" },
  { version: 15, date: "2026-09-17", title: "월간 성장 회고", changes: ["월별 그림 수·활동일·완성작·사용 Tag 요약", "그 달의 첫 그림과 마지막 그림을 바로 비교", "잘한 점·배운 점·다음 달 목표를 직접 기록"], compatibility: "reviews store와 drawlog-personal-v4 백업을 추가하며 v1~v3 백업 복원을 유지" },
  { version: 14, date: "2026-09-17", title: "전체 기록 검색", changes: ["Project·Version·메모·Tag를 한 번에 검색", "작업 단계·기간·Tag 복합 필터", "검색 결과에서 그림 확대와 Project 정보 확인"], compatibility: "검색은 기존 데이터를 읽기만 하며 데이터 구조 변경 없음" },
  { version: 13, date: "2026-09-17", title: "저장공간 관리", changes: ["Project별 이미지 용량과 전체 사용량 확인", "용량이 큰 Drawing Version 순으로 확인", "휴지통 용량과 마지막 백업 시각 표시"], compatibility: "계산·표시 기능과 기기별 백업 시각만 추가하며 기존 기록 변경 없음" },
  { version: 12, date: "2026-09-17", title: "안전한 이미지 기록과 공유", changes: ["PNG·JPG·WebP는 20MB, GIF는 30MB까지 업로드", "선택한 그림만 기기 공유창으로 보내고 미지원 환경에서는 이미지로 저장", "저장공간 사용률을 초록·주황·빨강 게이지로 확인"], compatibility: "공유·업로드 정책·표시 UI만 추가하며 IndexedDB schema v3와 drawlog-personal-v3 백업 형식을 유지" },
  { version: 11, date: "2026-09-16", title: "대표작과 Project 표지", changes: ["Home에 선택한 메인 대표작을 크게 표시", "Drawing Version을 메인 대표작으로 설정", "Project별 표지 Version을 직접 선택"], compatibility: "Version.featured와 Project.coverVersionId 선택 필드만 추가해 IndexedDB schema와 v3 백업 형식을 유지" },
  { version: 10, date: "2026-09-16", title: "Tag 선택과 비교 확대", changes: ["Tag를 한 번 등록한 뒤 Project와 Drawing Version에서 버튼으로 복수 선택", "기존 기록의 Tag도 선택 목록에 자동 포함", "성장 비교의 각 이미지를 클릭해 확대 점검"], compatibility: "tags store만 추가하며 기존 Project·Version의 tags 배열과 v1·v2 백업을 계속 지원" },
  { version: 9, date: "2026-09-14", title: "Collection과 Tag 정리", changes: ["사용자가 Collection을 만들고 Project를 분류", "Project와 Drawing Version에 여러 Tag 기록", "Collection·Tag 필터와 최근·오래된·이름·Version 수 정렬"], compatibility: "기존 Project는 미분류, 기존 Tag는 빈 목록으로 읽으며 v1 백업도 계속 복원" },
  { version: 8, date: "2026-09-13", title: "그림 점검 도구", changes: ["그림을 크게 열어 원본과 좌우 반전을 즉시 비교", "흑백·실루엣·색상 반전으로 형태와 명암을 점검", "점검 효과는 화면에만 적용하고 원본 이미지는 변경하지 않음"], compatibility: "이미지 Blob과 기록을 수정하지 않는 표시 전용 기능" },
  { version: 7, date: "2026-09-13", title: "Daily 일정과 출석", changes: ["Daily 메모 안에서 날짜별 일정 추가", "일정 완료·미완료 전환과 삭제", "그림·메모·완료 일정 중 하나가 있으면 활동일로 인정"], compatibility: "Daily 객체에 선택적 schedules 배열만 추가하며 기존 기록은 빈 일정으로 호환" },
  { version: 6, date: "2026-08-09", title: "휴지통과 안전한 복원", changes: ["Project와 Drawing Version을 즉시 삭제하지 않고 휴지통으로 이동", "설정에서 휴지통 기록 확인과 복원", "휴지통 기록을 일반 화면·Calendar·통계에서 제외하고 백업에는 보존"], compatibility: "선택적 deletedAt 필드만 추가하며 IndexedDB schema와 백업 식별자 유지" },
  { version: 5, date: "2026-08-09", title: "Project와 Drawing Version 편집", changes: ["Project 제목과 설명 수정", "Version 이름·작업 단계·기록 날짜·메모 수정", "날짜 변경을 Calendar·Timeline·통계에 즉시 반영"], compatibility: "기존 객체 필드만 갱신해 IndexedDB와 백업 형식 변경 없음" },
  { version: 4, date: "2026-08-09", title: "Calendar와 날짜별 기록 탐색", changes: ["월간 Calendar와 이전·다음 달·오늘 이동", "그림과 Daily 메모가 있는 날짜 상태 표시", "선택한 날짜의 그림·메모 확인과 메모 저장"], compatibility: "기존 recordedAt과 daily.date를 사용해 데이터 형식 변경 없음" },
  { version: 3, date: "2026-08-09", title: "사이트 내 업데이트 확인", changes: ["설정에서 현재 앱·저장소·백업 형식 버전 확인", "과거 Site 버전별 업데이트 내역 조회", "개인 기록을 제외한 디버그 진단 JSON 내려받기"], compatibility: "IndexedDB와 사용자 백업 형식 변경 없음" },
  { version: 2, date: "2026-08-09", title: "버전 백업과 변경 기록 도입", changes: ["Sites 저장 버전별 실행 가능 소스 아카이브 보관", "버전 manifest와 변경 기록 검사 추가"], compatibility: "IndexedDB와 사용자 백업 형식 변경 없음" },
  { version: 1, date: "2026-08-09", title: "DrawLog Personal 최초 구현", changes: ["프로젝트와 그림 버전 기록", "Timeline, Daily Record, 성장 비교, 통계", "IndexedDB 저장과 JSON 백업·복원"], compatibility: "최초 데이터 형식" },
];
const stages = ["아이디어", "크로키", "러프", "2차 러프", "선화", "밑색", "명암", "채색", "완성"];
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const STANDARD_IMAGE_LIMIT = 200 * 1024 * 1024;
const GIF_IMAGE_LIMIT = 200 * 1024 * 1024;

const all = <T,>(store: string) => storage.all<T>(store as StoreName);
const put = <T,>(store: string, value: T) => storage.put<T>(store as StoreName, value);
const remove = (store: string, key: string) => storage.remove(store as StoreName, key);

const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
const today = () => new Date().toISOString().slice(0, 10);
const prettyDate = (value: string) => new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric" }).format(new Date(`${value}T12:00:00`));
const monthTitle = (value: string) => { const [year, month] = value.split("-").map(Number); return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long" }).format(new Date(year, month - 1, 1)); };
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const shiftMonth = (value: string, amount: number) => { const [year, month] = value.split("-").map(Number); const next = new Date(year, month - 1 + amount, 1); return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`; };
const calendarDates = (value: string) => { const [year, month] = value.split("-").map(Number); const first = new Date(year, month - 1, 1); const start = new Date(year, month - 1, 1 - first.getDay()); return Array.from({ length: 42 }, (_, index) => { const date = new Date(start); date.setDate(start.getDate() + index); return dateKey(date); }); };
const blobToDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); });
const dataUrlToBlob = async (url: string) => await (await fetch(url)).blob();
const parseTags = (value: FormDataEntryValue | null) => [...new Set(String(value || "").split(",").map(tag => tag.trim()).filter(Boolean))];
const formatBytes = (bytes?: number) => {
  if (bytes === undefined) return "확인 불가";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
};
const validateImageFile = (file: File) => {
  if (!IMAGE_TYPES.includes(file.type)) return "PNG, JPG, WebP, GIF 파일만 기록할 수 있습니다.";
  const limit = file.type === "image/gif" ? GIF_IMAGE_LIMIT : STANDARD_IMAGE_LIMIT;
  if (file.size > limit) return `${file.type === "image/gif" ? "GIF" : "이미지"}는 ${formatBytes(limit)} 이하만 기록할 수 있습니다.`;
  return "";
};

function ImageView({ blob, alt, className = "" }: { blob: ImageRef; alt: string; className?: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let alive = true; let revoke: (() => void) | undefined;
    storage.imageUrl(blob).then(result => { if (alive) { setSrc(result.url); revoke = result.revoke; } else result.revoke?.(); }).catch(() => undefined);
    return () => { alive = false; revoke?.(); };
  }, [blob.file]);
  return src ? <img src={src} alt={alt} className={className} loading="lazy" /> : <div className={`image-placeholder ${className}`} aria-label={alt} />;
}

export default function DrawLogDesktop() {
  const [tab, setTab] = useState<Tab>("home");
  const [projects, setProjects] = useState<Project[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [trashedProjects, setTrashedProjects] = useState<Project[]>([]);
  const [trashedVersions, setTrashedVersions] = useState<Version[]>([]);
  const [daily, setDaily] = useState<Daily[]>([]);
  const [reviews, setReviews] = useState<MonthlyReview[]>([]);
  const [ready, setReady] = useState(false);
  const [uploadProject, setUploadProject] = useState("");
  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");
  const [toast, setToast] = useState("");
  const [selectedRelease, setSelectedRelease] = useState(siteVersion.siteVersion);
  const [selectedDate, setSelectedDate] = useState(today());
  const [calendarMonth, setCalendarMonth] = useState(today().slice(0, 7));
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editingVersion, setEditingVersion] = useState<Version | null>(null);
  const [inspectingVersion, setInspectingVersion] = useState<Version | null>(null);
  const [inspectionMode, setInspectionMode] = useState<InspectionMode>("original");
  const [projectCollectionFilter, setProjectCollectionFilter] = useState("all");
  const [projectTagFilter, setProjectTagFilter] = useState("all");
  const [projectSort, setProjectSort] = useState("recent");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchStage, setSearchStage] = useState("all");
  const [searchTag, setSearchTag] = useState("all");
  const [searchFrom, setSearchFrom] = useState("");
  const [searchTo, setSearchTo] = useState("");
  const [reviewMonth, setReviewMonth] = useState(today().slice(0, 7));
  const [lastBackupAt, setLastBackupAt] = useState("");
  const [selectedImageStatus, setSelectedImageStatus] = useState<{ message: string; error: boolean } | null>(null);
  const [storageEstimate, setStorageEstimate] = useState<{ usage?: number; quota?: number }>({});
  const [openedAt] = useState(() => Date.now());
  const [dataLocation, setDataLocation] = useState("");
  const [currentAppVersion, setCurrentAppVersion] = useState("");
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateStatus, setUpdateStatus] = useState("");
  const [updateProgress, setUpdateProgress] = useState<number | null>(null);
  const demoIds = { collection: "demo-collection", tag: "demo-tag", project: "demo-project", versions: ["demo-version-1", "demo-version-2"], daily: "2026-09-18" };

  const refreshStorageEstimate = async () => {
    try { setDataLocation(await storage.dataLocation()); } catch { setDataLocation(""); }
    setStorageEstimate({});
  };

  async function checkForUpdate(silent = false) {
    if (!isDesktop()) { if (!silent) setUpdateStatus("업데이트 확인은 데스크톱 앱에서만 할 수 있습니다."); return; }
    try {
      if (!silent) setUpdateStatus("업데이트를 확인하는 중…");
      const found = await findUpdate();
      setUpdateInfo(found);
      if (!silent) setUpdateStatus(found ? `새 버전 v${found.version}을 설치할 수 있습니다.` : "최신 버전을 사용 중입니다.");
    } catch {
      if (!silent) setUpdateStatus("업데이트 서버에 연결하지 못했습니다. 인터넷 연결을 확인해주세요.");
    }
  }

  async function runUpdate() {
    if (!updateInfo) return;
    if (!(await confirm(`v${updateInfo.version}으로 업데이트하고 앱을 다시 시작할까요? 기록은 그대로 유지됩니다.`))) return;
    try { setUpdateStatus("업데이트를 내려받는 중…"); setUpdateProgress(0); await installUpdate(updateInfo, setUpdateProgress); }
    catch { setUpdateProgress(null); setUpdateStatus("업데이트 설치에 실패했습니다. 잠시 후 다시 시도해주세요."); }
  }

  const refresh = async () => {
    const [p, v, d, c, t, r] = await Promise.all([all<Project>("projects"), all<Version>("versions"), all<Daily>("daily"), all<Collection>("collections"), all<Tag>("tags"), all<MonthlyReview>("reviews")]);
    const deletedProjectIds = new Set(p.filter(project => project.deletedAt).map(project => project.id));
    setProjects(p.filter(project => !project.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setTrashedProjects(p.filter(project => project.deletedAt).sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt))));
    setVersions(v.filter(version => !version.deletedAt && !deletedProjectIds.has(version.projectId)).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)));
    setTrashedVersions(v.filter(version => version.deletedAt).sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt))));
    setDaily(d.sort((a, b) => b.date.localeCompare(a.date)));
    setCollections(c.sort((a, b) => a.name.localeCompare(b.name, "ko")));
    setTags(t.sort((a, b) => a.name.localeCompare(b.name, "ko")));
    setReviews(r.sort((a, b) => b.month.localeCompare(a.month)));
    setReady(true);
    await refreshStorageEstimate();
  };
  useEffect(() => {
    let mounted = true;
    Promise.all([all<Project>("projects"), all<Version>("versions"), all<Daily>("daily"), all<Collection>("collections"), all<Tag>("tags"), all<MonthlyReview>("reviews")]).then(([p, v, d, c, t, r]) => {
      if (!mounted) return;
      const deletedProjectIds = new Set(p.filter(project => project.deletedAt).map(project => project.id));
      setProjects(p.filter(project => !project.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setTrashedProjects(p.filter(project => project.deletedAt).sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt))));
      setVersions(v.filter(version => !version.deletedAt && !deletedProjectIds.has(version.projectId)).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)));
      setTrashedVersions(v.filter(version => version.deletedAt).sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt))));
      setDaily(d.sort((a, b) => b.date.localeCompare(a.date)));
      setCollections(c.sort((a, b) => a.name.localeCompare(b.name, "ko")));
      setTags(t.sort((a, b) => a.name.localeCompare(b.name, "ko")));
      setReviews(r.sort((a, b) => b.month.localeCompare(a.month)));
      setReady(true);
      setLastBackupAt(localStorage.getItem("drawlog-last-backup-at") || "");
      refreshStorageEstimate().catch(() => undefined);
    }).catch(() => { if (mounted) { setReady(true); setToast("기록을 불러오지 못했습니다. 데이터 폴더를 확인해주세요."); } });
    appVersion().then(setCurrentAppVersion).catch(() => undefined);
    checkForUpdate(true).catch(() => undefined);
    return () => { mounted = false; };
  }, []);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 2200); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { if (!editingProject && !editingVersion && !inspectingVersion) return; const close = (event: KeyboardEvent) => { if (event.key === "Escape") { setEditingProject(null); setEditingVersion(null); setInspectingVersion(null); } }; document.addEventListener("keydown", close); return () => document.removeEventListener("keydown", close); }, [editingProject, editingVersion, inspectingVersion]);

  const recent = versions.slice(0, 6);
  const featuredVersion = versions.find(version => version.featured) || recent[0];
  const featuredProject = featuredVersion ? projects.find(project => project.id === featuredVersion.projectId) : undefined;
  const activeDays = useMemo(() => new Set(versions.map(v => v.recordedAt).concat(daily.filter(d => d.note.trim() || (d.schedules || []).some(schedule => schedule.completed)).map(d => d.date))), [versions, daily]);
  const selectedA = versions.find(v => v.id === compareA);
  const selectedB = versions.find(v => v.id === compareB);
  const days = useMemo(() => calendarDates(calendarMonth), [calendarMonth]);
  const drawingDays = useMemo(() => new Set(versions.map(version => version.recordedAt)), [versions]);
  const noteDays = useMemo(() => new Set(daily.filter(record => record.note.trim()).map(record => record.date)), [daily]);
  const selectedVersions = versions.filter(version => version.recordedAt === selectedDate);
  const selectedDaily = daily.find(record => record.date === selectedDate);
  const monthActivityCount = useMemo(() => [...activeDays].filter(date => date.startsWith(calendarMonth)).length, [calendarMonth, activeDays]);
  const projectTags = useMemo(() => [...new Set(projects.flatMap(project => project.tags || []))].sort((a, b) => a.localeCompare(b, "ko")), [projects]);
  const availableTags = useMemo(() => [...new Set([...tags.map(tag => tag.name), ...projects.flatMap(project => project.tags || []), ...versions.flatMap(version => version.tags || [])])].sort((a, b) => a.localeCompare(b, "ko")), [tags, projects, versions]);
  const visibleProjects = useMemo(() => projects.filter(project => projectCollectionFilter === "all" || (projectCollectionFilter === "unassigned" ? !project.collectionId : project.collectionId === projectCollectionFilter)).filter(project => projectTagFilter === "all" || (project.tags || []).includes(projectTagFilter)).sort((a, b) => {
    if (projectSort === "name") return a.title.localeCompare(b.title, "ko");
    if (projectSort === "oldest") return a.createdAt.localeCompare(b.createdAt);
    if (projectSort === "versions") return versions.filter(version => version.projectId === b.id).length - versions.filter(version => version.projectId === a.id).length;
    if (projectSort === "collection") return (collections.find(item => item.id === a.collectionId)?.name || "미분류").localeCompare(collections.find(item => item.id === b.collectionId)?.name || "미분류", "ko");
    if (projectSort === "tags") return (a.tags?.[0] || "태그 없음").localeCompare(b.tags?.[0] || "태그 없음", "ko");
    const latest = (project: Project) => versions.find(version => version.projectId === project.id)?.recordedAt || project.createdAt;
    return latest(b).localeCompare(latest(a));
  }), [projects, versions, collections, projectCollectionFilter, projectTagFilter, projectSort]);
  const storagePercent = storageEstimate.quota && storageEstimate.usage !== undefined ? Math.min(100, Math.round(storageEstimate.usage / storageEstimate.quota * 100)) : 0;
  const storageLevel = storagePercent >= 90 ? "danger" : storagePercent >= 70 ? "warning" : "safe";
  const activeImageBytes = versions.reduce((sum, version) => sum + version.image.size, 0);
  const trashImageBytes = trashedVersions.reduce((sum, version) => sum + version.image.size, 0);
  const largeVersions = [...versions].sort((a, b) => b.image.size - a.image.size).slice(0, 8);
  const projectStorage = projects.map(project => ({ project, bytes: versions.filter(version => version.projectId === project.id).reduce((sum, version) => sum + version.image.size, 0) })).sort((a, b) => b.bytes - a.bytes);
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const searchResults = versions.filter(version => {
    const project = projects.find(item => item.id === version.projectId);
    const haystack = [version.name, version.memo, version.stage, ...(version.tags || []), project?.title || "", project?.description || "", ...(project?.tags || [])].join(" ").toLocaleLowerCase();
    return (!normalizedSearch || haystack.includes(normalizedSearch)) && (searchStage === "all" || version.stage === searchStage) && (searchTag === "all" || (version.tags || []).includes(searchTag) || (project?.tags || []).includes(searchTag)) && (!searchFrom || version.recordedAt >= searchFrom) && (!searchTo || version.recordedAt <= searchTo);
  });
  const searchProjects = projects.filter(project => !normalizedSearch || [project.title, project.description, ...(project.tags || [])].join(" ").toLocaleLowerCase().includes(normalizedSearch));
  const monthlyVersions = versions.filter(version => version.recordedAt.startsWith(reviewMonth)).sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  const monthlyActivityDays = new Set([...monthlyVersions.map(version => version.recordedAt), ...daily.filter(record => record.date.startsWith(reviewMonth) && (record.note.trim() || (record.schedules || []).some(schedule => schedule.completed))).map(record => record.date)]).size;
  const monthlyTags = [...new Set(monthlyVersions.flatMap(version => version.tags || []))];
  const currentReview = reviews.find(review => review.month === reviewMonth);
  const backupOverdue = !lastBackupAt || openedAt - new Date(lastBackupAt).getTime() > 7 * 24 * 60 * 60 * 1000;

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    const title = String(data.get("title") || "").trim(); if (!title) return;
    const project: Project = { id: uid(), title, description: String(data.get("description") || "").trim(), collectionId: String(data.get("collectionId") || "") || undefined, tags: parseTags(data.get("tags")), createdAt: new Date().toISOString() };
    await put("projects", project); form.reset(); setUploadProject(project.id); setToast("프로젝트를 만들었습니다."); await refresh();
  }

  async function uploadVersion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const file = data.get("image");
    if (!(file instanceof File) || !file.size || !uploadProject) return;
    const validationError = validateImageFile(file);
    if (validationError) { setSelectedImageStatus({ message: validationError, error: true }); setToast(validationError); return; }
    const remaining = storageEstimate.quota !== undefined && storageEstimate.usage !== undefined ? storageEstimate.quota - storageEstimate.usage : undefined;
    if (remaining !== undefined && remaining < file.size * 1.2) { setToast("저장공간이 부족합니다."); return; }
    const image = await storage.saveImage(file, file.name);
    const version: Version = { id: uid(), projectId: uploadProject, name: String(data.get("name") || file.name.replace(/\.[^.]+$/, "")), stage: String(data.get("stage") || "러프"), memo: String(data.get("memo") || ""), recordedAt: String(data.get("date") || today()), image, imageName: file.name, tags: parseTags(data.get("tags")) };
    await put("versions", version); form.reset(); setSelectedImageStatus(null); setToast("새 그림을 기록했습니다."); await refresh();
  }

  function checkSelectedImage(file?: File) {
    if (!file) { setSelectedImageStatus(null); return; }
    const error = validateImageFile(file);
    setSelectedImageStatus({ message: error || `${file.name} · ${formatBytes(file.size)} · 기록 가능`, error: Boolean(error) });
  }

  async function shareVersion(version: Version) {
    const project = projects.find(item => item.id === version.projectId);
    const extension = version.imageName.match(/\.[^.]+$/)?.[0] || (version.image.type === "image/png" ? ".png" : ".jpg");
    const safeName = `${project?.title || "DrawLog"}-${version.name}`.replace(/[\\/:*?"<>|]/g, "-");
    try {
      const blob = await storage.readImage(version.image);
      const saved = await storage.saveAs(blob, `${safeName}${extension}`, "이미지", [extension.slice(1)]);
      if (saved) setToast("그림 파일을 저장했습니다.");
    } catch { setToast("그림 파일을 저장하지 못했습니다."); }
  }

  async function saveDaily(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); const date = String(data.get("date") || today()); const current = daily.find(entry => entry.date === date); const entry: Daily = { date, note: String(data.get("note") || ""), schedules: current?.schedules || [] };
    await put("daily", entry); setSelectedDate(entry.date); setCalendarMonth(entry.date.slice(0, 7)); setToast("오늘의 기록을 저장했습니다."); await refresh();
  }

  async function createCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const name = String(data.get("collectionName") || "").trim(); if (!name) return;
    if (collections.some(collection => collection.name.toLocaleLowerCase() === name.toLocaleLowerCase())) { setToast("같은 이름의 Collection이 있습니다."); return; }
    await put("collections", { id: uid(), name, createdAt: new Date().toISOString() }); form.reset(); setToast("Collection을 만들었습니다."); await refresh();
  }

  async function createTag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const name = String(data.get("tagName") || "").trim().replace(/^#/, ""); if (!name) return;
    if (availableTags.some(tag => tag.toLocaleLowerCase() === name.toLocaleLowerCase())) { setToast("이미 등록된 Tag입니다."); return; }
    await put("tags", { id: uid(), name, createdAt: new Date().toISOString() }); form.reset(); setToast("Tag를 추가했습니다."); await refresh();
  }

  async function addSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const title = String(data.get("schedule") || "").trim(); if (!title) return;
    const current = daily.find(entry => entry.date === selectedDate) || { date: selectedDate, note: "", schedules: [] };
    await put("daily", { ...current, schedules: [...(current.schedules || []), { id: uid(), title, completed: false }] }); form.reset(); setToast("일정을 추가했습니다."); await refresh();
  }

  async function toggleSchedule(scheduleId: string) {
    const current = daily.find(entry => entry.date === selectedDate); if (!current) return;
    await put("daily", { ...current, schedules: (current.schedules || []).map(schedule => schedule.id === scheduleId ? { ...schedule, completed: !schedule.completed } : schedule) }); await refresh();
  }

  async function removeSchedule(scheduleId: string) {
    const current = daily.find(entry => entry.date === selectedDate); if (!current) return;
    await put("daily", { ...current, schedules: (current.schedules || []).filter(schedule => schedule.id !== scheduleId) }); setToast("일정을 삭제했습니다."); await refresh();
  }

  function inspect(version: Version) { setInspectingVersion(version); setInspectionMode("original"); }

  async function trashProject(project: Project) {
    if (!(await confirm(`‘${project.title}’ Project를 휴지통으로 옮길까요? 그림 기록은 함께 숨겨지며 복원할 수 있습니다.`))) return;
    await put("projects", { ...project, deletedAt: new Date().toISOString() }); setToast("Project를 휴지통으로 옮겼습니다."); await refresh();
  }

  async function trashVersion(version: Version) {
    if (!(await confirm(`‘${version.name}’ Version을 휴지통으로 옮길까요?`))) return;
    await put("versions", { ...version, deletedAt: new Date().toISOString() }); setEditingVersion(null); setToast("Drawing Version을 휴지통으로 옮겼습니다."); await refresh();
  }

  async function restoreProject(project: Project) {
    const next = { ...project }; delete next.deletedAt; await put("projects", next); setToast("Project를 복원했습니다."); await refresh();
  }

  async function restoreVersion(version: Version) {
    const parent = [...projects, ...trashedProjects].find(project => project.id === version.projectId); if (!parent || parent.deletedAt) { setToast("먼저 상위 Project를 복원해주세요."); return; }
    const next = { ...version }; delete next.deletedAt; await put("versions", next); setToast("Drawing Version을 복원했습니다."); await refresh();
  }

  const demoImage = (label: string, accent: string, offset: number): Blob => new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 720"><rect width="960" height="720" fill="#f7f3ec"/><circle cx="${300 + offset}" cy="300" r="170" fill="none" stroke="${accent}" stroke-width="28"/><path d="M120 ${560 - offset} C320 370 590 650 840 190" fill="none" stroke="#292623" stroke-width="22" stroke-linecap="round"/><rect x="${530 - offset}" y="180" width="210" height="290" rx="34" fill="none" stroke="${accent}" stroke-width="18"/><text x="64" y="656" font-family="sans-serif" font-size="34" fill="#6f675f">${label}</text></svg>`], { type: "image/svg+xml" });

  async function loadDemoData() {
    if (projects.length || versions.length || daily.length) { setToast("기존 기록이 있으면 체험 데이터를 추가하지 않습니다."); return; }
    if (!(await confirm("개인 기록과 분리된 체험용 Project와 두 개의 Drawing Version을 추가할까요?"))) return;
    const createdAt = new Date().toISOString();
    await put("collections", { id: demoIds.collection, name: "형태 연습", createdAt });
    await put("tags", { id: demoIds.tag, name: "체험기록", createdAt });
    await put("projects", { id: demoIds.project, title: "선과 형태의 변화", description: "DrawLog의 Project, Version, 비교 흐름을 확인하는 비식별 체험 기록입니다.", createdAt, collectionId: demoIds.collection, coverVersionId: demoIds.versions[1], tags: ["체험기록"] });
    await put("versions", { id: demoIds.versions[0], projectId: demoIds.project, name: "첫 번째 형태", stage: "러프", memo: "큰 형태와 흐름을 먼저 기록했습니다.", recordedAt: "2026-09-11", image: await storage.saveImage(demoImage("FIRST STUDY", "#d76743", 0), "drawlog-demo-first.svg"), imageName: "drawlog-demo-first.svg", tags: ["체험기록"] });
    await put("versions", { id: demoIds.versions[1], projectId: demoIds.project, name: "정리한 형태", stage: "완성", memo: "간격과 곡선을 정리한 뒤 변화 과정을 비교합니다.", recordedAt: "2026-09-18", image: await storage.saveImage(demoImage("REFINED STUDY", "#4f7552", 80), "drawlog-demo-refined.svg"), imageName: "drawlog-demo-refined.svg", featured: true, tags: ["체험기록"] });
    await put("daily", { date: demoIds.daily, note: "형태를 단순화하면서 선의 흐름이 더 잘 보이게 되었다.", schedules: [{ id: "demo-schedule", title: "두 Version 성장 비교하기", completed: true }] });
    setCompareA(demoIds.versions[0]); setCompareB(demoIds.versions[1]); setToast("체험 기록을 불러왔습니다."); await refresh();
  }

  async function removeDemoData() {
    if (!(await confirm("DrawLog 체험 기록만 삭제할까요? 직접 만든 기록에는 영향을 주지 않습니다."))) return;
    const storedDemo = (await all<Version>("versions")).filter(version => demoIds.versions.includes(version.id));
    for (const version of storedDemo) { await remove("versions", version.id); await storage.deleteImage(version.image).catch(() => undefined); }
    await Promise.all([remove("projects", demoIds.project), remove("collections", demoIds.collection), remove("tags", demoIds.tag), remove("daily", demoIds.daily)]);
    setToast("체험 기록을 삭제했습니다."); await refresh();
  }

  async function exportBackup() {
    const [storedProjects, storedVersions, storedDaily, storedCollections, storedTags, storedReviews] = await Promise.all([all<Project>("projects"), all<Version>("versions"), all<Daily>("daily"), all<Collection>("collections"), all<Tag>("tags"), all<MonthlyReview>("reviews")]);
    setToast("백업 파일을 만드는 중…");
    const encoded = [];
    for (const { image, ...version } of storedVersions) encoded.push({ ...version, image: await blobToDataUrl(await storage.readImage(image)) });
    const content = JSON.stringify({ format: "drawlog-personal-v4", exportedAt: new Date().toISOString(), collections: storedCollections, tags: storedTags, projects: storedProjects, versions: encoded, daily: storedDaily, reviews: storedReviews });
    const saved = await storage.saveAs(content, `drawlog-backup-${today()}.json`, "DrawLog 백업", ["json"]);
    if (!saved) { setToast("백업을 취소했습니다."); return; }
    const backedUpAt = new Date().toISOString(); localStorage.setItem("drawlog-last-backup-at", backedUpAt); setLastBackupAt(backedUpAt); setToast("백업 파일을 저장했습니다.");
  }

  async function permanentlyDeleteVersion(version: Version) {
    if (!(await confirm(`‘${version.name}’ Version을 완전히 삭제할까요? 이 작업은 복구할 수 없습니다.`))) return;
    await remove("versions", version.id); await storage.deleteImage(version.image).catch(() => undefined); setToast("Drawing Version을 완전히 삭제했습니다."); await refresh();
  }

  async function permanentlyDeleteProject(project: Project) {
    const storedVersions = await all<Version>("versions");
    const childVersions = storedVersions.filter(version => version.projectId === project.id);
    if (!(await confirm(`‘${project.title}’ Project와 연결된 그림 ${childVersions.length}개를 완전히 삭제할까요? 이 작업은 복구할 수 없습니다.`))) return;
    for (const version of childVersions) { await remove("versions", version.id); await storage.deleteImage(version.image).catch(() => undefined); }
    await remove("projects", project.id); setToast("Project와 연결된 그림을 완전히 삭제했습니다."); await refresh();
  }

  async function importBackup(file: File) {
    const parsed = JSON.parse(await file.text()); if (!["drawlog-personal-v1", "drawlog-personal-v2", "drawlog-personal-v3", "drawlog-personal-v4"].includes(parsed.format)) throw new Error("지원하지 않는 백업입니다.");
    for (const collection of parsed.collections || []) await put("collections", collection);
    for (const tag of parsed.tags || []) await put("tags", tag);
    for (const project of parsed.projects || []) await put("projects", project);
    const existingVersions = new Map((await all<Version>("versions")).map(version => [version.id, version]));
    const incoming = (parsed.versions || []) as (Omit<Version, "image"> & { image: string })[];
    for (const [index, version] of incoming.entries()) {
      setToast(`그림 복원 중… ${index + 1} / ${incoming.length}`);
      const image = await storage.saveImage(await dataUrlToBlob(version.image), version.imageName);
      const previous = existingVersions.get(version.id);
      try { await put("versions", { ...version, image }); }
      catch (error) { await storage.deleteImage(image).catch(() => undefined); throw error; }
      if (previous) await storage.deleteImage(previous.image).catch(() => undefined);
    }
    for (const entry of parsed.daily || []) await put("daily", entry);
    for (const review of parsed.reviews || []) await put("reviews", review);
    setToast("백업을 복원했습니다."); await refresh();
  }

  async function saveMonthlyReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const review: MonthlyReview = { month: reviewMonth, proud: String(data.get("proud") || "").trim(), learned: String(data.get("learned") || "").trim(), nextGoal: String(data.get("nextGoal") || "").trim(), updatedAt: new Date().toISOString() };
    await put("reviews", review); setToast("월간 회고를 저장했습니다."); await refresh();
  }

  async function setFeaturedVersion(version: Version) {
    const storedVersions = await all<Version>("versions");
    for (const item of storedVersions) await put("versions", { ...item, featured: item.id === version.id || undefined });
    setToast("메인 대표작으로 설정했습니다."); await refresh();
  }

  async function setProjectCover(version: Version) {
    const project = projects.find(item => item.id === version.projectId); if (!project) return;
    await put("projects", { ...project, coverVersionId: version.id }); setToast("Project 표지로 설정했습니다."); await refresh();
  }

  async function updateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editingProject) return; const data = new FormData(event.currentTarget); const title = String(data.get("title") || "").trim(); if (!title) { setToast("Project 제목을 입력해주세요."); return; }
    const next = { ...editingProject, title, description: String(data.get("description") || "").trim(), collectionId: String(data.get("collectionId") || "") || undefined, tags: parseTags(data.get("tags")) };
    await put("projects", next); setEditingProject(null); setToast("Project 정보를 수정했습니다."); await refresh();
  }

  async function updateVersion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editingVersion) return; const data = new FormData(event.currentTarget); const name = String(data.get("name") || "").trim(); const recordedAt = String(data.get("recordedAt") || ""); if (!name || !recordedAt) { setToast("Version 이름과 날짜를 확인해주세요."); return; }
    const next = { ...editingVersion, name, stage: String(data.get("stage") || "러프"), recordedAt, memo: String(data.get("memo") || "").trim(), tags: parseTags(data.get("tags")) };
    await put("versions", next); setEditingVersion(null); setSelectedDate(recordedAt); setCalendarMonth(recordedAt.slice(0, 7)); setToast("Drawing Version을 수정했습니다."); await refresh();
  }

  function exportDebugReport() {
    const report = {
      product: siteVersion.product,
      generatedAt: new Date().toISOString(),
      app: { siteVersion: siteVersion.siteVersion, releasedAt: siteVersion.releasedAt, desktopVersion: currentAppVersion },
      storage: { backend: isDesktop() ? "app-data-files" : "indexeddb-dev", name: DB_NAME, schemaVersion: DB_VERSION, userBackupFormat: siteVersion.userBackupFormat },
      records: { collections: collections.length, tags: availableTags.length, activeProjects: projects.length, activeDrawingVersions: versions.length, dailyRecords: daily.length, trashedProjects: trashedProjects.length, trashedDrawingVersions: trashedVersions.length },
      release: releaseHistory.find(item => item.version === selectedRelease),
    };
    storage.saveAs(JSON.stringify(report, null, 2), `drawlog-debug-v${siteVersion.siteVersion}-${today()}.json`, "진단 정보", ["json"]).then(saved => { if (saved) setToast("개인 기록을 제외한 진단 정보를 저장했습니다."); }).catch(() => setToast("진단 정보를 저장하지 못했습니다."));
  }

  const nav: { key: Tab; label: string }[] = [{ key: "home", label: "홈" }, { key: "projects", label: "프로젝트" }, { key: "timeline", label: "타임라인" }, { key: "daily", label: "데일리" }, { key: "compare", label: "성장 비교" }, { key: "search", label: "기록 검색" }, { key: "review", label: "월간 회고" }, { key: "stats", label: "통계" }, { key: "settings", label: "백업" }];
  if (!ready) return <main className="loading">DrawLog를 여는 중…</main>;

  return <div className="app-shell">
    <aside className="sidebar">
      <div><p className="brand-mark">DL</p><h1>DrawLog</h1><p className="brand-copy">공유가 아니라 성장.</p></div>
      <nav>{nav.map(item => <button key={item.key} className={tab === item.key ? "active" : ""} onClick={() => setTab(item.key)}>{item.label}</button>)}</nav>
      <div className="local-badge"><span />이 PC에만 저장됨{currentAppVersion && currentAppVersion !== "dev" ? ` · v${currentAppVersion}` : ""}</div>
    </aside>

    <main className="content">
      <header className="topbar"><div><p className="eyebrow">PERSONAL DRAWING JOURNAL</p><h2>{nav.find(n => n.key === tab)?.label}</h2></div><button className="primary" onClick={() => setTab("projects")}>+ 그림 기록</button></header>
      {updateInfo && updateProgress === null && <section className="update-banner"><div><strong>새 버전 v{updateInfo.version}이 나왔어요.</strong><span>기록은 그대로 두고 앱만 업데이트합니다.</span></div><button className="primary" type="button" onClick={runUpdate}>업데이트</button></section>}
      {updateProgress !== null && <section className="update-banner"><div><strong>업데이트 내려받는 중… {updateProgress}%</strong><span>완료되면 앱이 자동으로 다시 시작됩니다.</span></div></section>}

      {tab === "settings" && versions.some(version => demoIds.versions.includes(version.id)) && <section className="demo-control"><div><strong>체험 기록이 저장되어 있습니다.</strong><span>직접 만든 기록은 유지하고 체험용 Project와 Version만 지울 수 있습니다.</span></div><button type="button" onClick={removeDemoData}>체험 기록 삭제</button></section>}

      {tab === "home" && <>
        {!projects.length && !versions.length && <section className="demo-welcome"><div><p className="eyebrow">TRY DRAWLOG SAFELY</p><h3>그림 없이도 성장 기록 흐름을 둘러볼 수 있어요.</h3><p>비식별 추상 이미지로 Project, Drawing Version, Timeline과 성장 비교를 체험합니다. 직접 선택하기 전에는 어떤 데이터도 추가하지 않습니다.</p></div><div><button className="primary" type="button" onClick={loadDemoData}>체험 기록 불러오기</button><button type="button" onClick={() => setTab("projects")}>내 기록으로 시작</button></div></section>}
        <section className="hero"><div><p className="eyebrow">오늘도 한 장만큼 성장했습니다</p><h3>{versions.length ? `${versions.length}개의 순간이 쌓였어요.` : "첫 그림을 기록해보세요."}</h3><p>완성작만이 아니라 러프와 실패도 남겨두세요. 변화는 나중에 선명해집니다.</p></div><div className="hero-number"><strong>{activeDays.size}</strong><span>기록한 날</span></div></section>
        <section className="stats-row"><article><span>프로젝트</span><strong>{projects.length}</strong></article><article><span>그림 버전</span><strong>{versions.length}</strong></article><article><span>이번 달</span><strong>{versions.filter(v => v.recordedAt.slice(0, 7) === today().slice(0, 7)).length}</strong></article></section>
        {featuredVersion && <section className="featured-artwork"><button type="button" onClick={() => inspect(featuredVersion)} aria-label={`${featuredVersion.name} 대표작 크게 보기`}><ImageView blob={featuredVersion.image} alt={featuredVersion.name}/></button><div><p className="eyebrow">FEATURED ARTWORK</p><h3>{featuredProject?.title || featuredVersion.name}</h3><p>{featuredVersion.name} · {featuredVersion.stage} · {featuredVersion.recordedAt}</p><button type="button" onClick={() => inspect(featuredVersion)}>대표작 크게 보기</button></div></section>}
        <SectionTitle title="최근 기록" action="전체 보기" onClick={() => setTab("timeline")} />
        <div className="art-grid">{recent.map(v => <ArtCard key={v.id} version={v} project={projects.find(p => p.id === v.projectId)} onInspect={() => inspect(v)} onEdit={() => setEditingVersion(v)} onFeature={() => setFeaturedVersion(v)} onCover={() => setProjectCover(v)} onTrash={() => trashVersion(v)} />)}{!recent.length && <Empty text="아직 그림이 없습니다. 프로젝트를 만들고 첫 버전을 올려보세요." />}</div>
      </>}

      {tab === "projects" && <div className="split-layout">
        <section><SectionTitle title="내 프로젝트" />
          <div className="project-organizer"><label>Collection<select value={projectCollectionFilter} onChange={event => setProjectCollectionFilter(event.target.value)}><option value="all">전체 Collection</option><option value="unassigned">미분류</option>{collections.map(collection => <option value={collection.id} key={collection.id}>{collection.name}</option>)}</select></label><label>Tag<select value={projectTagFilter} onChange={event => setProjectTagFilter(event.target.value)}><option value="all">전체 Tag</option>{projectTags.map(tag => <option value={tag} key={tag}>#{tag}</option>)}</select></label><label>정렬<select value={projectSort} onChange={event => setProjectSort(event.target.value)}><option value="recent">최근 업데이트순</option><option value="oldest">오래된순</option><option value="name">이름순</option><option value="collection">Collection순</option><option value="tags">Tag순</option><option value="versions">Version 많은 순</option></select></label></div>
          <div className="collection-tabs"><button className={projectCollectionFilter === "all" ? "active" : ""} onClick={() => setProjectCollectionFilter("all")}>전체 <span>{projects.length}</span></button><button className={projectCollectionFilter === "unassigned" ? "active" : ""} onClick={() => setProjectCollectionFilter("unassigned")}>미분류 <span>{projects.filter(project => !project.collectionId).length}</span></button>{collections.map(collection => <button className={projectCollectionFilter === collection.id ? "active" : ""} onClick={() => setProjectCollectionFilter(collection.id)} key={collection.id}>{collection.name} <span>{projects.filter(project => project.collectionId === collection.id).length}</span></button>)}</div>
          <div className="project-list">{visibleProjects.map(p => { const pv = versions.filter(v => v.projectId === p.id); const cover = pv.find(version => version.id === p.coverVersionId) || pv[0]; const collection = collections.find(item => item.id === p.collectionId); return <article className="project-card" key={p.id}><div>{cover ? <ImageView blob={cover.image} alt={`${p.title} 표지`} /> : <div className="project-empty">+</div>}</div><section><p className="eyebrow">{collection?.name || "미분류"} · {pv.length} VERSIONS</p><h3>{p.title}</h3><p>{p.description || "설명 없음"}</p>{Boolean(p.tags?.length) && <div className="tag-list">{p.tags?.map(tag => <button type="button" onClick={() => setProjectTagFilter(tag)} key={tag}>#{tag}</button>)}</div>}<div className="card-actions"><button onClick={() => setUploadProject(p.id)}>이 프로젝트에 기록</button><button onClick={() => setEditingProject(p)}>정보 수정</button><button className="danger" onClick={() => trashProject(p)}>휴지통</button></div></section></article>})}{!visibleProjects.length && <Empty text={projects.length ? "선택한 Collection 또는 Tag에 해당하는 프로젝트가 없습니다." : "프로젝트는 같은 그림의 러프부터 완성까지를 묶어줍니다."} />}</div>
        </section>
        <aside className="form-panel"><h3>새 Collection</h3><form className="collection-create" onSubmit={createCollection}><input name="collectionName" aria-label="Collection 이름" required placeholder="예: 개인작"/><button type="submit">추가</button></form><hr/><h3>새 Tag</h3><form className="collection-create" onSubmit={createTag}><input name="tagName" aria-label="Tag 이름" required placeholder="예: 인물"/><button type="submit">추가</button></form>{Boolean(availableTags.length) && <div className="tag-list passive">{availableTags.map(tag => <span key={tag}>#{tag}</span>)}</div>}<hr/><h3>새 프로젝트</h3><form onSubmit={createProject}><label>제목<input name="title" required placeholder="예: 캐릭터 일러스트" /></label><label>Collection<select name="collectionId"><option value="">미분류</option>{collections.map(collection => <option value={collection.id} key={collection.id}>{collection.name}</option>)}</select></label><TagPicker name="tags" label="Project Tag" tags={availableTags}/><label>설명<textarea name="description" placeholder="그리고 싶은 분위기와 목표" /></label><button className="primary">프로젝트 만들기</button></form><hr/><h3>새 그림 버전</h3><form onSubmit={uploadVersion}><label>프로젝트<select value={uploadProject} onChange={e => setUploadProject(e.target.value)} required><option value="">선택</option>{projects.map(p => <option value={p.id} key={p.id}>{p.title}</option>)}</select></label><label>이미지<input type="file" name="image" accept="image/png,image/jpeg,image/webp,image/gif" required onChange={event => checkSelectedImage(event.target.files?.[0])} /></label><p className="upload-policy">PNG·JPG·WebP·GIF 최대 200MB<br/>이미지는 PC의 DrawLog 데이터 폴더에 원본 그대로 저장됩니다.</p>{selectedImageStatus && <p className={`upload-status ${selectedImageStatus.error ? "error" : "ok"}`}>{selectedImageStatus.message}</p>}<div className="form-row"><label>단계<select name="stage" defaultValue="러프">{stages.map(s => <option key={s}>{s}</option>)}</select></label><label>날짜<input type="date" name="date" defaultValue={today()} /></label></div><label>버전 이름<input name="name" placeholder="예: 구도 수정 2차" /></label><TagPicker name="tags" label="Version Tag" tags={availableTags}/><label>메모<textarea name="memo" placeholder="잘된 점, 다음에 고칠 점" /></label><button className="primary">그림 기록하기</button></form></aside>
      </div>}

      {tab === "timeline" && <><SectionTitle title="그림의 시간" /><div className="timeline">{versions.map(v => <article key={v.id}><time>{prettyDate(v.recordedAt)}</time><span className="timeline-dot"/><ArtCard version={v} project={projects.find(p => p.id === v.projectId)} wide onInspect={() => inspect(v)} onEdit={() => setEditingVersion(v)} onFeature={() => setFeaturedVersion(v)} onCover={() => setProjectCover(v)} onTrash={() => trashVersion(v)} /></article>)}{!versions.length && <Empty text="기록이 쌓이면 여기서 시간순으로 볼 수 있어요." />}</div></>}

      {tab === "daily" && <div className="daily-calendar-layout">
        <section className="calendar-panel">
          <div className="calendar-heading"><div><p className="eyebrow">MONTHLY DRAWING JOURNAL</p><h3>{monthTitle(calendarMonth)}</h3><span>{monthActivityCount}일 출석</span></div><div className="calendar-nav"><button type="button" aria-label="이전 달" onClick={() => setCalendarMonth(value => shiftMonth(value, -1))}>←</button><button type="button" onClick={() => { const current = today(); setCalendarMonth(current.slice(0, 7)); setSelectedDate(current); }}>오늘</button><button type="button" aria-label="다음 달" onClick={() => setCalendarMonth(value => shiftMonth(value, 1))}>→</button></div></div>
          <div className="calendar-weekdays" aria-hidden="true">{["일", "월", "화", "수", "목", "금", "토"].map(day => <span key={day}>{day}</span>)}</div>
          <div className="calendar-grid">{days.map(date => { const hasDrawing = drawingDays.has(date), hasNote = noteDays.has(date), attended = activeDays.has(date), outside = !date.startsWith(calendarMonth); return <button type="button" className={`${outside ? "outside " : ""}${selectedDate === date ? "selected " : ""}${date === today() ? "today " : ""}${attended ? "attended" : ""}`} aria-label={`${date}${attended ? ", 출석" : ""}${hasDrawing ? ", 그림 기록 있음" : ""}${hasNote ? ", 메모 있음" : ""}`} aria-pressed={selectedDate === date} onClick={() => { setSelectedDate(date); if (outside) setCalendarMonth(date.slice(0, 7)); }} key={date}><time>{Number(date.slice(-2))}</time><span className="day-marks">{hasDrawing && <i className="drawing-mark" title="그림 기록"/>}{hasNote && <i className="note-mark" title="Daily 메모"/>}{attended && <i className="attendance-mark" title="출석"/>}</span></button>; })}</div>
          <div className="calendar-legend"><span><i className="drawing-mark"/>그림</span><span><i className="note-mark"/>메모</span><span><i className="attendance-mark"/>출석</span></div>
        </section>
        <aside className="daily-detail">
          <div className="selected-day-heading"><div><p className="eyebrow">SELECTED DAY</p><h3>{selectedDate}</h3></div><span>{activeDays.has(selectedDate) ? "출석 완료" : `${selectedVersions.length} drawings`}</span></div>
          <div className="selected-day-images">{selectedVersions.map(version => <ArtCard version={version} project={projects.find(project => project.id === version.projectId)} onInspect={() => inspect(version)} onEdit={() => setEditingVersion(version)} key={version.id}/>)}{!selectedVersions.length && <p className="day-empty">이 날짜에는 그림 기록이 없습니다.</p>}</div>
          <form className="daily-note-form" onSubmit={saveDaily} key={`note-${selectedDate}`}><input name="date" type="hidden" value={selectedDate}/><label>Daily 메모<textarea name="note" rows={5} defaultValue={selectedDaily?.note || ""} placeholder="이날 무엇을 그렸고, 무엇을 배웠나요?" /></label><button className="primary">{selectedDaily ? "메모 수정" : "메모 저장"}</button></form>
          <section className="schedule-panel"><h4>오늘의 일정</h4><form className="schedule-add" onSubmit={addSchedule}><input name="schedule" aria-label="새 일정" placeholder="예: 손 드로잉 20분"/><button type="submit">추가</button></form><div className="schedule-list">{(selectedDaily?.schedules || []).map(schedule => <div className={schedule.completed ? "completed" : ""} key={schedule.id}><button type="button" className="schedule-toggle" onClick={() => toggleSchedule(schedule.id)}>{schedule.completed ? "✓" : "○"}<span>{schedule.title}</span></button><button type="button" className="schedule-remove" onClick={() => removeSchedule(schedule.id)} aria-label={`${schedule.title} 삭제`}>×</button></div>)}{!(selectedDaily?.schedules || []).length && <p>등록한 일정이 없습니다.</p>}</div></section>
        </aside>
      </div>}

      {tab === "compare" && <><SectionTitle title="성장 비교"/><div className="compare-selects"><select value={compareA} onChange={e => setCompareA(e.target.value)}><option value="">이전 그림 선택</option>{versions.map(v => <option key={v.id} value={v.id}>{projects.find(p => p.id === v.projectId)?.title} · {v.name}</option>)}</select><span>→</span><select value={compareB} onChange={e => setCompareB(e.target.value)}><option value="">최근 그림 선택</option>{versions.map(v => <option key={v.id} value={v.id}>{projects.find(p => p.id === v.projectId)?.title} · {v.name}</option>)}</select></div><div className="compare-grid">{[selectedA, selectedB].map((v, i) => v ? <article key={v.id}><button type="button" className="compare-image-button" onClick={() => inspect(v)} aria-label={`${v.name} 크게 보기`}><ImageView blob={v.image} alt={v.name}/><span>클릭해서 크게 보기</span></button><p className="eyebrow">{i ? "AFTER" : "BEFORE"} · {v.recordedAt}</p><h3>{v.name}</h3><p>{v.memo || "메모 없음"}</p></article> : <div className="compare-empty" key={i}>비교할 그림을 선택하세요</div>)}</div></>}

      {tab === "search" && <><SectionTitle title="전체 기록 검색"/><section className="search-panel"><label className="search-query">검색어<input value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Project, Version, 메모, Tag 검색"/></label><div className="search-filters"><label>작업 단계<select value={searchStage} onChange={event => setSearchStage(event.target.value)}><option value="all">전체 단계</option>{stages.map(stage => <option key={stage}>{stage}</option>)}</select></label><label>Tag<select value={searchTag} onChange={event => setSearchTag(event.target.value)}><option value="all">전체 Tag</option>{availableTags.map(tag => <option value={tag} key={tag}>#{tag}</option>)}</select></label><label>시작일<input type="date" value={searchFrom} onChange={event => setSearchFrom(event.target.value)}/></label><label>종료일<input type="date" value={searchTo} onChange={event => setSearchTo(event.target.value)}/></label><button type="button" onClick={() => { setSearchQuery(""); setSearchStage("all"); setSearchTag("all"); setSearchFrom(""); setSearchTo(""); }}>초기화</button></div></section>{normalizedSearch && <><h3 className="subheading">Project {searchProjects.length}</h3><div className="search-projects">{searchProjects.map(project => <button type="button" onClick={() => { setProjectCollectionFilter(project.collectionId || "unassigned"); setTab("projects"); }} key={project.id}><strong>{project.title}</strong><span>{project.description || "설명 없음"}</span></button>)}</div></>}<h3 className="subheading">Drawing Version {searchResults.length}</h3><div className="art-grid">{searchResults.map(version => <ArtCard key={version.id} version={version} project={projects.find(project => project.id === version.projectId)} onInspect={() => inspect(version)} onEdit={() => setEditingVersion(version)}/>)}{!searchResults.length && <Empty text="조건에 맞는 그림 기록이 없습니다."/>}</div></>}
      {tab === "review" && <><div className="review-heading"><SectionTitle title="월간 성장 회고"/><input type="month" value={reviewMonth} onChange={event => setReviewMonth(event.target.value)}/></div><section className="review-summary"><article><span>그림 기록</span><strong>{monthlyVersions.length}</strong></article><article><span>활동일</span><strong>{monthlyActivityDays}</strong></article><article><span>완성작</span><strong>{monthlyVersions.filter(version => version.stage === "완성").length}</strong></article><article><span>사용 Tag</span><strong>{monthlyTags.length}</strong></article></section><section className="monthly-change"><div><p className="eyebrow">FIRST RECORD</p>{monthlyVersions[0] ? <button type="button" onClick={() => inspect(monthlyVersions[0])}><ImageView blob={monthlyVersions[0].image} alt={monthlyVersions[0].name}/><strong>{monthlyVersions[0].name}</strong><span>{monthlyVersions[0].recordedAt}</span></button> : <Empty text="이 달의 첫 그림이 아직 없습니다."/>}</div><span className="change-arrow">→</span><div><p className="eyebrow">LATEST RECORD</p>{monthlyVersions.at(-1) ? <button type="button" onClick={() => inspect(monthlyVersions.at(-1)!)}><ImageView blob={monthlyVersions.at(-1)!.image} alt={monthlyVersions.at(-1)!.name}/><strong>{monthlyVersions.at(-1)!.name}</strong><span>{monthlyVersions.at(-1)!.recordedAt}</span></button> : <Empty text="이 달의 마지막 그림이 아직 없습니다."/>}</div></section>{Boolean(monthlyTags.length) && <div className="review-tags">{monthlyTags.map(tag => <span key={tag}>#{tag}</span>)}</div>}<form className="review-form" onSubmit={saveMonthlyReview} key={reviewMonth}><label>이번 달에 잘한 점<textarea name="proud" rows={4} defaultValue={currentReview?.proud || ""} placeholder="꾸준히 기록했거나 만족스러웠던 변화를 적어보세요."/></label><label>배운 점<textarea name="learned" rows={4} defaultValue={currentReview?.learned || ""} placeholder="그리면서 새롭게 이해한 점을 적어보세요."/></label><label>다음 달 목표<textarea name="nextGoal" rows={4} defaultValue={currentReview?.nextGoal || ""} placeholder="작고 구체적인 다음 목표를 적어보세요."/></label><button className="primary">{currentReview ? "회고 수정" : "회고 저장"}</button></form></>}
      {tab === "stats" && <><SectionTitle title="쌓인 기록"/><section className="stats-hero"><strong>{versions.length}</strong><span>개의 그림 버전</span><p>완성작 {versions.filter(v => v.stage === "완성").length}개 · 진행 중 {versions.filter(v => v.stage !== "완성").length}개</p></section><h3 className="subheading">최근 12주 활동</h3><div className="grass">{Array.from({ length: 84 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 83 + i); const key = d.toISOString().slice(0,10); return <span key={key} title={key} className={activeDays.has(key) ? "filled" : ""}/> })}</div><h3 className="subheading">단계별 기록</h3><div className="stage-bars">{stages.map(stage => { const count = versions.filter(v => v.stage === stage).length; return <div key={stage}><span>{stage}</span><div><i style={{ width: `${versions.length ? Math.max(4, count / versions.length * 100) : 0}%` }}/></div><strong>{count}</strong></div> })}</div></>}

      {tab === "settings" && <div className="settings-stack"><section className="backup-panel"><p className="eyebrow">DEVICE-LOCAL STORAGE</p><h3>기록은 이 PC에 저장됩니다.</h3><p>그림과 기록은 아래 데이터 폴더에 파일로 저장됩니다. 다른 PC로 옮기거나 만일을 대비해 정기적으로 백업 파일을 저장해두세요.</p>{backupOverdue && <div className="backup-warning" role="alert"><strong>{lastBackupAt ? "마지막 백업 후 7일이 지났습니다." : "아직 백업 파일이 없습니다."}</strong><span>영구 삭제나 PC 정리 전에 최신 백업을 저장하세요.</span></div>}<div className="backup-actions"><button className="primary" onClick={() => exportBackup().catch(() => setToast("백업 파일을 만들지 못했습니다."))}>백업 저장</button><label className="file-button">백업 복원<input type="file" accept="application/json" onChange={e => e.target.files?.[0] && importBackup(e.target.files[0]).catch(() => setToast("백업 파일을 확인해주세요.")).finally(() => { e.target.value = ""; })}/></label></div><div className="storage-meter"><div><strong>데이터 폴더</strong><span>{formatBytes(activeImageBytes + trashImageBytes)}</span></div><p className="data-path">{dataLocation || "확인 중…"}</p>{isDesktop() && <button type="button" onClick={() => storage.openDataLocation().catch(() => setToast("폴더를 열지 못했습니다."))}>폴더 열기</button>}<p>이 폴더의 stores(기록)와 images(그림)를 지우면 기록이 사라집니다. 폴더째 복사해두는 것도 백업이 됩니다.</p></div><div className="backup-health"><strong>마지막 백업</strong><span>{lastBackupAt ? new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(lastBackupAt)) : "아직 백업하지 않음"}</span></div></section><section className="storage-detail"><div className="storage-summary"><div><p className="eyebrow">STORAGE DETAILS</p><h3>무엇이 공간을 사용하나요?</h3></div><div><strong>{formatBytes(activeImageBytes)}</strong><span>활성 그림</span><strong>{formatBytes(trashImageBytes)}</strong><span>휴지통</span></div></div><div className="storage-columns"><div><h4>Project별 용량</h4>{projectStorage.map(item => <article key={item.project.id}><span>{item.project.title}</span><strong>{formatBytes(item.bytes)}</strong></article>)}{!projectStorage.length && <p>Project가 없습니다.</p>}</div><div><h4>큰 Drawing Version</h4>{largeVersions.map(version => <button type="button" onClick={() => inspect(version)} key={version.id}><span>{projects.find(project => project.id === version.projectId)?.title} · {version.name}</span><strong>{formatBytes(version.image.size)}</strong></button>)}{!largeVersions.length && <p>그림 기록이 없습니다.</p>}</div></div></section><section className="version-panel"><div className="version-summary"><div><p className="eyebrow">UPDATE & DEBUG</p><h3>앱 버전 관리</h3><p>현재 실행 중인 버전과 데이터 호환성을 확인하고, 새 버전이 있으면 바로 업데이트합니다.</p></div><strong>v{currentAppVersion || "?"}</strong></div><div className="update-control"><button className="primary" type="button" onClick={() => checkForUpdate()}>업데이트 확인</button>{updateInfo && <button type="button" onClick={runUpdate}>v{updateInfo.version} 설치</button>}{updateStatus && <span>{updateStatus}</span>}{updateInfo?.notes && <p className="update-notes">{updateInfo.notes}</p>}</div><dl className="version-facts"><div><dt>현재 버전</dt><dd>앱 v{currentAppVersion || "?"} · 기록 v{siteVersion.siteVersion}</dd></div><div><dt>저장 방식</dt><dd>{isDesktop() ? "데이터 폴더 (JSON + 이미지 파일)" : "개발 모드 (IndexedDB)"}</dd></div><div><dt>백업 형식</dt><dd>{siteVersion.userBackupFormat}</dd></div><div><dt>데이터 상태</dt><dd className="compatible">호환됨</dd></div></dl><div className="release-control"><div className="release-tabs" role="tablist" aria-label="업데이트 기록 선택">{releaseHistory.map(release => <button type="button" role="tab" aria-selected={selectedRelease === release.version} className={selectedRelease === release.version ? "active" : ""} onClick={() => setSelectedRelease(release.version)} key={release.version}>v{release.version}</button>)}</div>{releaseHistory.filter(release => release.version === selectedRelease).map(release => <article className="release-detail" key={release.version}><div><span>v{release.version}</span><time>{release.date}</time></div><h4>{release.title}</h4><ul>{release.changes.map(change => <li key={change}>{change}</li>)}</ul><p><strong>호환성</strong> {release.compatibility}</p></article>)}</div><div className="debug-actions"><button className="primary" type="button" onClick={exportDebugReport}>진단 정보 저장</button><p>진단 파일에는 그림, 메모, 프로젝트 이름 등 개인 기록이 포함되지 않습니다.</p></div></section></div>}
      {tab === "settings" && <section className="trash-panel"><div className="trash-heading"><div><p className="eyebrow">RECOVER RECORDS</p><h3>휴지통</h3><p>Project와 Drawing Version은 이미지와 기록을 유지한 채 복원할 수 있습니다.</p></div><span>{trashedProjects.length + trashedVersions.length}</span></div><div className="trash-groups"><div><h4>Projects</h4>{trashedProjects.map(project => <article key={project.id}><div><strong>{project.title}</strong><small>{project.deletedAt?.slice(0, 10)} 이동</small></div><div className="trash-actions"><button type="button" onClick={() => restoreProject(project)}>복원</button><button type="button" className="permanent-delete" onClick={() => permanentlyDeleteProject(project)}>영구 삭제</button></div></article>)}{!trashedProjects.length && <p>휴지통에 있는 Project가 없습니다.</p>}</div><div><h4>Drawing Versions</h4>{trashedVersions.map(version => { const parent = [...projects, ...trashedProjects].find(project => project.id === version.projectId); return <article key={version.id}><div><strong>{parent?.title || "Project 없음"} · {version.name}</strong><small>{version.deletedAt?.slice(0, 10)} 이동</small></div><div className="trash-actions"><button type="button" onClick={() => restoreVersion(version)}>복원</button><button type="button" className="permanent-delete" onClick={() => permanentlyDeleteVersion(version)}>영구 삭제</button></div></article>; })}{!trashedVersions.length && <p>휴지통에 있는 Version이 없습니다.</p>}</div></div></section>}
      {tab === "settings" && <section className="data-policy-panel"><div><p className="eyebrow">LOCAL FIRST & PRIVACY</p><h3>내 그림은 어디에 저장되나요?</h3><p>DrawLog의 Project, 그림, 메모와 일정은 서버 계정이 아니라 이 PC의 DrawLog 데이터 폴더에 저장됩니다.</p></div><dl><div><dt>서버 업로드</dt><dd>DrawLog는 기록과 이미지를 중앙 서버에 자동 업로드하지 않습니다.</dd></div><div><dt>기기 간 동기화</dt><dd>다른 PC에는 자동으로 나타나지 않습니다. JSON 백업이나 데이터 폴더 복사로 직접 옮겨야 합니다.</dd></div><div><dt>데이터 삭제</dt><dd>앱을 지워도 데이터 폴더는 남지만, 폴더를 지우면 기록이 사라집니다. 중요한 기록은 정기적으로 백업하세요.</dd></div><div><dt>업데이트</dt><dd>업데이트 확인 때만 GitHub에서 새 버전 정보를 받아오며, 기록은 어디에도 보내지 않습니다.</dd></div><div><dt>체험 기록</dt><dd>사용자가 직접 선택할 때만 비식별 샘플을 만들며, 별도로 삭제할 수 있습니다.</dd></div><div><dt>AI 원칙</dt><dd>AI는 개발과 반복 작업을 보조하지만 사용자의 그림을 평가하거나 학습 대상으로 전송하지 않습니다.</dd></div></dl></section>}
    </main>
    {editingProject && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setEditingProject(null); }}><section className="edit-modal" role="dialog" aria-modal="true" aria-labelledby="edit-project-title"><div className="modal-heading"><div><p className="eyebrow">EDIT PROJECT</p><h3 id="edit-project-title">Project 정보 수정</h3></div><button type="button" aria-label="닫기" onClick={() => setEditingProject(null)}>×</button></div><form onSubmit={updateProject}><label>Project 제목<input name="title" defaultValue={editingProject.title} required autoFocus/></label><label>Collection<select name="collectionId" defaultValue={editingProject.collectionId || ""}><option value="">미분류</option>{collections.map(collection => <option value={collection.id} key={collection.id}>{collection.name}</option>)}</select></label><TagPicker name="tags" label="Project Tag" tags={availableTags} defaultSelected={editingProject.tags}/><label>설명<textarea name="description" rows={5} defaultValue={editingProject.description}/></label><div className="modal-actions"><button type="button" onClick={() => setEditingProject(null)}>취소</button><button className="primary">변경 저장</button></div></form></section></div>}
    {editingVersion && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setEditingVersion(null); }}><section className="edit-modal" role="dialog" aria-modal="true" aria-labelledby="edit-version-title"><div className="modal-heading"><div><p className="eyebrow">EDIT DRAWING VERSION</p><h3 id="edit-version-title">그림 기록 수정</h3></div><button type="button" aria-label="닫기" onClick={() => setEditingVersion(null)}>×</button></div><form onSubmit={updateVersion}><label>Version 이름<input name="name" defaultValue={editingVersion.name} required autoFocus/></label><div className="form-row"><label>작업 단계<select name="stage" defaultValue={editingVersion.stage}>{stages.map(stage => <option key={stage}>{stage}</option>)}</select></label><label>기록 날짜<input name="recordedAt" type="date" defaultValue={editingVersion.recordedAt} required/></label></div><TagPicker name="tags" label="Version Tag" tags={availableTags} defaultSelected={editingVersion.tags}/><label>작업 메모<textarea name="memo" rows={5} defaultValue={editingVersion.memo}/></label><p className="modal-help">이미지와 Project 연결은 변경되지 않습니다.</p><div className="modal-actions"><button type="button" onClick={() => setEditingVersion(null)}>취소</button><button className="primary">변경 저장</button></div></form></section></div>}
    {inspectingVersion && <div className="modal-backdrop inspection-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setInspectingVersion(null); }}><section className="inspection-modal" role="dialog" aria-modal="true" aria-labelledby="inspection-title"><div className="modal-heading"><div><p className="eyebrow">DRAWING INSPECTION</p><h3 id="inspection-title">{inspectingVersion.name}</h3></div><button type="button" aria-label="닫기" onClick={() => setInspectingVersion(null)}>×</button></div><div className={`inspection-canvas mode-${inspectionMode}`}><ImageView blob={inspectingVersion.image} alt={`${inspectingVersion.name} 점검 화면`}/></div><div className="inspection-tools" role="group" aria-label="그림 점검 모드">{([['original','원본'],['flip','좌우 반전'],['grayscale','흑백'],['silhouette','실루엣'],['invert','색상 반전']] as [InspectionMode,string][]).map(([mode,label]) => <button type="button" className={inspectionMode === mode ? "active" : ""} aria-pressed={inspectionMode === mode} onClick={() => setInspectionMode(mode)} key={mode}>{label}</button>)}</div><div className="inspection-footer"><p className="inspection-help">화면에서만 확인하는 도구입니다. 저장된 원본 이미지는 변경되지 않습니다.</p><button type="button" className="share-button" onClick={() => shareVersion(inspectingVersion)}>이 그림 파일로 저장</button></div></section></div>}
    {toast && <div className="toast">{toast}</div>}
  </div>;
}

function SectionTitle({ title, action, onClick }: { title: string; action?: string; onClick?: () => void }) { return <div className="section-title"><h3>{title}</h3>{action && <button onClick={onClick}>{action}</button>}</div>; }
function Empty({ text }: { text: string }) { return <div className="empty"><strong>아직 비어 있어요.</strong><p>{text}</p></div>; }
function TagPicker({ name, label, tags, defaultSelected = [] }: { name: string; label: string; tags: string[]; defaultSelected?: string[] }) { const [selected, setSelected] = useState(defaultSelected); const fieldset = useRef<HTMLFieldSetElement>(null); useEffect(() => { const form = fieldset.current?.form; if (!form) return; const reset = () => setSelected(defaultSelected); form.addEventListener("reset", reset); return () => form.removeEventListener("reset", reset); }, [defaultSelected]); const toggle = (tag: string) => setSelected(current => current.includes(tag) ? current.filter(item => item !== tag) : [...current, tag]); return <fieldset ref={fieldset} className="tag-picker"><legend>{label}</legend><input type="hidden" name={name} value={selected.join(",")} readOnly/>{tags.length ? <div>{tags.map(tag => <button type="button" className={selected.includes(tag) ? "selected" : ""} aria-pressed={selected.includes(tag)} onClick={() => toggle(tag)} key={tag}>#{tag}</button>)}</div> : <p>먼저 위에서 Tag를 추가해주세요.</p>}</fieldset>; }
function ArtCard({ version, project, wide = false, onInspect, onEdit, onFeature, onCover, onTrash }: { version: Version; project?: Project; wide?: boolean; onInspect?: () => void; onEdit?: () => void; onFeature?: () => void; onCover?: () => void; onTrash?: () => void }) { return <article className={`art-card ${wide ? "wide" : ""} ${version.featured ? "featured" : ""}`}><button className="art-image-button" type="button" onClick={onInspect} disabled={!onInspect} aria-label={onInspect ? `${version.name} 크게 보고 점검` : undefined}><ImageView blob={version.image} alt={version.name}/>{version.featured && <span className="featured-badge">대표작</span>}</button><div><p className="eyebrow">{version.stage} · {version.recordedAt}</p><h4>{version.name}</h4><p>{project?.title || "분류되지 않음"}</p>{Boolean(version.tags?.length) && <div className="tag-list passive">{version.tags?.map(tag => <span key={tag}>#{tag}</span>)}</div>}{wide && <small>{version.memo || "메모 없음"}</small>}{(onInspect || onEdit || onFeature || onCover || onTrash) && <div className="card-tools">{onInspect && <button type="button" onClick={onInspect}>이미지 점검</button>}{onFeature && <button type="button" onClick={onFeature}>{version.featured ? "대표작 설정됨" : "메인 대표작"}</button>}{onCover && <button type="button" onClick={onCover}>Project 표지</button>}{onEdit && <button className="card-edit" type="button" onClick={onEdit}>기록 수정</button>}{onTrash && <button className="card-trash" type="button" onClick={onTrash}>휴지통</button>}</div>}</div></article>; }
