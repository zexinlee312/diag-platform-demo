import { createToolClient, type DiagHandoffContext, type GlobalContext, type HandoffRecord } from '@diag/sdk';

interface SamplePoint {
  index: number;
  label: string;
  value: number;
  note?: string;
}

interface DistributionDataset {
  fileId: string;
  fileName: string;
  metricName: string;
  unit: string;
  baselineThreshold: number;
  samplingRateHz: number;
  envTag: string;
  series: SamplePoint[];
}

const PRESET_DATASETS: DistributionDataset[] = [
  {
    fileId: 'file_latency_dist_01',
    fileName: 'gateway_bucket_distribution.json',
    metricName: '网关延迟分布样本',
    unit: 'ms',
    baselineThreshold: 100,
    samplingRateHz: 1000,
    envTag: 'default-local-analyzer',
    series: [45, 52, 68, 84, 118, 152, 95, 72, 60, 134, 178, 88].map((value, index) => ({
      index,
      label: `B${index + 1}`,
      value,
      note: value > 100 ? '超默认基线' : '正常',
    })),
  },
  {
    fileId: 'file_mem_rss_02',
    fileName: 'redis_rss_distribution.json',
    metricName: 'Redis RSS 分片占比',
    unit: '%',
    baselineThreshold: 80,
    samplingRateHz: 50,
    envTag: 'redis-cluster-01',
    series: [62, 65, 71, 83, 89, 77, 74, 86, 92, 68].map((value, index) => ({
      index,
      label: `Shard-${index}`,
      value,
    })),
  },
];

const client = createToolClient('tool-terminal');
let currentCtx: GlobalContext = client.getContext();
let dataset: DistributionDataset = structuredClone(PRESET_DATASETS[0]);
let lastResolvedHandoffId = '';

const ctxInfoEl = document.getElementById('ctx-info') as HTMLElement;
const inputHandoffId = document.getElementById('input-handoff-id') as HTMLInputElement;
const presetSelect = document.getElementById('preset-select') as HTMLSelectElement;
const fileInput = document.getElementById('file-input') as HTMLInputElement;
const contextPanelEl = document.getElementById('context-panel') as HTMLElement;
const cpHeaderEl = document.getElementById('cp-header') as HTMLElement;
const cpTtlEl = document.getElementById('cp-ttl') as HTMLElement;
const cpSummaryEl = document.getElementById('cp-summary') as HTMLElement;
const cpGridEl = document.getElementById('cp-grid') as HTMLElement;

const statCountEl = document.getElementById('stat-count') as HTMLElement;
const statThresholdEl = document.getElementById('stat-threshold') as HTMLElement;
const statP95El = document.getElementById('stat-p95') as HTMLElement;
const statRatioEl = document.getElementById('stat-ratio') as HTMLElement;
const chartTitleEl = document.getElementById('chart-title') as HTMLElement;
const envPillEl = document.getElementById('env-pill') as HTMLElement;
const barChartSvg = document.getElementById('bar-chart') as unknown as SVGSVGElement;
const chartTooltipEl = document.getElementById('chart-tooltip') as HTMLElement;
const sampleTbody = document.getElementById('sample-tbody') as HTMLElement;
const statusBarEl = document.getElementById('status-bar') as HTMLElement;

const modalEl = document.getElementById('handoff-modal') as HTMLElement;
const mFilename = document.getElementById('m-filename') as HTMLInputElement;
const mEnvTag = document.getElementById('m-env-tag') as HTMLInputElement;
const mThreshold = document.getElementById('m-threshold') as HTMLInputElement;
const mSummary = document.getElementById('m-summary') as HTMLTextAreaElement;

function setStatus(text: string): void {
  const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  statusBarEl.textContent = `[${ts}] ${text}`;
}

function normalizeJsonDataset(raw: unknown, fileName = 'custom_b.json'): DistributionDataset {
  if (Array.isArray(raw)) {
    const series = raw.map((item, idx) => {
      if (typeof item === 'number') return { index: idx, label: `#${idx}`, value: item };
      const obj = (item || {}) as Record<string, unknown>;
      const numVal = Number(obj.value ?? obj.latencyMs ?? obj.y ?? 0);
      return {
        index: idx,
        label: String(obj.label ?? obj.time ?? `#${idx}`),
        value: Number.isFinite(numVal) ? numVal : 0,
        note: obj.note ? String(obj.note) : undefined,
      };
    });
    const avg = series.reduce((a, b) => a + b.value, 0) / Math.max(1, series.length);
    return {
      fileId: `file_b_${Date.now().toString(36)}`,
      fileName,
      metricName: '自定义 JSON 分布分析',
      unit: 'ms',
      baselineThreshold: Number((avg * 1.25).toFixed(1)),
      samplingRateHz: 1000,
      envTag: 'local-upload',
      series,
    };
  }
  const obj = (raw || {}) as Record<string, unknown>;
  const rawSeries = Array.isArray(obj.series)
    ? obj.series
    : Array.isArray(obj.data)
      ? obj.data
      : [];
  const base = normalizeJsonDataset(rawSeries, String(obj.fileName || fileName));
  return {
    fileId: String(obj.fileId || base.fileId),
    fileName: String(obj.fileName || fileName),
    metricName: String(obj.metricName || base.metricName),
    unit: String(obj.unit || 'ms'),
    baselineThreshold: Number(obj.baselineThreshold ?? obj.baseline ?? base.baselineThreshold),
    samplingRateHz: Number(obj.samplingRateHz ?? 1000),
    envTag: String(obj.envTag || base.envTag),
    series: base.series,
  };
}

function renderBarChart(): void {
  const pts = dataset.series;
  const dark = currentCtx.theme === 'dark';
  const W = 680;
  const H = 250;
  const pad = { top: 22, right: 20, bottom: 32, left: 48 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  if (pts.length === 0) {
    barChartSvg.innerHTML = `<text x="340" y="125" text-anchor="middle" fill="${
      dark ? '#c4c7c5' : '#444746'
    }" font-size="13">当前 JSON 无样本数据</text>`;
    return;
  }

  const maxVal = Math.max(...pts.map((p) => p.value), dataset.baselineThreshold * 1.15, 1);
  const yOf = (v: number) => pad.top + ((maxVal - v) / maxVal) * plotH;
  const baseY = yOf(0);

  const gridColor = dark ? '#333537' : '#e8eaed';
  const textColor = dark ? '#c4c7c5' : '#5f6368';
  const okColor = dark ? '#a8c7fa' : '#0b57d0';
  const errColor = dark ? '#f2b8b5' : '#b3261e';

  const parts: string[] = [];

  for (let i = 0; i <= 4; i++) {
    const v = (maxVal * i) / 4;
    const y = yOf(v);
    parts.push(
      `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(
        1
      )}" stroke="${gridColor}" stroke-width="1" />`
    );
    parts.push(
      `<text x="${pad.left - 8}" y="${(y + 4).toFixed(
        1
      )}" text-anchor="end" font-size="10" fill="${textColor}">${Number(v.toFixed(1))}</text>`
    );
  }

  const slotW = plotW / pts.length;
  const barW = Math.max(8, Math.min(34, slotW * 0.65));

  pts.forEach((p, idx) => {
    const x = pad.left + idx * slotW + (slotW - barW) / 2;
    const y = yOf(p.value);
    const h = Math.max(2, baseY - y);
    const isOver = p.value > dataset.baselineThreshold;

    parts.push(
      `<rect data-idx="${idx}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(
        1
      )}" height="${h.toFixed(1)}" rx="4" fill="${
        isOver ? errColor : okColor
      }" style="cursor:pointer" />`
    );

    if (pts.length <= 16 || idx % Math.ceil(pts.length / 8) === 0) {
      parts.push(
        `<text x="${(x + barW / 2).toFixed(1)}" y="${
          H - 10
        }" text-anchor="middle" font-size="10" fill="${textColor}">${p.label}</text>`
      );
    }
  });

  // 环境基线阈值线（置于柱条之上）
  const thY = yOf(dataset.baselineThreshold);
  parts.push(
    `<line x1="${pad.left}" y1="${thY.toFixed(1)}" x2="${W - pad.right}" y2="${thY.toFixed(
      1
    )}" stroke="${errColor}" stroke-width="1.8" stroke-dasharray="6,4" />`
  );
  parts.push(
    `<text x="${W - pad.right - 4}" y="${Math.max(14, thY - 5).toFixed(
      1
    )}" text-anchor="end" font-size="10" font-weight="700" fill="${errColor}">环境基线阈值: ${
      dataset.baselineThreshold
    } ${dataset.unit}</text>`
  );

  barChartSvg.innerHTML = parts.join('');

  barChartSvg.querySelectorAll('rect[data-idx]').forEach((rect) => {
    rect.addEventListener('mouseenter', () => {
      const idx = Number(rect.getAttribute('data-idx'));
      const p = pts[idx];
      if (!p) return;
      const diff = (p.value - dataset.baselineThreshold).toFixed(1);
      const sign = p.value > dataset.baselineThreshold ? `+${diff}` : diff;
      chartTooltipEl.textContent = `[#${p.index}] ${p.label} · 数值 ${p.value} ${dataset.unit} (相对环境阈值 ${sign} ${dataset.unit})`;
    });
  });
}

function renderAll(): void {
  const pts = dataset.series;
  const sorted = [...pts.map((p) => p.value)].sort((a, b) => a - b);
  const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
  const overCount = pts.filter((p) => p.value > dataset.baselineThreshold).length;
  const ratio = pts.length ? ((overCount / pts.length) * 100).toFixed(1) : '0.0';

  statCountEl.textContent = `${pts.length} 点`;
  statThresholdEl.textContent = `${dataset.baselineThreshold} ${dataset.unit}`;
  statP95El.textContent = `${p95.toFixed(1)} ${dataset.unit}`;
  statRatioEl.textContent = `${ratio}% (${overCount}/${pts.length})`;

  chartTitleEl.textContent = `${dataset.metricName} · ${dataset.fileName}`;
  envPillEl.textContent = `环境: ${dataset.envTag} · ${dataset.samplingRateHz} Hz`;

  renderBarChart();

  sampleTbody.innerHTML = '';
  pts.forEach((p) => {
    const isOver = p.value > dataset.baselineThreshold;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>#${p.index} (${p.label})</td>
      <td><b>${p.value}</b> ${dataset.unit}</td>
      <td>${
        isOver
          ? `<span class="badge-err">超阈值 (+${(p.value - dataset.baselineThreshold).toFixed(1)})</span>`
          : '<span class="badge-ok">正常</span>'
      }</td>
    `;
    sampleTbody.appendChild(tr);
  });
}

function renderReceivedContextCard(rec: HandoffRecord): void {
  const env = ((rec.context.extra || {}).environment || {}) as Record<string, unknown>;
  const filters = (rec.context.filters || {}) as Record<string, unknown>;
  const range = rec.context.focus?.rowRange;

  contextPanelEl.classList.add('visible');
  cpHeaderEl.textContent = `已通过上下文 ID (${rec.handoffId}) 从主应用后端拉取完整分析上下文`;
  cpTtlEl.textContent = `来源: ${rec.sourceToolId} · 有效期至 ${new Date(
    rec.expiresAt
  ).toLocaleString('zh-CN', { hour12: false })}`;
  cpSummaryEl.textContent = `A 应用诊断结论：${rec.summary || rec.context.findings?.summary || '(无)'}`;

  const fields: Array<[string, string]> = [
    ['目标文件', `${rec.fileName || rec.fileId} (${rec.fileId})`],
    ['环境 · 集群 / 节点', `${String(env.cluster || filters.cluster || '-')} / ${String(env.node || filters.node || '-')}`],
    ['环境 · 运行标签', String(env.envTag || '-')],
    ['环境 · 采样频率', `${String(env.samplingRateHz ?? '-')} Hz`],
    ['环境 · 告警基线阈值', `${String(env.baselineThreshold ?? filters.baselineThreshold ?? '-')} ${String(env.unit || '')}`],
    ['关注切片区间', range ? `[#${range[0]} ~ #${range[1]}]` : '全量'],
  ];

  cpGridEl.innerHTML = fields
    .map(
      ([k, v]) =>
        `<div class="ctx-item"><div class="ctx-k">${k}</div><div class="ctx-v">${v}</div></div>`
    )
    .join('');
}

async function loadHandoffById(handoffId: string): Promise<void> {
  if (!handoffId.trim()) return;
  const trimmed = handoffId.trim();
  inputHandoffId.value = trimmed;
  setStatus(`正在直调 GET /api/workspace/handoffs/${trimmed} 获取完整上下文...`);

  try {
    const res = await fetch(`/api/workspace/handoffs/${encodeURIComponent(trimmed)}`);
    const body = (await res.json()) as { code: number; message: string; data: HandoffRecord };
    if (!res.ok || body.code !== 0) {
      throw new Error(body?.message || `HTTP ${res.status}`);
    }
    const rec = body.data;
    const env = ((rec.context.extra || {}).environment || {}) as Record<string, unknown>;
    const filters = (rec.context.filters || {}) as Record<string, unknown>;
    const samples = (rec.context.findings?.suspectSamples || []) as Array<Record<string, unknown>>;

    renderReceivedContextCard(rec);

    dataset = {
      fileId: rec.fileId,
      fileName: rec.fileName || rec.fileId,
      metricName: String(env.metricName || rec.context.findings?.anomalyType || '跨应用交接 JSON 分布分析'),
      unit: String(env.unit || 'ms'),
      baselineThreshold: Number(env.baselineThreshold ?? filters.baselineThreshold ?? 100),
      samplingRateHz: Number(env.samplingRateHz ?? 1000),
      envTag: String(env.envTag || 'from-tool-inspector'),
      series: samples.map((s, idx) => ({
        index: Number(s.index ?? idx),
        label: String(s.label ?? `#${idx}`),
        value: Number(s.value ?? 0),
        note: s.note ? String(s.note) : undefined,
      })),
    };

    renderAll();
    setStatus(
      `已通过 ${trimmed} 还原来自 ${rec.sourceToolId} 的上下文（阈值=${dataset.baselineThreshold}${dataset.unit}），完成分布绘图`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    setStatus(`拉取上下文失败: ${msg}`);
    client.notify('error', `拉取上下文失败: ${msg}`);
  }
}

function openReverseModal(): void {
  mFilename.value = dataset.fileName;
  mEnvTag.value = `${dataset.envTag} (verified-by-B)`;
  mThreshold.value = String(dataset.baselineThreshold);
  mSummary.value = `分析台 B 已核查 ${dataset.series.length} 个样本，建议分析台 A 按阈值 ${dataset.baselineThreshold}${dataset.unit} 复核时序波形。`;
  modalEl.classList.add('open');
}

async function submitReverseHandoff(): Promise<void> {
  const threshold = Number(mThreshold.value) || dataset.baselineThreshold;
  const ctxPayload: DiagHandoffContext = {
    target: {
      fileId: dataset.fileId,
      fileName: mFilename.value.trim() || dataset.fileName,
      format: 'json',
    },
    focus: { rowRange: [0, Math.max(0, dataset.series.length - 1)] },
    filters: { cluster: currentCtx.cluster, node: currentCtx.node, baselineThreshold: threshold },
    findings: {
      anomalyType: dataset.metricName,
      severity: dataset.series.some((p) => p.value > threshold) ? 'warning' : 'info',
      summary: mSummary.value.trim(),
      suspectSamples: dataset.series.map((p) => ({
        index: p.index,
        label: p.label,
        value: p.value,
        note: p.note || '',
      })),
    },
    extra: {
      environment: {
        cluster: currentCtx.cluster,
        node: currentCtx.node,
        envTag: mEnvTag.value.trim(),
        samplingRateHz: dataset.samplingRateHz,
        baselineThreshold: threshold,
        unit: dataset.unit,
        metricName: dataset.metricName,
      },
    },
  };

  try {
    const res = await fetch('/api/workspace/handoffs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceToolId: 'tool-terminal',
        targetToolId: 'tool-inspector',
        context: ctxPayload,
      }),
    });
    const body = (await res.json()) as { code: number; message: string; data: HandoffRecord };
    if (!res.ok || body.code !== 0) throw new Error(body?.message || `HTTP ${res.status}`);
    modalEl.classList.remove('open');
    client.notify('success', `B 已存证上下文 ${body.data.handoffId}，跳转分析台 A`);
    client.navigateToTool('tool-inspector', { handoffId: body.data.handoffId, from: 'tool-terminal' });
  } catch (err) {
    client.notify('error', `保存失败: ${err instanceof Error ? err.message : String(err)}`);
  }
}

PRESET_DATASETS.forEach((ds, idx) => {
  const opt = document.createElement('option');
  opt.value = String(idx);
  opt.textContent = ds.fileName;
  presetSelect.appendChild(opt);
});

presetSelect.addEventListener('change', () => {
  const chosen = PRESET_DATASETS[Number(presetSelect.value)];
  if (chosen) {
    dataset = structuredClone(chosen);
    contextPanelEl.classList.remove('visible');
    renderAll();
    setStatus(`已切换内置 JSON 文件: ${dataset.fileName}`);
  }
});

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    dataset = normalizeJsonDataset(parsed, file.name);
    contextPanelEl.classList.remove('visible');
    renderAll();
    setStatus(`已解析本地 JSON 文件 "${file.name}" (${dataset.series.length} 点)`);
  } catch (err) {
    client.notify('error', `JSON 解析失败: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    fileInput.value = '';
  }
});

document.getElementById('btn-fetch-handoff')?.addEventListener('click', () => {
  void loadHandoffById(inputHandoffId.value);
});
document.getElementById('btn-open-handoff')?.addEventListener('click', openReverseModal);
document.getElementById('btn-close-modal')?.addEventListener('click', () => modalEl.classList.remove('open'));
document.getElementById('btn-cancel-modal')?.addEventListener('click', () => modalEl.classList.remove('open'));
document.getElementById('btn-submit-handoff')?.addEventListener('click', () => void submitReverseHandoff());

client.onContextChange((ctx) => {
  currentCtx = ctx;
  document.body.classList.toggle('dark', ctx.theme === 'dark');
  ctxInfoEl.textContent = `集群: ${ctx.cluster} | 节点: ${ctx.node} | 窗口: ${ctx.timeRange}`;
  renderBarChart();
});

client.onNavParams((params) => {
  if (params.handoffId && params.handoffId !== lastResolvedHandoffId) {
    lastResolvedHandoffId = params.handoffId;
    void loadHandoffById(params.handoffId);
  }
});

renderAll();
