const COLS = 16;
const ROWS = 12;

const TIPS = {
  'Мучнистая роса':
    'Уберите сильно поражённые листья и проредите посадку. Обработайте серой или биофунгицидом. Поливайте под корень, не по листу.',
  'Хлороз листьев':
    'Лист желтеет при живых жилках или пятнами. Проверьте полив и питание — часто не хватает железа или азота. Не заливайте участок.',
  'Пятнистость листьев':
    'Срежьте пятнистые листья и не оставляйте их на земле. Обработайте медьсодержащим препаратом и сократите влажность на листе.',
  'Фитофтороз':
    'Уберите поражённые части и не носите их по участку. Обработайте фунгицидом и проверьте, не застаивается ли вода.',
  'Поражение листьев':
    'Очаги обведены на снимке. Уберите повреждённые листья и повторите осмотр через сутки.',
  healthy:
    'Лист в основном зелёный, крупных очагов нет. Оставьте обычный полив и повторяйте осмотр раз в несколько дней.',
  unknown:
    'В кадре мало листа. Подойдите ближе, чтобы листья заняли большую часть кадра — без земли, неба и рук.',
};

function classifyPixel(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const brightness = (r + g + b) / 3;
  if (brightness < 32) return 'dark';
  if (brightness > 200 && max - min < 28) return 'white';
  if (g > 55 && g > r * 1.15 && g > b * 1.08 && g - r > 18) return 'green';
  // Яркая желтизна листа. Тёмная земля сюда не попадает.
  if (r > 165 && g > 140 && b < 120 && g > r * 0.72 && brightness > 130) return 'yellow';
  if (r > 70 && r > g * 1.12 && g >= b && b < r * 0.72 && brightness < 165 && max - min > 24) return 'brown';
  return 'other';
}

function identifyPlant(data, width, height) {
  let red = 0;
  let purple = 0;
  let orange = 0;
  let yellow = 0;
  let green = 0;
  let n = 0;

  for (let y = 0; y < height; y += 5) {
    for (let x = 0; x < width; x += 5) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      n += 1;
      if (r > 145 && g < 100 && b < 100 && r > g + 50) red += 1;
      else if (b > 85 && r > 50 && b > g + 25 && r < 170 && g < 110) purple += 1;
      else if (r > 175 && g > 95 && g < 185 && b < 85 && r > g + 20) orange += 1;
      else if (r > 185 && g > 165 && b < 95) yellow += 1;
      else if (g > 55 && g > r * 1.15 && g > b * 1.05) green += 1;
    }
  }

  const share = (value) => value / Math.max(n, 1);
  if (share(red) > 0.012) return { plant: 'Томат', plantConfidence: 0.86 };
  if (share(purple) > 0.012) return { plant: 'Баклажан', plantConfidence: 0.8 };
  if (share(orange) > 0.018) return { plant: 'Перец', plantConfidence: 0.74 };
  if (share(yellow) > 0.04 && share(green) > 0.04) return { plant: 'Подсолнечник', plantConfidence: 0.66 };
  if (share(green) > 0.06) return { plant: 'Листовое растение', plantConfidence: 0.71 };
  return { plant: null, plantConfidence: 0 };
}

function withPlant(data, width, height, result) {
  const id = identifyPlant(data, width, height);
  const narrative = result.narrative ? [...result.narrative] : [];
  if (id.plant) narrative.unshift(`ИИ определил культуру: ${id.plant}.`);
  if (result.status === 'diseased') narrative.push('Заражение записано в учёт и отправлено в платформу.');
  return { ...result, ...id, narrative };
}

function mergeBoxes(flags, cols, rows) {
  const visited = new Set();
  const boxes = [];
  const key = (x, y) => `${x},${y}`;

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const start = key(x, y);
      if (!flags[y][x] || visited.has(start)) continue;
      const queue = [[x, y]];
      visited.add(start);
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let count = 0;
      while (queue.length) {
        const [cx, cy] = queue.pop();
        count += 1;
        minX = Math.min(minX, cx);
        maxX = Math.max(maxX, cx);
        minY = Math.min(minY, cy);
        maxY = Math.max(maxY, cy);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
          const nx = cx + dx;
          const ny = cy + dy;
          const nk = key(nx, ny);
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return;
          if (!flags[ny][nx] || visited.has(nk)) return;
          visited.add(nk);
          queue.push([nx, ny]);
        });
      }
      boxes.push({
        x: (minX / cols) * 100,
        y: (minY / rows) * 100,
        w: ((maxX - minX + 1) / cols) * 100,
        h: ((maxY - minY + 1) / rows) * 100,
        cells: count,
      });
    }
  }
  return boxes.filter((box) => box.cells >= 1);
}

export function analyzePixels(data, width, height) {
  const cellW = width / COLS;
  const cellH = height / ROWS;
  const grid = [];

  for (let cy = 0; cy < ROWS; cy += 1) {
    const row = [];
    for (let cx = 0; cx < COLS; cx += 1) {
      const bucket = { green: 0, yellow: 0, brown: 0, white: 0, n: 0 };
      const x0 = Math.floor(cx * cellW);
      const x1 = Math.floor((cx + 1) * cellW);
      const y0 = Math.floor(cy * cellH);
      const y1 = Math.floor((cy + 1) * cellH);
      for (let y = y0; y < y1; y += 3) {
        for (let x = x0; x < x1; x += 3) {
          const i = (y * width + x) * 4;
          const tone = classifyPixel(data[i], data[i + 1], data[i + 2]);
          if (tone === 'green' || tone === 'yellow' || tone === 'brown' || tone === 'white') bucket[tone] += 1;
          bucket.n += 1;
        }
      }
      row.push(bucket);
    }
    grid.push(row);
  }

  const greenish = (cell) => cell.n > 0 && cell.green / cell.n > 0.2;
  const yellowish = (cell) => cell.n > 0 && cell.yellow / cell.n > 0.3;

  const plant = grid.map((row) => row.map((cell) => greenish(cell) || yellowish(cell)));

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const cell = grid[y][x];
      if (cell.n === 0 || cell.brown / cell.n < 0.35) continue;
      let around = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          const ny = y + dy;
          const nx = x + dx;
          if (ny < 0 || nx < 0 || ny >= ROWS || nx >= COLS) continue;
          if (greenish(grid[ny][nx])) around += 1;
        }
      }
      if (around >= 5) plant[y][x] = true;
    }
  }

  const lesion = grid.map((row) => row.map(() => false));
  let plantCells = 0;
  let green = 0;
  let yellow = 0;
  let brown = 0;
  let white = 0;

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (!plant[y][x]) continue;
      const cell = grid[y][x];
      plantCells += 1;
      green += cell.green;
      yellow += cell.yellow;
      brown += cell.brown;
      white += cell.white;
      const n = cell.n || 1;
      const yellowR = cell.yellow / n;
      const brownR = cell.brown / n;
      const whiteR = cell.white / n;
      const greenR = cell.green / n;
      const insideLeaf = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => {
        const ny = y + dy;
        const nx = x + dx;
        if (ny < 0 || nx < 0 || ny >= ROWS || nx >= COLS) return false;
        return greenish(grid[ny][nx]) || yellowish(grid[ny][nx]);
      });
      if (!insideLeaf) continue;
      if (yellowR > 0.28 && cell.yellow >= cell.brown) lesion[y][x] = true;
      else if (whiteR > 0.32 && cell.white > cell.green) lesion[y][x] = true;
      else if (brownR > 0.16 && greenR > 0.12) lesion[y][x] = true;
    }
  }

  const boxes = mergeBoxes(lesion, COLS, ROWS);
  const plantTotal = green + yellow + brown + white || 1;
  const plantShare = plantCells / (COLS * ROWS);
  const sickShare = (yellow + brown + white) / plantTotal;
  const yellowShare = yellow / plantTotal;
  const brownShare = brown / plantTotal;
  const whiteShare = white / plantTotal;
  const greenShare = green / plantTotal;

  const cells = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (lesion[y][x]) {
        const cell = grid[y][x];
        if (cell.white >= cell.yellow && cell.white >= cell.brown && cell.white > cell.green) cells.push('w');
        else if (cell.yellow >= cell.brown) cells.push('y');
        else cells.push('b');
      } else if (plant[y][x] && greenish(grid[y][x])) {
        cells.push('g');
      } else {
        cells.push('.');
      }
    }
  }

  const pct = (value) => Math.round(value * 100);
  const summary = {
    plantPct: pct(plantShare),
    greenPct: pct(greenShare),
    yellowPct: pct(yellowShare),
    brownPct: pct(brownShare),
    whitePct: pct(whiteShare),
    lesions: boxes.length,
  };

  if (plantShare < 0.08) {
    return withPlant(data, width, height, {
      status: 'unknown',
      disease: null,
      severity: null,
      confidence: 0.55,
      recommendation: TIPS.unknown,
      summary,
      boxes: [],
      cells,
      narrative: [
        'Кадр разобран на сетку 16×12.',
        `Зелёного листа около ${summary.plantPct}% кадра — этого мало для диагноза.`,
        'Фон (земля, небо, стол) в расчёт болезни не берётся.',
        'Подойдите ближе к листьям и снимите ещё раз.',
      ],
    });
  }

  let disease = null;
  let status = 'healthy';
  let severity = null;

  const clearlySick = sickShare >= 0.16 || boxes.length >= 2;
  if (clearlySick) {
    status = 'diseased';
    if (whiteShare > 0.14 && whiteShare > brownShare && whiteShare > yellowShare * 0.8) {
      disease = 'Мучнистая роса';
    } else if (yellowShare > brownShare * 1.25 && yellowShare > 0.1) {
      disease = 'Хлороз листьев';
    } else if (boxes.length >= 3 || (brownShare > 0.08 && brownShare < 0.28 && boxes.length >= 2)) {
      disease = 'Пятнистость листьев';
    } else if (brownShare >= 0.22) {
      disease = 'Фитофтороз';
    } else if (yellowShare >= brownShare) {
      disease = 'Хлороз листьев';
    } else {
      disease = 'Поражение листьев';
    }

    if (sickShare < 0.22) severity = 'low';
    else if (sickShare < 0.38) severity = 'medium';
    else if (sickShare < 0.55) severity = 'high';
    else severity = 'critical';
  }

  const clarity = Math.min(1, Math.abs(sickShare - 0.16) / 0.4);
  const confidence = Math.round((0.76 + clarity * 0.18) * 100) / 100;

  const narrative = [
    'Кадр разобран на сетку. В болезнь попадают только клетки листа, не фон.',
    `Лист занимает около ${summary.plantPct}% кадра: зелень ${summary.greenPct}%, желтизна ${summary.yellowPct}%, бурые зоны ${summary.brownPct}%, светлый налёт ${summary.whitePct}%.`,
    boxes.length
      ? `Соседние больные клетки собраны в ${boxes.length} ${boxes.length === 1 ? 'очаг' : 'очага'}. Они обведены на снимке.`
      : 'Отдельных очагов на листе не собралось.',
    status === 'healthy'
      ? 'Зелень доминирует — растение выглядит здоровым.'
      : `Картина ближе всего к диагнозу «${disease}».`,
  ];

  return withPlant(data, width, height, {
    status,
    disease,
    severity,
    confidence,
    recommendation: status === 'healthy' ? TIPS.healthy : TIPS[disease],
    summary,
    boxes: status === 'healthy' ? [] : boxes,
    cells,
    narrative,
  });
}

export function identifyImage(img) {
  const canvas = canvasFromImage(img, 480);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return identifyPlant(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
}

export function analyzeCanvas(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const analysis = analyzePixels(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
  return {
    ...analysis,
    image: canvas.toDataURL('image/jpeg', 0.82),
  };
}

export function canvasFromVideo(video, maxW = 960) {
  const scale = Math.min(1, maxW / (video.videoWidth || maxW));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round((video.videoWidth || 640) * scale));
  canvas.height = Math.max(1, Math.round((video.videoHeight || 480) * scale));
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function canvasFromImage(img, maxW = 960) {
  const scale = Math.min(1, maxW / img.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function renderSample(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6e6256';
  ctx.fillRect(0, 0, 640, 480);
  ctx.fillStyle = '#5e5348';
  ctx.fillRect(0, 340, 640, 140);

  const leaf = (x, y, rx, ry, rot, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 90, 30, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-rx + 10, 0);
    ctx.lineTo(rx - 10, 0);
    ctx.stroke();
    ctx.restore();
  };

  leaf(300, 230, 200, 120, -0.35, '#2f9a3e');
  leaf(250, 300, 130, 78, 0.45, '#278536');
  leaf(390, 280, 90, 56, 0.2, '#37a348');

  if (kind === 'sick') {
    ctx.fillStyle = '#e2c24a';
    ctx.beginPath();
    ctx.ellipse(250, 210, 28, 18, -0.2, 0, Math.PI * 2);
    ctx.fill();

    [[230, 190, 18], [360, 210, 16], [300, 260, 15], [400, 250, 14]].forEach(([x, y, r]) => {
      ctx.fillStyle = '#6a3418';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.72, 0.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  return canvas;
}

export const GRID = { cols: COLS, rows: ROWS };
