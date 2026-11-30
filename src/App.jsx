import React from 'react';
import './App.css';
import './monitor.css';
import { GRID, analyzeCanvas, identifyImage, canvasFromImage, canvasFromVideo, renderSample } from './vision';

const STORAGE_KEY = 'frctkm-plots-v1';
const PLACES = ['Грядка', 'Теплица', 'Открытый грунт', 'Поле', 'Балкон', 'Другое'];
const INTERVAL_OPTIONS = [5, 15, 30, 60];
const SEVERITY = { low: 'низкая', medium: 'средняя', high: 'высокая', critical: 'критическая' };
const TONE_COLOR = { g: '#41b66b', y: '#efbd4b', b: '#96603c', w: '#dfe6db', '.': '#354139' };

function loadPlots() {
  try { const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(raw) ? raw : []; } catch { return []; }
}
function savePlots(plots) {
  const attempts = [plots, plots.map((plot) => ({ ...plot, scans: (plot.scans || []).map(({ image, ...rest }) => rest) })), plots.map((plot) => ({ ...plot, cover: undefined, scans: (plot.scans || []).map(({ image, cells, ...rest }) => rest) }))];
  attempts.some((attempt) => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(attempt)); return true; } catch { return false; } });
}
function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
async function analyzeFrame(canvas) {
  const local = analyzeCanvas(canvas);
  try {
    const response = await fetch('/api/vision', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: local.image }) });
    const remote = await response.json();
    if (!response.ok) throw new Error(remote.error || 'ИИ не ответил');
    const status = ['healthy', 'diseased', 'unknown'].includes(remote.status) ? remote.status : local.status;
    return { ...local, plant: remote.plant || local.plant, status, disease: status === 'diseased' ? (remote.disease || local.disease) : null, severity: status === 'diseased' ? (remote.severity || local.severity) : null, confidence: typeof remote.confidence === 'number' ? remote.confidence : local.confidence, recommendation: remote.recommendation || local.recommendation, narrative: Array.isArray(remote.narrative) && remote.narrative.length ? remote.narrative : local.narrative, boxes: status === 'diseased' ? local.boxes : [], source: 'openrouter' };
  } catch { return { ...local, source: 'local' }; }
}
async function startPcCamera(video) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 } } });
  video.srcObject = stream; await video.play(); return stream;
}
function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    report: <><path d="M6 3h9l3 3v15H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/></>,
    camera: <><path d="M14.5 6 13 4h-2l-1.5 2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2z"/><circle cx="12" cy="12.5" r="3.5"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    leaf: <><path d="M20 4C10 4 5 8 5 15c0 3 2 5 5 5 7 0 10-7 10-16Z"/><path d="M5 20c3-5 7-8 12-11"/></>,
    scan: <><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3M4 12h16"/></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/></>,
    arrow: <><path d="M19 12H5M11 6l-6 6 6 6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function App() {
  const [plots, setPlots] = React.useState(loadPlots);
  const [tab, setTab] = React.useState('plots');
  const [openId, setOpenId] = React.useState(null);
  const [freshId, setFreshId] = React.useState(null);
  const [monitorId, setMonitorId] = React.useState(null);
  const [monitorStatus, setMonitorStatus] = React.useState('off');
  const [monitorInterval, setMonitorInterval] = React.useState(15);
  const [lastMonitorAt, setLastMonitorAt] = React.useState(null);
  const monitorVideo = React.useRef(null);

  React.useEffect(() => savePlots(plots), [plots]);
  React.useEffect(() => { if (monitorId && !plots.some((plot) => plot.id === monitorId)) setMonitorId(null); }, [plots, monitorId]);

  const saveScan = React.useCallback((plotId, scan) => {
    setPlots((prev) => prev.map((plot) => plot.id === plotId ? { ...plot, cover: scan.image || plot.cover, scans: [scan, ...(plot.scans || [])].slice(0, 100) } : plot));
  }, []);

  React.useEffect(() => {
    if (!monitorId) { setMonitorStatus('off'); return undefined; }
    let stopped = false;
    let stream;
    let timeout;
    let wakeLock;
    const plot = plots.find((item) => item.id === monitorId);
    if (!plot) return undefined;
    const stopTracks = () => stream?.getTracks().forEach((track) => track.stop());
    const runScan = async () => {
      if (stopped) return;
      try {
        if (!monitorVideo.current?.videoWidth) throw new Error('Видеопоток камеры пока недоступен');
        const analysis = await analyzeFrame(canvasFromVideo(monitorVideo.current));
        if (stopped) return;
        const scan = { id: `${Date.now()}`, timestamp: new Date().toISOString(), ...analysis };
        saveScan(plot.id, scan);
        setLastMonitorAt(scan.timestamp);
        if (scan.status === 'diseased' && 'Notification' in window && Notification.permission === 'granted') {
          new Notification(`Обнаружена проблема: ${plot.name}`, { body: `${scan.plant || 'Растение'} · ${scan.disease || 'Нужен осмотр'}` });
        }
      } catch (error) {
        if (!stopped) setMonitorStatus(`error:${error.message || 'Ошибка анализа'}`);
      }
      if (!stopped) timeout = window.setTimeout(runScan, monitorInterval * 60 * 1000);
    };
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Нужен браузер с доступом к камере');
        stream = await startPcCamera(monitorVideo.current);
        if (stopped) { stopTracks(); return; }
        setMonitorStatus('active');
        if ('wakeLock' in navigator) {
          try { wakeLock = await navigator.wakeLock.request('screen'); } catch { /* Wake Lock may be denied by the browser. */ }
        }
        if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
        runScan();
      } catch (error) { if (!stopped) setMonitorStatus(`error:${error.message || 'Не удалось включить камеру'}`); }
    })();
    return () => { stopped = true; window.clearTimeout(timeout); stopTracks(); wakeLock?.release?.(); };
  }, [monitorId, monitorInterval, saveScan]);

  React.useEffect(() => {
    const pending = plots.some((plot) => (plot.scans || []).some((scan) => scan.image && !scan.plant && !scan.plantChecked));
    if (!pending) return undefined;
    let stop = false;
    (async () => {
      const updated = await Promise.all(plots.map(async (plot) => ({ ...plot, scans: await Promise.all((plot.scans || []).map((scan) => new Promise((resolve) => {
        if (scan.plant || scan.plantChecked || !scan.image) { resolve(scan); return; }
        const img = new Image(); img.onload = () => resolve({ ...scan, ...identifyImage(img), plantChecked: true }); img.onerror = () => resolve({ ...scan, plantChecked: true }); img.src = scan.image;
      }))) })));
      if (!stop) setPlots(updated);
    })();
    return () => { stop = true; };
  }, [plots]);

  const openPlot = plots.find((plot) => plot.id === openId) || null;
  const addPlot = ({ scan, ...data }) => {
    const plot = { id: Date.now().toString(), ...data, cover: scan.image, createdAt: new Date().toISOString(), scans: [scan] };
    setPlots((prev) => [plot, ...prev]); setFreshId(plot.id); setOpenId(null); setTab('plots');
  };
  const deletePlot = (id) => { if (monitorId === id) setMonitorId(null); setPlots((prev) => prev.filter((plot) => plot.id !== id)); setOpenId(null); };

  return <div className="app-shell">
    <video ref={monitorVideo} className="monitor-video" autoPlay muted playsInline aria-hidden="true" />
    <aside className="sidebar">
      <button className="logo" onClick={() => { setTab('plots'); setOpenId(null); }} aria-label="На главную"><span><Icon name="leaf" size={21} /></span><strong>AgriLens</strong></button>
      <nav>
        <button className={tab === 'plots' && !openPlot ? 'active' : ''} onClick={() => { setTab('plots'); setOpenId(null); }}><Icon name="grid" /><span>Участки</span></button>
        <button className={tab === 'reports' && !openPlot ? 'active' : ''} onClick={() => { setTab('reports'); setOpenId(null); }}><Icon name="report" /><span>Учёт</span></button>
      </nav>
      <div className="sidebar-bottom"><div className="region-mark">ЧР</div><div><b>Чеченская Республика</b><span>Мониторинг посевов</span></div></div>
    </aside>
    <main className="main-content">
      {openPlot ? <PlotScanner plot={openPlot} onBack={() => setOpenId(null)} onDelete={() => deletePlot(openPlot.id)} onSaveScan={(scan) => saveScan(openPlot.id, scan)} /> : tab === 'plots' ?
        <PlotList plots={plots} freshId={freshId} onAdd={addPlot} onOpen={setOpenId} monitorId={monitorId} setMonitorId={setMonitorId} monitorStatus={monitorStatus} monitorInterval={monitorInterval} setMonitorInterval={setMonitorInterval} lastMonitorAt={lastMonitorAt} /> : <Reports plots={plots} onOpen={setOpenId} />}
    </main>
  </div>;
}

function infectionsOf(plots) { return plots.flatMap((plot) => (plot.scans || []).filter((scan) => scan.status === 'diseased').map((scan) => ({ ...scan, plot }))).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)); }
function PlotList({ plots, freshId, onAdd, onOpen, monitorId, setMonitorId, monitorStatus, monitorInterval, setMonitorInterval, lastMonitorAt }) {
  const alerts = infectionsOf(plots);
  const monitorPlot = plots.find((plot) => plot.id === monitorId);
  const statusError = monitorStatus.startsWith('error:') ? monitorStatus.slice(6) : '';
  return <div className="dashboard">
    <header className="page-header"><div><p className="eyebrow">Панель управления</p><h1>Участки</h1><p className="page-intro">Наблюдайте за здоровьем растений и замечайте изменения вовремя.</p></div><div className="header-metrics"><div><b>{plots.length}</b><span>участков</span></div><div className={alerts.length ? 'has-alert' : ''}><b>{alerts.length}</b><span>сигналов</span></div></div></header>
    <section className={`monitor-banner ${monitorId ? 'monitoring' : ''}`}>
      <div className="monitor-symbol"><Icon name={monitorId ? 'scan' : 'camera'} size={22} /></div>
      <div className="monitor-copy"><span className="monitor-kicker">{monitorId ? (monitorStatus === 'active' ? 'МОНИТОРИНГ АКТИВЕН' : statusError ? 'НУЖНО ПРОВЕРИТЬ' : 'ПОДКЛЮЧАЕМ КАМЕРУ') : 'НЕПРЕРЫВНЫЙ КОНТРОЛЬ'}</span><h2>{monitorId ? `Наблюдение: ${monitorPlot?.name || 'участок'}` : 'Следите за растениями автоматически'}</h2><p>{statusError || (monitorId ? `Кадр анализируется каждые ${monitorInterval} минут. Последняя проверка: ${lastMonitorAt ? new Date(lastMonitorAt).toLocaleTimeString('ru-RU', { hour:'2-digit', minute:'2-digit' }) : 'выполняется'}.` : 'Выберите участок — камера будет делать снимки и анализировать их по расписанию.')}</p></div>
      <div className="monitor-controls">{monitorId ? <><span className={`connection-state ${monitorStatus === 'active' ? 'online' : statusError ? 'offline' : ''}`}><i />{monitorStatus === 'active' ? 'Камера подключена' : statusError ? 'Нет подключения' : 'Подключение…'}</span><button className="monitor-stop" onClick={() => setMonitorId(null)}>Остановить</button></> : <><select aria-label="Участок для мониторинга" value="" onChange={(e) => { if (e.target.value) setMonitorId(e.target.value); }} disabled={!plots.length}><option value="">{plots.length ? 'Выберите участок' : 'Сначала добавьте участок'}</option>{plots.map((plot) => <option key={plot.id} value={plot.id}>{plot.name}</option>)}</select><select aria-label="Интервал анализа" value={monitorInterval} onChange={(e) => setMonitorInterval(Number(e.target.value))}>{INTERVAL_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>Каждые {minutes} мин</option>)}</select></>}</div>
      <p className="monitor-disclaimer">Для непрерывной работы оставьте страницу открытой и устройство подключённым к питанию. Браузер может приостанавливать камеру в фоне или во сне; для настоящего 24/7 нужен отдельный сетевой камерный поток и постоянно работающий сервер.</p>
    </section>
    <div className="dashboard-grid"><CameraAdd count={plots.length} onAdd={onAdd} /><section className="plots-section"><div className="section-head"><div><p className="eyebrow">Все объекты</p><h2>Мои участки</h2></div><span className="updated-label">{plots.length} объектов</span></div>
      {plots.length === 0 ? <div className="empty-state"><span><Icon name="camera" size={28} /></span><h3>Добавьте первый участок</h3><p>Наведите камеру на посадки и сделайте снимок для анализа.</p></div> : <div className="plot-grid">{plots.map((plot) => { const last = plot.scans?.[0]; return <button key={plot.id} className={`plot-card ${freshId === plot.id ? 'fresh' : ''}`} onClick={() => onOpen(plot.id)}><div className="plot-photo">{plot.cover ? <img src={plot.cover} alt="" /> : <div className="photo-placeholder"><Icon name="leaf" size={26} /></div>}{last?.boxes?.map((box, index) => <i key={`${box.x}-${box.y}-${index}`} className="lesion-box" style={{ left:`${box.x}%`, top:`${box.y}%`, width:`${box.w}%`, height:`${box.h}%` }} />)}<span className={`status-pill ${last?.status || 'none'}`}>{last?.status === 'healthy' ? 'Здорово' : last?.status === 'diseased' ? 'Внимание' : last?.status === 'unknown' ? 'Повторить' : 'Нет снимка'}</span></div><div className="plot-card-body"><strong>{plot.name}</strong><p><Icon name="pin" size={14} />{plot.place}</p><div className="plot-footer"><span>{last?.plant || 'Культура не определена'}</span>{last?.timestamp && <time>{new Date(last.timestamp).toLocaleDateString('ru-RU', { day:'numeric', month:'short' })}</time>}</div></div></button>; })}</div>}
      {alerts.length > 0 && <div className="alerts-card"><div className="section-head compact"><div><p className="eyebrow">Последние события</p><h2>Требуют внимания</h2></div></div>{alerts.slice(0,3).map((alert) => <button key={alert.id} className="alert-row" onClick={() => onOpen(alert.plot.id)}>{alert.image ? <img src={alert.image} alt="" /> : <span className="alert-photo" />}<div><strong>{alert.plot.name}</strong><p>{alert.plant || 'Растение'} · {alert.disease}</p></div><time>{new Date(alert.timestamp).toLocaleTimeString('ru-RU', { hour:'2-digit', minute:'2-digit' })}</time></button>)}</div>}
    </section></div>
  </div>;
}

function CameraAdd({ count, onAdd }) {
  const videoRef = React.useRef(null); const streamRef = React.useRef(null);
  const [live, setLive] = React.useState(false); const [camError, setCamError] = React.useState(''); const [busy, setBusy] = React.useState(false); const [form, setForm] = React.useState({ name:'', place:'Грядка' });
  React.useEffect(() => { let stopped = false; (async () => { if (!navigator.mediaDevices?.getUserMedia) { setCamError('Браузер не открыл камеру'); return; } try { const stream = await startPcCamera(videoRef.current); if (stopped) { stream.getTracks().forEach((track) => track.stop()); return; } streamRef.current = stream; setLive(true); } catch { setCamError('Разрешите доступ к камере'); } })(); return () => { stopped = true; streamRef.current?.getTracks().forEach((track) => track.stop()); }; }, []);
  const shoot = async () => { const video = videoRef.current; if (!video?.videoWidth) return; setBusy(true); try { const scan = { id:Date.now().toString(), timestamp:new Date().toISOString(), ...(await analyzeFrame(canvasFromVideo(video))) }; onAdd({ name:form.name.trim() || `Участок ${count + 1}`, culture:'all', place:form.place, area:'', scan }); setForm((prev) => ({ ...prev, name:'' })); } finally { setBusy(false); } };
  return <aside className="camera-card"><div className="camera-head"><div><p className="eyebrow">Быстрое добавление</p><h2>Новый осмотр</h2></div><span className="camera-icon"><Icon name="camera" /></span></div><div className={`viewfinder ${live ? 'is-live' : ''}`}><video ref={videoRef} autoPlay muted playsInline />{live && <span className="live-tag"><i /> Камера активна</span>}{!live && <div className="viewfinder-fallback">{camError || 'Подключение камеры…'}</div>}{busy && <div className="scan-line" />}</div><label className="field"><span>Название участка</span><input placeholder="Например: Северная грядка" value={form.name} onChange={(e) => setForm({ ...form, name:e.target.value })} /></label><label className="field"><span>Тип участка</span><select value={form.place} onChange={(e) => setForm({ ...form, place:e.target.value })}>{PLACES.map((place) => <option key={place}>{place}</option>)}</select></label><button className="primary-button" onClick={shoot} disabled={!live || busy}><Icon name="scan" /><span>{busy ? 'Анализируем…' : 'Сделать снимок'}</span></button></aside>;
}

function PlotScanner({ plot, onBack, onDelete, onSaveScan }) {
  const videoRef = React.useRef(null); const streamRef = React.useRef(null); const fileRef = React.useRef(null);
  const [live, setLive] = React.useState(false); const [camError, setCamError] = React.useState(''); const [phase, setPhase] = React.useState('idle'); const [step, setStep] = React.useState(0); const [result, setResult] = React.useState(null);
  React.useEffect(() => { let stopped = false; (async () => { if (!navigator.mediaDevices?.getUserMedia) { setCamError('Загрузите фото с устройства'); return; } try { const stream = await startPcCamera(videoRef.current); if (stopped) { stream.getTracks().forEach((track) => track.stop()); return; } streamRef.current = stream; setLive(true); } catch { setCamError('Камера недоступна. Можно загрузить фото'); } })(); return () => { stopped = true; streamRef.current?.getTracks().forEach((track) => track.stop()); }; }, []);
  const reveal = async (canvas) => { setPhase('scanning'); setResult(null); setStep(0); const scan = { id:Date.now().toString(), timestamp:new Date().toISOString(), ...(await analyzeFrame(canvas)) }; for (let index=1; index<=4; index+=1) { await wait(380); setStep(index); } setResult(scan); setPhase('result'); onSaveScan(scan); };
  const onFile = (event) => { const file=event.target.files?.[0]; event.target.value=''; if (!file) return; const url=URL.createObjectURL(file); const img=new Image(); img.onload=()=>{ URL.revokeObjectURL(url); reveal(canvasFromImage(img)); }; img.src=url; };
  return <div className="scanner-page"><header className="scanner-header"><button className="back-button" onClick={onBack}><Icon name="arrow" />Назад к участкам</button><div><p className="eyebrow">Осмотр участка</p><h1>{plot.name}</h1></div></header><div className="scanner-layout"><section className="scanner-camera"><div className="viewfinder scanner-viewfinder">{phase !== 'result' && <video ref={videoRef} autoPlay muted playsInline />}{phase === 'result' && result?.image && <><img src={result.image} alt="Кадр осмотра" />{result.boxes?.map((box,index)=><div key={`${box.x}-${box.y}-${index}`} className="lesion-box" style={{left:`${box.x}%`,top:`${box.y}%`,width:`${box.w}%`,height:`${box.h}%`}} />)}</>}{!live && phase !== 'result' && <div className="viewfinder-fallback">{camError || 'Подключение камеры…'}</div>}{phase==='scanning' && <div className="scan-line" />}</div>{phase==='scanning' ? <ol className="pipeline">{['Кадр получен','Выделение растений','Поиск дефектов','Формирование заключения'].map((label,index)=><li key={label} className={index<=step?'done':''}><i>{index+1}</i><span>{label}</span></li>)}</ol> : <div className="camera-actions"><button className="primary-button" onClick={()=>live && reveal(canvasFromVideo(videoRef.current))} disabled={!live}><Icon name="camera" />{phase==='result'?'Новый снимок':'Анализировать кадр'}</button><button className="secondary-button" onClick={()=>fileRef.current?.click()}><Icon name="plus" />Загрузить фото</button><input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile}/><div className="demo-actions"><button onClick={()=>reveal(renderSample('sick'))}>Демо: больной лист</button><button onClick={()=>reveal(renderSample('healthy'))}>Демо: здоровый лист</button></div></div>}</section>{phase==='result' && result ? <Diagnosis result={result}/> : <aside className="scanner-placeholder"><Icon name="scan" size={34}/><h2>Готов к осмотру</h2><p>Сделайте снимок листа крупным планом при хорошем освещении.</p></aside>}</div><button className="text-danger" onClick={onDelete}><Icon name="trash"/>Удалить участок</button></div>;
}
function Diagnosis({ result }) {
  const title=result.status==='healthy'?'Растение здорово':result.status==='unknown'?'Лист не распознан':result.disease;
  return <aside className="diagnosis-card"><div className="diagnosis-status"><span className={`status-dot ${result.status}`}/><div><p>Результат анализа</p><h2>{title}</h2></div></div>{result.status==='diseased'&&<div className="attention-banner">Обнаружено заболевание</div>}<div className="stat-grid"><div><span>Уверенность</span><b>{Math.round(result.confidence*100)}%</b></div><div><span>Тяжесть</span><b>{result.severity?SEVERITY[result.severity]:'—'}</b></div><div><span>Очаги</span><b>{result.summary?.lesions??0}</b></div></div><div className="map-block"><div className="map-head"><span>Карта состояния листа</span><span>{result.plant||'Культура не определена'}</span></div><div className="colormap" style={{gridTemplateColumns:`repeat(${GRID.cols}, 1fr)`}}>{result.cells.map((tone,index)=><i key={index} style={{background:TONE_COLOR[tone]||TONE_COLOR['.']}/>)}</div><div className="legend"><span><i style={{background:TONE_COLOR.g}}/>Здоровая ткань</span><span><i style={{background:TONE_COLOR.y}}/>Желтизна</span><span><i style={{background:TONE_COLOR.b}}/>Некроз</span><span><i style={{background:TONE_COLOR.w}}/>Налёт</span></div></div><ol className="narrative">{result.narrative.map((line)=><li key={line}>{line}</li>)}</ol><div className="recommendation"><p>Рекомендация</p><strong>{result.recommendation}</strong></div></aside>;
}
function Reports({ plots, onOpen }) {
  const rows=plots.flatMap((plot)=>(plot.scans||[]).map((scan)=>({...scan,plot}))).sort((a,b)=>new Date(b.timestamp)-new Date(a.timestamp));
  return <div className="reports-page"><header className="page-header"><div><p className="eyebrow">История осмотров</p><h1>Учёт</h1></div><div className="header-metrics"><div><b>{rows.length}</b><span>снимков</span></div></div></header>{rows.length===0?<div className="empty-state report-empty"><span><Icon name="report" size={28}/></span><h3>Осмотров пока нет</h3><p>Добавьте участок и сделайте первый снимок.</p></div>:<div className="report-table"><div className="report-row report-head"><span>Участок</span><span>Растение</span><span>Результат</span><span>Дата</span></div>{rows.map((scan)=><button key={scan.id} className="report-row" onClick={()=>onOpen(scan.plot.id)}><strong><span className="table-dot"/>{scan.plot.name}</strong><span>{scan.plant||'—'}</span><span className={`table-status ${scan.status}`}>{scan.status==='healthy'?'Здорово':scan.status==='diseased'?(scan.disease||'Болезнь'):'Повторить'}</span><time>{new Date(scan.timestamp).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</time></button>)}</div>}</div>;
}
export default App;
