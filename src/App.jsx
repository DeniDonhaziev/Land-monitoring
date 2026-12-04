import React from "react";
import "./App.css";
import {
  GRID,
  analyzeCanvas,
  identifyImage,
  canvasFromImage,
  canvasFromVideo,
} from "./vision";

const STORAGE_KEY = "frctkm-plots-v1";
const PLACES = [
  "Комната",
  "Грядка",
  "Теплица",
  "Открытый грунт",
  "Поле",
  "Балкон",
  "Другое",
];
const TONES = {
  g: "#63b66e",
  y: "#e7b84e",
  b: "#9a6845",
  w: "#e8eee5",
  ".": "#405048",
};

function loadPlots() {
  try {
    const x = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
}
function savePlots(plots) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plots));
  } catch {
    const x = plots.map((p) => ({
      ...p,
      cover: undefined,
      scans: (p.scans || []).map(({ image, cells, ...s }) => s),
    }));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(x));
    } catch {}
  }
}
async function analyzeFrame(canvas) {
  const local = analyzeCanvas(canvas);
  if (import.meta.env.VITE_LOCAL_VISION === "true")
    return { ...local, source: "local" };
  try {
    const r = await fetch("/api/vision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: local.image }),
    });
    const remote = await r.json();
    if (!r.ok) throw Error(remote.error || "ИИ не ответил");
    const status = ["healthy", "diseased", "unknown"].includes(remote.status)
      ? remote.status
      : local.status;
    return {
      ...local,
      plant: remote.plant || local.plant,
      status,
      disease: status === "diseased" ? remote.disease || local.disease : null,
      severity:
        status === "diseased" ? remote.severity || local.severity : null,
      confidence:
        typeof remote.confidence === "number"
          ? remote.confidence
          : local.confidence,
      recommendation: remote.recommendation || local.recommendation,
      narrative:
        Array.isArray(remote.narrative) && remote.narrative.length
          ? remote.narrative
          : local.narrative,
      boxes: status === "diseased" ? local.boxes : [],
      source: "openrouter",
    };
  } catch {
    return { ...local, source: "local" };
  }
}
async function startCamera(video) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: "environment",
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  });
  try {
    video.srcObject = stream;
    await video.play();
    return stream;
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw error;
  }
}

function Icon({ name, size = 20 }) {
  const p = {
    home: (
      <>
        <path d="M3 11l9-7 9 7" />
        <path d="M5 10v10h14V10M9 20v-6h6v6" />
      </>
    ),
    leaf: (
      <>
        <path d="M20 4C10 4 5 8 5 15c0 3 2 5 5 5 7 0 10-7 10-16Z" />
        <path d="M5 20c3-5 7-8 12-11" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="6" />
        <path d="m16 16 5 5" />
      </>
    ),
    camera: (
      <>
        <path d="M14 6l-2-2h-4L6 6H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-6Z" />
        <circle cx="10" cy="12" r="3" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M8 3v4M16 3v4M3 10h18" />
      </>
    ),
    bell: (
      <>
        <path d="M18 16H6l1-2v-4a5 5 0 0 1 10 0v4l1 2ZM10 20h4" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    pin: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2" />
      </>
    ),
    arrow: (
      <>
        <path d="m15 18-6-6 6-6" />
      </>
    ),
    scan: (
      <>
        <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3M4 12h16" />
      </>
    ),
    trash: (
      <>
        <path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14" />
      </>
    ),
    droplet: (
      <>
        <path d="M12 3S6 10 6 15a6 6 0 0 0 12 0c0-5-6-12-6-12Z" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" />
      </>
    ),
    check: (
      <>
        <path d="m5 12 4 4L19 6" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {p[name]}
    </svg>
  );
}

function App() {
  const [plots, setPlots] = React.useState(loadPlots);
  const [tab, setTab] = React.useState("home");
  const [openId, setOpenId] = React.useState(null);
  const previousTab = React.useRef("home");
  const [search, setSearch] = React.useState("");
  React.useEffect(() => savePlots(plots), [plots]);
  const openPlot = plots.find((p) => p.id === openId) || null;
  React.useEffect(() => {
    let stop = false;
    const pending = plots.some((p) =>
      (p.scans || []).some((s) => s.image && !s.plant && !s.plantChecked),
    );
    if (!pending) return;
    (async () => {
      const updated = await Promise.all(
        plots.map(async (p) => ({
          ...p,
          scans: await Promise.all(
            (p.scans || []).map(
              (s) =>
                new Promise((resolve) => {
                  if (s.plant || s.plantChecked || !s.image) return resolve(s);
                  const img = new Image();
                  img.onload = () =>
                    resolve({
                      ...s,
                      ...identifyImage(img),
                      plantChecked: true,
                    });
                  img.onerror = () => resolve({ ...s, plantChecked: true });
                  img.src = s.image;
                }),
            ),
          ),
        })),
      );
      if (!stop) setPlots(updated);
    })();
    return () => {
      stop = true;
    };
  }, [plots]);
  const addPlot = ({ scan, ...data }) => {
    const plot = {
      id: Date.now().toString(),
      ...data,
      cover: scan.image,
      createdAt: new Date().toISOString(),
      scans: [scan],
    };
    setPlots((v) => [plot, ...v]);
    setOpenId(plot.id);
    setTab("home");
  };
  const saveScan = (id, scan) =>
    setPlots((v) =>
      v.map((p) =>
        p.id === id
          ? {
              ...p,
              cover: scan.image || p.cover,
              scans: [scan, ...(p.scans || [])].slice(0, 30),
            }
          : p,
      ),
    );
  const deletePlot = (id) => {
    setPlots((v) => v.filter((p) => p.id !== id));
    setOpenId(null);
  };
  const navigate = (page) => {
    if (page === "camera" && tab !== "camera") previousTab.current = tab;
    setTab(page);
    setOpenId(null);
    window.scrollTo(0, 0);
  };
  const navigation = [
    ["home", "home", "Обзор"],
    ["library", "leaf", "Растения"],
    ["camera", "scan", "Сканер"],
    ["today", "calendar", "Сегодня"],
    ["search", "search", "Поиск"],
  ];
  const title = {
    home: "Обзор сада",
    library: "Коллекция",
    today: "Сегодня",
    camera: "Новый осмотр",
    search: "Поиск",
  }[tab];
  if (tab === "camera") {
    return (
      <main className="scan-screen">
        <CameraStudio
          count={plots.length}
          onAdd={addPlot}
          onClose={() => navigate(previousTab.current)}
        />
      </main>
    );
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate("home")}>
          <span>
            <Icon name="leaf" size={23} />
          </span>
          <strong>
            Sprout<small>МОНИТОРИНГ САДА</small>
          </strong>
        </button>
        <nav className="side-nav" aria-label="Разделы сада">
          {navigation.map(([page, icon, label]) => (
            <button
              key={page}
              className={
                page === "camera" ? "nav-scan" : tab === page ? "active" : ""
              }
              aria-current={tab === page ? "page" : undefined}
              onClick={() => navigate(page)}
            >
              <Icon name={icon} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <Icon name="leaf" size={17} /> Данные хранятся в браузере
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <strong className="top-title">
            {openPlot ? "Карточка растения" : title}
          </strong>
          <button
            className="brand mobile-brand"
            onClick={() => navigate("home")}
            aria-label="Sprout, главная"
          >
            <span>
              <Icon name="leaf" size={20} />
            </span>
            <strong>Sprout</strong>
          </button>
          <div className="top-actions">
            <button
              className="icon-button"
              aria-label="Поиск"
              onClick={() => navigate("search")}
            >
              <Icon name="search" />
            </button>
            <button
              className="primary top-add"
              onClick={() => navigate("camera")}
            >
              <Icon name="plus" /> Новый осмотр
            </button>
          </div>
        </header>
        <main className="main-content">
          {openPlot ? (
            <PlantPage
              key={openPlot.id}
              plot={openPlot}
              onBack={() => setOpenId(null)}
              onDelete={() => deletePlot(openPlot.id)}
              onSaveScan={(s) => saveScan(openPlot.id, s)}
            />
          ) : tab === "home" ? (
            <Home
              plots={plots}
              onOpen={setOpenId}
              onCamera={() => navigate("camera")}
              search={search}
              setSearch={setSearch}
            />
          ) : tab === "today" ? (
            <Today plots={plots} onOpen={setOpenId} />
          ) : (
            <Library
              key={tab}
              plots={plots}
              onOpen={setOpenId}
              searchMode={tab === "search"}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function Home({ plots, onOpen, onCamera, search, setSearch }) {
  const alerts = plots.filter((p) => p.scans?.[0]?.status === "diseased");
  const healthy = plots.filter(
    (p) => p.scans?.[0]?.status === "healthy",
  ).length;
  const filtered = plots.filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const date = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <p className="hero-date">
            <Icon name="calendar" size={16} /> {date}
          </p>
          <h1>Мой сад</h1>
          <p>
            Следите за состоянием растений и сохраняйте результаты осмотров.
          </p>
          <button className="primary hero-button" onClick={onCamera}>
            <Icon name="camera" /> Осмотреть растение
          </button>
        </div>
      </section>
      <h2 className="mobile-metrics-title">Состояние сада</h2>
      <section className="quick-row" aria-label="Состояние сада">
        {[
          ["leaf", "Всего растений", plots.length],
          ["check", "Здоровы", healthy],
          ["scan", "Требуют внимания", alerts.length],
        ].map(([icon, label, value]) => (
          <div className={"metric metric-" + icon} key={icon}>
            <span className="metric-icon">
              <Icon name={icon} />
            </span>
            <div>
              <span>{label}</span>
              <b>{value}</b>
            </div>
          </div>
        ))}
      </section>
      <div className="home-columns">
        <section className="panel collection-panel">
          <div className="section-title">
            <h2>Мои растения</h2>
            <button className="secondary" onClick={onCamera}>
              <Icon name="plus" size={17} /> Добавить
            </button>
          </div>
          <label className="search-box">
            <Icon name="search" />
            <input
              aria-label="Поиск по растениям"
              placeholder="Поиск по растениям"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {plots.length === 0 ? (
            <div className="empty-card garden-empty">
              <div className="empty-illustration">
                <Icon name="leaf" size={30} />
              </div>
              <div>
                <h3>Добавьте первое растение</h3>
                <p>Сделайте снимок или загрузите фото.</p>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-card">
              <h3>Растения не найдены</h3>
              <button className="secondary" onClick={() => setSearch("")}>
                Очистить поиск
              </button>
            </div>
          ) : (
            <div className="plant-grid">
              {filtered.map((p) => (
                <PlantCard key={p.id} plot={p} onOpen={onOpen} />
              ))}
            </div>
          )}
        </section>
        <section className="panel attention-panel">
          <div className="section-title">
            <h2>Требуют внимания</h2>
            <span className="count">{alerts.length}</span>
          </div>
          {alerts.length === 0 ? (
            <div className="attention-empty">
              <span>
                <Icon name="check" size={19} />
              </span>
              <p>
                {plots.length
                  ? "По последним осмотрам нет предупреждений."
                  : "Здесь появятся предупреждения по результатам осмотров."}
              </p>
            </div>
          ) : (
            <div className="alert-list">
              {alerts.map((p) => (
                <button key={p.id} onClick={() => onOpen(p.id)}>
                  <Icon name="scan" />
                  <span>
                    <strong>{p.name}</strong>
                    <small>{p.scans[0].disease || "Обнаружена проблема"}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function PlantCard({ plot, onOpen }) {
  const scan = plot.scans?.[0];
  const status =
    scan?.status === "healthy"
      ? "Здорово"
      : scan?.status === "diseased"
        ? "Требует внимания"
        : "Нужен осмотр";
  return (
    <button className="plant-card" onClick={() => onOpen(plot.id)}>
      <div className="plant-photo">
        {plot.cover ? (
          <img src={plot.cover} alt="" loading="lazy" />
        ) : (
          <Icon name="leaf" size={33} />
        )}
      </div>
      <div className="plant-info">
        <strong>{plot.name}</strong>
        <span>{scan?.plant || plot.place}</span>
        <small className={"status " + (scan?.status || "")}>{status}</small>
      </div>
    </button>
  );
}

async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return canvasFromImage(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function useCamera(video, enabled) {
  const [live, setLive] = React.useState(false);
  const [error, setError] = React.useState("");
  React.useEffect(() => {
    if (!enabled) return;
    const element = video.current;
    let cancelled = false;
    let stream;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Error();
        stream = await startCamera(element);
        if (cancelled) stream.getTracks().forEach((track) => track.stop());
        else setLive(true);
      } catch {
        if (!cancelled)
          setError("Камера недоступна. Вы можете загрузить фото.");
      }
    })();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [enabled, video]);
  return { live, error };
}

function CameraStudio({ count, onAdd, onClose }) {
  const video = React.useRef(null);
  const file = React.useRef(null);
  const [enabled, setEnabled] = React.useState(false);
  const { live, error } = useCamera(video, enabled);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [name, setName] = React.useState("");
  const [place, setPlace] = React.useState("Грядка");
  async function submit(getCanvas) {
    setBusy(true);
    setMessage("");
    try {
      const scan = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        ...(await analyzeFrame(await getCanvas())),
      };
      onAdd({ name: name.trim() || `Растение ${count + 1}`, place, scan });
    } catch {
      setMessage("Не удалось обработать фото. Попробуйте другой снимок.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="camera-page scanner">
      <header className="scanner-header">
        <h1>Сканер растений</h1>
        <button
          className="scanner-close"
          onClick={onClose}
          disabled={busy}
          aria-label="Закрыть сканер"
        >
          ×
        </button>
      </header>
      <div className={live ? "scanner-view scanner-live" : "scanner-view"}>
        <video ref={video} autoPlay muted playsInline />
        <div
          className={busy ? "scan-guide analyzing" : "scan-guide"}
          aria-hidden="true"
        >
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="scanner-caption" role="status">
          {busy
            ? "Анализируем фото…"
            : error ||
              (live
                ? "Поместите листья в рамку"
                : enabled
                  ? "Подключаем камеру…"
                  : "Включите камеру или выберите снимок")}
        </div>
      </div>
      <div className="scanner-controls">
        <div className="fields">
          <label className="field">
            <span>Название</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например, монстера"
            />
          </label>
          <label className="field">
            <span>Место</span>
            <select value={place} onChange={(e) => setPlace(e.target.value)}>
              {PLACES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="plant-actions">
          <button
            className="primary scanner-shutter"
            disabled={busy || (enabled && !live)}
            onClick={() =>
              live
                ? submit(() => canvasFromVideo(video.current))
                : setEnabled(true)
            }
          >
            <Icon name="camera" /> {live ? "Сделать снимок" : "Включить камеру"}
          </button>
          <button
            className="secondary scanner-upload"
            disabled={busy}
            onClick={() => file.current.click()}
          >
            Загрузить фото
          </button>
          <input
            ref={file}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const image = e.target.files[0];
              e.target.value = "";
              if (image) submit(() => readPhoto(image));
            }}
          />
        </div>
        {message && <p role="alert">{message}</p>}
      </div>
    </section>
  );
}

function Today({ plots, onOpen }) {
  const today = new Date();
  const dayFormat = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const inspected = plots.filter((p) =>
    p.scans?.some(
      (s) => new Date(s.timestamp).toDateString() === today.toDateString(),
    ),
  );
  const attention = plots.filter((p) => p.scans?.[0]?.status === "diseased");
  return (
    <section className="today-page">
      <p className="page-kicker">{dayFormat.format(today)}</p>
      <h1>Сегодня</h1>
      <section className="panel summary-panel">
        <h2>
          Осмотрены сегодня <span className="count">{inspected.length}</span>
        </h2>
        {inspected.length ? (
          <div className="plant-grid">
            {inspected.map((p) => (
              <PlantCard key={p.id} plot={p} onOpen={onOpen} />
            ))}
          </div>
        ) : (
          <p>Сегодня осмотров пока нет.</p>
        )}
      </section>
      <section className="panel summary-panel">
        <h2>
          Требуют внимания <span className="count">{attention.length}</span>
        </h2>
        {attention.length ? (
          <div className="plant-grid">
            {attention.map((p) => (
              <PlantCard key={p.id} plot={p} onOpen={onOpen} />
            ))}
          </div>
        ) : (
          <p>Нет активных предупреждений.</p>
        )}
      </section>
    </section>
  );
}

function Library({ plots, onOpen, searchMode }) {
  const [place, setPlace] = React.useState("");
  const [search, setSearch] = React.useState("");
  const places = [...new Set(plots.map((p) => p.place).filter(Boolean))];
  const filtered = plots.filter(
    (p) =>
      (!place || p.place === place) &&
      p.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <section className="library-page">
      <h1>{searchMode ? "Поиск растений" : "Мои растения"}</h1>
      <div className="panel editor">
        <div className="fields">
          <label className="search-box">
            <Icon name="search" />
            <input
              autoFocus={searchMode}
              aria-label="Поиск по растениям"
              placeholder="Поиск по растениям"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {places.length > 0 && (
            <select
              aria-label="Фильтр по месту"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
            >
              <option value="">Все места</option>
              {places.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          )}
        </div>
        {filtered.length ? (
          <div className="plant-grid">
            {filtered.map((p) => (
              <PlantCard key={p.id} plot={p} onOpen={onOpen} />
            ))}
          </div>
        ) : (
          <div className="empty-card">
            <Icon name="leaf" size={30} />
            <h3>{plots.length ? "Растения не найдены" : "Коллекция пуста"}</h3>
          </div>
        )}
      </div>
    </section>
  );
}

function PlantPage({ plot, onBack, onDelete, onSaveScan }) {
  const video = React.useRef(null);
  const file = React.useRef(null);
  const [enabled, setEnabled] = React.useState(false);
  const { live, error } = useCamera(video, enabled);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const last = plot.scans?.[0];
  const photo = last?.image || plot.cover;
  async function submit(getCanvas) {
    setBusy(true);
    setMessage("");
    try {
      const scan = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        ...(await analyzeFrame(await getCanvas())),
      };
      onSaveScan(scan);
    } catch {
      setMessage("Не удалось обработать фото. Попробуйте другой снимок.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="plant-page">
      <button className="back" onClick={onBack}>
        <Icon name="arrow" /> Назад
      </button>
      <div className="plant-title">
        <div>
          <p>{plot.place}</p>
          <h1>{plot.name}</h1>
        </div>
        <button
          className="icon-button"
          disabled={busy}
          onClick={() => {
            if (window.confirm("Удалить растение и его осмотры?")) onDelete();
          }}
          aria-label="Удалить растение"
        >
          <Icon name="trash" />
        </button>
      </div>
      <div className="panel editor">
        <div className="plant-hero">
          <video
            ref={video}
            autoPlay
            muted
            playsInline
            style={{ display: live ? "block" : "none" }}
          />
          {!live &&
            (photo ? (
              <img src={photo} alt={plot.name} />
            ) : (
              <div className="camera-error">
                <Icon name="leaf" size={32} />
              </div>
            ))}
          <span className={"plant-health " + (last?.status || "")}>
            {last?.status === "healthy"
              ? "Здорово"
              : last?.status === "diseased"
                ? "Требует внимания"
                : "Не определено"}
          </span>
        </div>
        <div className="plant-actions">
          {enabled ? (
            <button
              className="primary"
              disabled={!live || busy}
              onClick={() => submit(() => canvasFromVideo(video.current))}
            >
              <Icon name="camera" /> Сделать снимок
            </button>
          ) : (
            <button
              className="primary"
              disabled={busy}
              onClick={() => setEnabled(true)}
            >
              <Icon name="camera" /> Включить камеру
            </button>
          )}
          <button
            className="secondary"
            disabled={busy}
            onClick={() => file.current.click()}
          >
            Загрузить фото
          </button>
          <input
            ref={file}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const image = event.target.files[0];
              event.target.value = "";
              if (image) submit(() => readPhoto(image));
            }}
          />
        </div>
        {enabled && !live && (
          <p role="status">{error || "Подключение камеры…"}</p>
        )}
        {busy && <p role="status">Анализируем фото…</p>}
        {message && <p role="alert">{message}</p>}
      </div>
      {last && (
        <section className="panel diagnosis">
          <div className="section-title">
            <div>
              <p className="page-kicker">Последний осмотр</p>
              <h2>
                {last.status === "diseased"
                  ? last.disease || "Обнаружена проблема"
                  : last.status === "healthy"
                    ? "Растение здорово"
                    : "Повторите снимок"}
              </h2>
            </div>
            {typeof last.confidence === "number" && (
              <b aria-label="Уверенность анализа">
                {Math.round(last.confidence * 100)}%
              </b>
            )}
          </div>
          {last.source === "local" && (
            <p>Предварительная оценка по изображению</p>
          )}
          {last.cells?.length > 0 && (
            <div
              className="colormap"
              aria-label="Цветовая карта снимка"
              role="img"
              style={{ gridTemplateColumns: `repeat(${GRID.cols},1fr)` }}
            >
              {last.cells.map((tone, index) => (
                <i
                  key={index}
                  style={{ background: TONES[tone] || TONES["."] }}
                />
              ))}
            </div>
          )}
          <ol>
            {(last.narrative || ["Состояние определяется по кадру"]).map(
              (item, index) => (
                <li key={index}>{item}</li>
              ),
            )}
          </ol>
          <div className="recommendation">
            <strong>Что делать</strong>
            <p>
              {last.recommendation ||
                "Следите за состоянием листьев и снимайте растение при изменениях."}
            </p>
          </div>
        </section>
      )}
    </section>
  );
}

export default App;
