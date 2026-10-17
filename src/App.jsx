import React from 'react';
import './App.css';
import {
  GRID,
  analyzeCanvas,
  identifyImage,
  canvasFromImage,
  canvasFromVideo,
  renderSample,
} from './vision';

const STORAGE_KEY = 'frctkm-plots-v1';

const PLACES = ['Грядка', 'Теплица', 'Открытый грунт', 'Поле', 'Балкон', 'Другое'];

const SEVERITY = {
  low: 'низкая',
  medium: 'средняя',
  high: 'высокая',
  critical: 'критическая',
};

const TONE_COLOR = {
  g: '#22c55e',
  y: '#eab308',
  b: '#92400e',
  w: '#e5e7eb',
  '.': '#44403c',
};

function loadPlots() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function savePlots(plots) {
  const attempts = [
    plots,
    plots.map((plot) => ({
      ...plot,
      scans: (plot.scans || []).map(({ image, ...rest }) => rest),
    })),
    plots.map((plot) => ({
      ...plot,
      cover: undefined,
      scans: (plot.scans || []).map(({ image, cells, ...rest }) => rest),
    })),
  ];
  attempts.some((attempt) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(attempt));
      return true;
    } catch {
      return false;
    }
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function analyzeFrame(canvas) {
  const local = analyzeCanvas(canvas);
  try {
    const response = await fetch('/api/vision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: local.image }),
    });
    const remote = await response.json();
    if (!response.ok) throw new Error(remote.error || 'ИИ не ответил');
    const status = ['healthy', 'diseased', 'unknown'].includes(remote.status) ? remote.status : local.status;
    return {
      ...local,
      plant: remote.plant || local.plant,
      status,
      disease: status === 'diseased' ? (remote.disease || local.disease) : null,
      severity: status === 'diseased' ? (remote.severity || local.severity) : null,
      confidence: typeof remote.confidence === 'number' ? remote.confidence : local.confidence,
      recommendation: remote.recommendation || local.recommendation,
      narrative: Array.isArray(remote.narrative) && remote.narrative.length ? remote.narrative : local.narrative,
      boxes: status === 'diseased' ? local.boxes : [],
      source: 'openrouter',
    };
  } catch {
    return { ...local, source: 'local' };
  }
}

async function startPcCamera(video) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  });
  video.srcObject = stream;
  await video.play();
  return stream;
}

function App() {
  const [plots, setPlots] = React.useState(loadPlots);
  const [tab, setTab] = React.useState('plots');
  const [openId, setOpenId] = React.useState(null);
  const [freshId, setFreshId] = React.useState(null);

  React.useEffect(() => {
    savePlots(plots);
  }, [plots]);

  React.useEffect(() => {
    const pending = plots.some((plot) => (plot.scans || []).some((scan) => scan.image && !scan.plant && !scan.plantChecked));
    if (!pending) return undefined;
    let stop = false;
    (async () => {
      const updated = await Promise.all(plots.map(async (plot) => ({
        ...plot,
        scans: await Promise.all((plot.scans || []).map((scan) => new Promise((resolve) => {
          if (scan.plant || scan.plantChecked || !scan.image) {
            resolve(scan);
            return;
          }
          const img = new Image();
          img.onload = () => resolve({ ...scan, ...identifyImage(img), plantChecked: true });
          img.onerror = () => resolve({ ...scan, plantChecked: true });
          img.src = scan.image;
        }))),
      })));
      if (!stop) setPlots(updated);
    })();
    return () => { stop = true; };
  }, [plots]);

  const openPlot = plots.find((plot) => plot.id === openId) || null;

  const addPlot = ({ scan, ...data }) => {
    const plot = {
      id: Date.now().toString(),
      ...data,
      cover: scan.image,
      createdAt: new Date().toISOString(),
      scans: [scan],
    };
    setPlots((prev) => [plot, ...prev]);
    setFreshId(plot.id);
    setOpenId(null);
    setTab('plots');
  };

  const deletePlot = (id) => {
    setPlots((prev) => prev.filter((plot) => plot.id !== id));
    setOpenId(null);
  };

  const saveScan = (plotId, scan) => {
    setPlots((prev) => prev.map((plot) => (
      plot.id === plotId
        ? { ...plot, cover: scan.image || plot.cover, scans: [scan, ...(plot.scans || [])].slice(0, 8) }
        : plot
    )));
  };

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-mark">МУ</span>
          <div>
            <p className="eyebrow">Чеченская Республика</p>
            <strong>Мониторинг участков</strong>
          </div>
        </div>
        <nav className="top-nav">
          <button className={tab === 'plots' && !openPlot ? 'active' : ''} onClick={() => { setTab('plots'); setOpenId(null); }}>Участки</button>
          <button className={tab === 'reports' && !openPlot ? 'active' : ''} onClick={() => { setTab('reports'); setOpenId(null); }}>Учёт</button>
        </nav>
      </header>

      <div className="container">
        {openPlot ? (
          <PlotScanner
            plot={openPlot}
            onBack={() => setOpenId(null)}
            onDelete={() => deletePlot(openPlot.id)}
            onSaveScan={(scan) => saveScan(openPlot.id, scan)}
          />
        ) : tab === 'plots' ? (
          <PlotList
            plots={plots}
            freshId={freshId}
            onAdd={addPlot}
            onOpen={setOpenId}
          />
        ) : (
          <Reports plots={plots} onOpen={setOpenId} />
        )}
      </div>
    </div>
  );
}

function infectionsOf(plots) {
  return plots.flatMap((plot) => (plot.scans || [])
    .filter((scan) => scan.status === 'diseased')
    .map((scan) => ({ ...scan, plot })))
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

function PlotList({ plots, freshId, onAdd, onOpen }) {
  const alerts = infectionsOf(plots);

  return (
    <div className="home-layout">
      <CameraAdd count={plots.length} onAdd={onAdd} />
      <section className="home-board">
        <div className="board-head">
          <div>
            <p className="eyebrow">Главная</p>
            <h1>Участки</h1>
          </div>
          <div className="metrics">
            <div><b>{plots.length}</b><span>участков</span></div>
            <div><b>{alerts.length}</b><span>в платформе</span></div>
          </div>
        </div>
        <div className="platform">
          <p className="eyebrow">Платформа</p>
          <h2>Заражения</h2>
          {alerts.length === 0 ? (
            <p className="form-hint">Пока пусто. Если ИИ найдёт очаг, запись сама появится здесь.</p>
          ) : alerts.map((alert) => (
            <button key={alert.id} className="alert-row" onClick={() => onOpen(alert.plot.id)}>
              {alert.image ? <img src={alert.image} alt="" /> : <span className="alert-photo" />}
              <div>
                <strong>{alert.plot.name}</strong>
                <p>{alert.plant || 'Растение'} · {alert.disease}</p>
                <span>Отправлено в платформу · {new Date(alert.timestamp).toLocaleString('ru-RU')}</span>
              </div>
            </button>
          ))}
        </div>
        {plots.length === 0 ? (
          <div className="empty-state">
            <p>Пока пусто. Наведите веб-камеру на грядку и нажмите «Снять и добавить».</p>
          </div>
        ) : (
          <div className="plot-grid">
            {plots.map((plot) => {
              const last = plot.scans?.[0];
              return (
                <button
                  key={plot.id}
                  className={`plot-tile ${freshId === plot.id ? 'fresh' : ''}`}
                  onClick={() => onOpen(plot.id)}
                >
                  <div className="plot-photo">
                    {plot.cover ? <img src={plot.cover} alt="" /> : null}
                    {last?.boxes?.map((box, index) => (
                      <i
                        key={`${box.x}-${box.y}-${index}`}
                        className="lesion-box"
                        style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }}
                      />
                    ))}
                  </div>
                  <div className="plot-tile-body">
                    <div className="plot-tile-top">
                      <strong>{plot.name}</strong>
                      <span className={`badge ${last?.status || 'none'}`}>
                        {last?.status === 'healthy' && 'Здорово'}
                        {last?.status === 'diseased' && 'Болезнь'}
                        {last?.status === 'unknown' && 'Нет листа'}
                        {!last && 'Нет снимка'}
                      </span>
                    </div>
                    <p>{last?.plant || 'ИИ определит по кадру'} · {plot.place}</p>
                    {last?.status === 'diseased' && <p className="plot-disease">В платформе: {last.disease}</p>}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function CameraAdd({ count, onAdd }) {
  const videoRef = React.useRef(null);
  const streamRef = React.useRef(null);
  const [live, setLive] = React.useState(false);
  const [camError, setCamError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [form, setForm] = React.useState({
    name: '',
    place: 'Грядка',
  });

  React.useEffect(() => {
    let stopped = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError('Браузер не открыл веб-камеру. Откройте страницу в Chrome или Edge.');
        return;
      }
      try {
        const stream = await startPcCamera(videoRef.current);
        if (stopped) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        setLive(true);
      } catch {
        setCamError('Камера не включилась. Нажмите на замок слева в адресной строке и разрешите камеру для этого сайта, затем обновите страницу.');
      }
    })();
    return () => {
      stopped = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const shoot = async () => {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    setBusy(true);
    const analysis = await analyzeFrame(canvasFromVideo(video));
    const scan = { id: Date.now().toString(), timestamp: new Date().toISOString(), ...analysis };
    onAdd({
      name: form.name.trim() || `Участок ${count + 1}`,
      culture: 'all',
      place: form.place,
      area: '',
      scan,
    });
    setForm((prev) => ({ ...prev, name: '' }));
    setBusy(false);
  };

  return (
    <aside className="camera-panel">
      <p className="eyebrow">Камера</p>
      <h2>Новый участок</h2>
      <p className="form-hint">ИИ сам определит растение. Заражение уйдёт в учёт и на платформу.</p>
      <div className={`viewfinder ${live ? 'is-live' : ''}`}>
        <video ref={videoRef} autoPlay muted playsInline />
        {live && <span className="live-tag">В эфире</span>}
        {!live && <div className="viewfinder-fallback">{camError || 'Включаем камеру…'}</div>}
        {busy && <div className="scan-line" />}
      </div>
      <label className="field">
        <span>Название</span>
        <input
          placeholder="Можно оставить пустым"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
      </label>
      <label className="field">
        <span>Место</span>
        <select value={form.place} onChange={(event) => setForm({ ...form, place: event.target.value })}>
          {PLACES.map((place) => <option key={place}>{place}</option>)}
        </select>
      </label>
      <button className="btn" type="button" onClick={shoot} disabled={!live || busy}>
        {busy ? 'Добавляю…' : 'Снять и добавить'}
      </button>
    </aside>
  );
}

function PlotScanner({ plot, onBack, onDelete, onSaveScan }) {
  const videoRef = React.useRef(null);
  const streamRef = React.useRef(null);
  const fileRef = React.useRef(null);
  const [live, setLive] = React.useState(false);
  const [camError, setCamError] = React.useState('');
  const [phase, setPhase] = React.useState('idle');
  const [step, setStep] = React.useState(0);
  const [result, setResult] = React.useState(null);

  React.useEffect(() => {
    let stopped = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError('Этот браузер не даёт живую камеру. Снимите фото кнопкой «Камера» — на телефоне откроется камера.');
        return;
      }
      try {
        const stream = await startPcCamera(videoRef.current);
        if (stopped) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        setLive(true);
      } catch {
        setCamError('Камера компьютера не включилась. Разрешите её в адресной строке и обновите страницу.');
      }
    })();
    return () => {
      stopped = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const reveal = async (canvas) => {
    setPhase('scanning');
    setResult(null);
    setStep(0);
    const analysis = await analyzeFrame(canvas);
    const scan = { id: Date.now().toString(), timestamp: new Date().toISOString(), ...analysis };
    for (let index = 1; index <= 4; index += 1) {
      await wait(420);
      setStep(index);
    }
    setResult(scan);
    setPhase('result');
    onSaveScan(scan);
  };

  const captureLive = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setCamError('Камера ещё не дала кадр. Подождите секунду или снимите фото.');
      return;
    }
    await reveal(canvasFromVideo(video));
  };

  const onFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      reveal(canvasFromImage(img));
    };
    img.src = url;
  };

  return (
    <div className="scanner">
      <button className="back-link" onClick={onBack}>Назад к участкам</button>
      <div className="scanner-head">
        <p className="eyebrow">{plot.scans?.[0]?.plant || 'ИИ определит по кадру'} · {plot.place}</p>
        <h1>{plot.name}</h1>
      </div>

      <div className="viewfinder">
        {phase !== 'result' && (
          <video ref={videoRef} autoPlay muted playsInline />
        )}
        {phase === 'result' && result?.image && (
          <>
            <img src={result.image} alt="Кадр осмотра" />
            {result.boxes.map((box, index) => (
              <div
                key={`${box.x}-${box.y}-${index}`}
                className="lesion-box"
                style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }}
              >
                <span>очаг {index + 1}</span>
              </div>
            ))}
          </>
        )}
        {!live && phase !== 'result' && (
          <div className="viewfinder-fallback">
            {camError || 'Включаем камеру…'}
          </div>
        )}
        {phase === 'scanning' && <div className="scan-line" />}
      </div>

      {phase === 'scanning' && (
        <ol className="pipeline">
          {['Кадр получен', 'Отделяем лист от фона', 'Красим желтизну, бурые зоны и налёт', 'Собираем очаги в рамки', 'Ставим диагноз'].map((label, index) => (
            <li key={label} className={index <= step ? 'done' : ''}>{label}</li>
          ))}
        </ol>
      )}

      {phase !== 'scanning' && (
        <div className="camera-buttons">
          <button className="btn" onClick={captureLive} disabled={!live}>
            {phase === 'result' ? 'Снять ещё раз с камеры' : 'Распознать с камеры'}
          </button>
          <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
            Снять или загрузить фото
          </button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
          <div className="demo-row">
            <button className="btn btn-ghost" onClick={() => reveal(renderSample('sick'))}>Пример больного листа</button>
            <button className="btn btn-ghost" onClick={() => reveal(renderSample('healthy'))}>Пример здорового</button>
          </div>
        </div>
      )}

      {phase === 'result' && result && <Diagnosis result={result} culture={result.plant || 'Культура не определена'} />}

      <button className="text-danger" onClick={onDelete}>Удалить участок</button>
    </div>
  );
}

function Diagnosis({ result, culture }) {
  const title = result.status === 'healthy'
    ? 'Здоровое растение'
    : result.status === 'unknown'
      ? 'Лист не попал в кадр'
      : result.disease;

  return (
      <div className="diag-card">
      <p className="eyebrow">{result.plant || culture}</p>
      {result.status === 'diseased' && <p className="sent-note">Заражение отправлено в платформу</p>}
      <p className="form-hint">{result.source === 'openrouter' ? 'Ответ модели OpenRouter' : 'Модель не ответила, показан локальный разбор кадра'}</p>
      <div className="diag-head">
        <h2>{title}</h2>
        <span className={`badge ${result.status === 'diseased' ? 'diseased' : result.status === 'healthy' ? 'healthy' : 'unknown'}`}>
          {result.status === 'diseased' ? 'Болезнь' : result.status === 'healthy' ? 'Норма' : 'Повторить'}
        </span>
      </div>
      <div className="stat-row">
        <div><span>Уверенность</span><b>{Math.round(result.confidence * 100)}%</b></div>
        <div><span>Тяжесть</span><b>{result.severity ? SEVERITY[result.severity] : '—'}</b></div>
        <div><span>Очаги</span><b>{result.summary?.lesions ?? 0}</b></div>
      </div>

      <div className="map-block">
        <div className="map-caption">Что увидела камера</div>
        <div className="colormap" style={{ gridTemplateColumns: `repeat(${GRID.cols}, 1fr)` }}>
          {result.cells.map((tone, index) => (
            <i key={index} style={{ background: TONE_COLOR[tone] || TONE_COLOR['.'] }} />
          ))}
        </div>
        <div className="legend">
          <span><i style={{ background: TONE_COLOR.g }} /> лист</span>
          <span><i style={{ background: TONE_COLOR.y }} /> желтизна</span>
          <span><i style={{ background: TONE_COLOR.b }} /> некроз</span>
          <span><i style={{ background: TONE_COLOR.w }} /> налёт</span>
        </div>
      </div>

      <ol className="narrative">
        {result.narrative.map((line) => <li key={line}>{line}</li>)}
      </ol>
      <div className="result-recommendation">
        <p><strong>Что делать</strong></p>
        <p>{result.recommendation}</p>
      </div>
    </div>
  );
}

function Reports({ plots, onOpen }) {
  const rows = plots.flatMap((plot) => (plot.scans || []).map((scan) => ({ ...scan, plot })));
  rows.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return (
    <section className="home-board reports">
      <div className="board-head">
        <div>
          <p className="eyebrow">История</p>
          <h1>Учёт</h1>
        </div>
        <div className="metrics">
          <div><b>{rows.length}</b><span>снимков</span></div>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="empty-state">
          <p>Осмотров ещё нет. Добавьте участок камерой на главной.</p>
        </div>
      ) : (
        <div className="report-table">
          <div className="report-row report-head">
            <span>Участок</span>
            <span>Растение</span>
            <span>Результат</span>
            <span>Платформа</span>
          </div>
          {rows.map((scan) => (
            <button key={scan.id} className="report-row" onClick={() => onOpen(scan.plot.id)}>
              <strong>{scan.plot.name}</strong>
              <span>{scan.plant || '—'}</span>
              <span className={`badge ${scan.status}`}>
                {scan.status === 'healthy' && 'Здорово'}
                {scan.status === 'diseased' && (scan.disease || 'Болезнь')}
                {scan.status === 'unknown' && 'Нет листа'}
              </span>
              <span>{scan.status === 'diseased' ? 'Отправлено' : '—'}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export default App;
