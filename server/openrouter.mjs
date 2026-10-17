const DEFAULT_MODEL = 'openrouter/free';

const PROMPT = `Ты агроном. По фото определи культуру и состояние растения.
Ответь только JSON без пояснений:
{
  "plant": "название культуры по-русски или null, если растения нет",
  "status": "healthy" | "diseased" | "unknown",
  "disease": "название болезни по-русски или null",
  "severity": "low" | "medium" | "high" | "critical" | null,
  "confidence": 0.0,
  "recommendation": "один короткий совет по-русски",
  "narrative": ["что на фото", "какая культура", "есть ли заражение"]
}
Правила: status=unknown, если листа почти нет. status=healthy, если очагов нет — не выдумывай болезнь. status=diseased только при видимых пятнах, желтизне, налёте или гнили.`;

function parseModelJson(text) {
  const cleaned = String(text || '').replace(/```json|```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Модель не вернула JSON');
  return JSON.parse(cleaned.slice(start, end + 1));
}

function normalize(raw) {
  const status = ['healthy', 'diseased', 'unknown'].includes(raw.status) ? raw.status : 'unknown';
  const severity = ['low', 'medium', 'high', 'critical'].includes(raw.severity) ? raw.severity : null;
  const confidence = Number(raw.confidence);
  return {
    plant: raw.plant || null,
    status,
    disease: status === 'diseased' ? (raw.disease || 'Поражение листьев') : null,
    severity: status === 'diseased' ? (severity || 'medium') : null,
    confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0.7,
    recommendation: raw.recommendation || 'Повторите снимок крупнее, по листу.',
    narrative: Array.isArray(raw.narrative) ? raw.narrative.map(String).slice(0, 5) : [],
    source: 'openrouter',
  };
}

export async function analyzePlantPhoto(image, apiKey, model = DEFAULT_MODEL) {
  if (!apiKey) throw new Error('Нет ключа OpenRouter');
  if (!image || typeof image !== 'string' || !image.startsWith('data:image/')) {
    throw new Error('Нужен снимок');
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:5174',
      'X-Title': 'Garden Monitor',
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: PROMPT },
            { type: 'image_url', image_url: { url: image } },
          ],
        },
      ],
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || `OpenRouter ${response.status}`;
    throw new Error(message);
  }

  const text = payload?.choices?.[0]?.message?.content;
  return normalize(parseModelJson(text));
}
