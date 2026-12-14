import { createToolClient, type DiagHandoffContext, type GlobalContext, type HandoffRecord } from '@diag/sdk';

interface SeriesPoint {
  index: number;
  label: string;
  value: number;
  note?: string;
}

interface JsonDataset {
  fileId: string;
  fileName: string;
  metricName: string;
  unit: string;
  baselineThreshold: number;
  samplingRateHz: number;
  envTag: string;
  series: SeriesPoint[];
}

const PRESET_DATASETS: JsonDataset[] = [
  {
    fileId: 'file_latency_20261214',
    fileName: 'telemetry_latency_20261214.json',
    metricName: 'Upstream P99 请求延迟',
    unit: 'ms',
    baselineThreshold: 120,
    samplingRateHz: 1000,
    envTag: 'k8s-prod-canary / linux-6.8 / prometheus-v2',
    series: [
      42, 46, 51, 48, 55, 62, 58, 138, 165, 92, 64, 59, 61, 74, 188, 245, 210, 112, 68, 54, 49, 52,
      142, 57,
    ].map((value, index) => ({
      index,
      label: `14:${String(10 + index).padStart(2, '0')}`,
      value,
      note: value > 120 ? '连接池等待超时尖峰' : '正常响应',
    })),
  },
  {
    fileId: 'file_cpu_steal_20261214',
    fileName: 'node_cpu_steal_20261214.json',
    metricName: 'CPU 综合负载与 Steal 占比',
    unit: '%',
    baselineThreshold: 75,
    samplingRateHz: 200,
    envTag: 'baremetal-ecs / kernel-5.15 / ebpf-exporter',
    series: [
      34, 38, 41, 45, 52, 68, 79, 86, 91, 72, 58, 49, 44, 53, 82, 88, 63, 47, 42, 39,
    ].map((value, index) => ({
      index,
      label: `T+${index * 5}s`,
      value,
      note: value > 75 ? '宿主机 CPU 抢占超阈值' : '平稳运行',
    })),
  },
  {
    fileId: 'file_sensor_vib_20261214',
    fileName: 'sensor_vibration_hz.json',
    metricName: '高速采样振动幅度',
    unit: 'mm/s',
    baselineThreshold: 4.5,
    samplingRateHz: 4000,
    envTag: 'edge-daq-gw02 / fpga-v3 / fft-window-1024',
    series: [
      1.8, 2.1, 1.9, 2.4, 3.1, 5.2, 6.8, 4.9, 2.7, 2.2, 2.0, 2.5, 3.4, 5.9, 7.4, 6.1, 3.2, 2.4, 2.1,
      1.9,
    ].map((value, index) => ({
      index,
      label: `#${index}`,
      value,
      note: value > 4.5 ? '谐振波峰超限' : '基线波动',
    })),
  },
];

const client = createToolClient('tool-inspector');
let currentCtx: GlobalContext = client.getContext();
let dataset: JsonDataset = structuredClone(PRESET_DATASETS[0]);
let lastResolvedHandoffId = '';

const ctxInfoEl = document.getElementById('ctx-info') as HTMLElement;
const presetSelect = document.getElementById('preset-select') as HTMLSelectElement;
const fileInput = document.getElementById('file-input') as HTMLInputElement;
const rawEditorCard = document.getElementById('raw-editor-card') as HTMLElement;
const rawTextarea = document.getElementById('raw-json-textarea') as HTMLTextAreaElement;
const receivedBannerEl = document.getElementById('received-ctx-banner') as HTMLElement;
const statCountEl = document.getElementById('stat-count') as HTMLElement;
const statAvgEl = document.getElementById('stat-avg') as HTMLElement;
const statMaxEl = document.getElementById('stat-max') as HTMLElement;
const statAnomaliesEl = document.getElementById('stat-anomalies') as HTMLElement;
const chartTitleEl = document.getElementById('chart-title') as HTMLElement;
const envPillEl = document.getElementById('env-pill') as HTMLElement;
const lineChartSvg = document.getElementById('line-chart') as unknown as SVGSVGElement;
const chartTooltipEl = document.getElementById('chart-tooltip') as HTMLElement;
const anomalyTbody = document.getElementById('anomaly-tbody') as HTMLElement;
const statusBarEl = document.getElementById('status-bar') as HTMLElement;

const modalEl = document.getElementById('handoff-modal') as HTMLElement;
const mTargetTool = document.getElementById('m-target-tool') as HTMLSelectElement;
const mFilename = document.getElementById('m-filename') as HTMLInputElement;
const mCluster = document.getElementById('m-cluster') as HTMLInputElement;
const mNode = document.getElementById('m-node') as HTMLInputElement;
const mEnvTag = document.getElementById('m-env-tag') as HTMLInputElement;
const mRate = document.getElementById('m-rate') as HTMLInputElement;
const mThreshold = document.getElementById('m-threshold') as HTMLInputElement;
const mUnit = document.getElementById('m-unit') as HTMLInputElement;
const mSliceStart = document.getElementById('m-slice-start') as HTMLInputElement;
const mSliceEnd = document.getElementById('m-slice-end') as HTMLInputElement;
const mSummary = document.getElementById('m-summary') as HTMLTextAreaElement;

function setStatus(text: string): void {
  const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  statusBarEl.textContent = `[${ts}] ${text}`;
}

function normalizeParsedJson(raw: unknown, fallbackFileName = 'custom_upload.json'): JsonDataset {
  if (Array.isArray(raw)) {
    const series: SeriesPoint[] = raw.map((item, idx) => {
      if (typeof item === 'number') {
        return { index: idx, label: `#${idx}`, value: item };
      }
      const obj = (item || {}) as Record<string, unknown>;
      const numVal = Number(obj.value ?? obj.latencyMs ?? obj.y ?? obj.val ?? 0);
      return {
        index: idx,
        label: String(obj.label ?? obj.time ?? obj.ts ?? `#${idx}`),
        value: Number.isFinite(numVal) ? numVal : 0,
        note: obj.note ? String(obj.note) : obj.msg ? String(obj.msg) : undefined,
      };
    });
    const avg = series.reduce((acc, p) => acc + p.value, 0) / Math.max(1, series.length);
    return {
      fileId: `file_upload_${Date.now().toString(36)}`,
      fileName: fallbackFileName,
      metricName: '自定义 JSON 数值序列',
      unit: 'unit',
      baselineThreshold: Number((avg * 1.35).toFixed(2)),
      samplingRateHz: 1000,
      envTag: 'custom-json-upload',
      series,
    };
  }

  const obj = (raw || {}) as Record<string, unknown>;
  const rawSeries = Array.isArray(obj.series)
    ? obj.series
    : Array.isArray(obj.data)
      ? obj.data
      : Array.isArray(obj.points)
        ? obj.points
        : [];
  const baseDataset = normalizeParsedJson(rawSeries, String(obj.fileName || fallbackFileName));
  const env = (obj.env || {}) as Record<string, unknown>;
  return {
    fileId: String(obj.fileId || baseDataset.fileId),
    fileName: String(obj.fileName || fallbackFileName),
    metricName: String(obj.metricName || obj.title || baseDataset.metricName),
    unit: String(obj.unit || env.unit || 'ms'),
    baselineThreshold: Number(obj.baselineThreshold ?? obj.baseline ?? baseDataset.baselineThreshold),
    samplingRateHz: Number(obj.samplingRateHz ?? env.samplingRateHz ?? 1000),
    envTag: String(obj.envTag ?? env.envTag ?? 'custom-json-analysis'),
    series: baseDataset.series,
  };
}

function renderLineChart(): void {
  const pts = dataset.series;
  const dark = currentCtx.theme === 'dark';
  const W = 680;
  const H = 250;
  const pad = { top: 20, right: 20, bottom: 32, left: 48 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  if (pts.length === 0) {
    lineChartSvg.innerHTML = `<text x="340" y="125" text-anchor="middle" fill="${
      dark ? '#c4c7c5' : '#444746'
    }" font-size="13">当前 JSON 无有效数据点</text>`;
    return;
  }

  const vals = pts.map((p) => p.value);
  const maxVal = Math.max(...vals, dataset.baselineThreshold * 1.15);
  const minVal = Math.min(0, ...vals);
  const span = Math.max(1e-6, maxVal - minVal);

  const xOf = (i: number) =>
    pts.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (pts.length - 1)) * plotW;
  const yOf = (v: number) => pad.top + ((maxVal - v) / span) * plotH;

  const gridColor = dark ? '#333537' : '#e8eaed';
  const textColor = dark ? '#c4c7c5' : '#5f6368';
  const lineColor = dark ? '#a8c7fa' : '#0b57d0';
  const errColor = dark ? '#f2b8b5' : '#b3261e';

  const parts: string[] = [];

  // 水平网格线
  for (let i = 0; i <= 4; i++) {
    const val = minVal + (span * i) / 4;
    const y = yOf(val);
    parts.push(
      `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(
        1
      )}" stroke="${gridColor}" stroke-width="1" />`
    );
    parts.push(
      `<text x="${pad.left - 8}" y="${(y + 4).toFixed(
        1
      )}" text-anchor="end" font-size="10" fill="${textColor}">${Number(val.toFixed(1))}</text>`
    );
  }

  // 基线阈值线
  const thY = yOf(dataset.baselineThreshold);
  parts.push(
    `<line x1="${pad.left}" y1="${thY.toFixed(1)}" x2="${W - pad.right}" y2="${thY.toFixed(
      1
    )}" stroke="${errColor}" stroke-width="1.5" stroke-dasharray="5,4" />`
  );
  parts.push(
    `<text x="${W - pad.right - 4}" y="${Math.max(14, thY - 5).toFixed(
      1
    )}" text-anchor="end" font-size="10" font-weight="600" fill="${errColor}">阈值 ${
      dataset.baselineThreshold
    } ${dataset.unit}</text>`
  );

  // 折线路径
  const pathD = pts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(idx).toFixed(1)} ${yOf(p.value).toFixed(1)}`)
    .join(' ');
  parts.push(`<path d="${pathD}" fill="none" stroke="${lineColor}" stroke-width="2.2" />`);

  // X轴刻度
  const step = Math.max(1, Math.ceil(pts.length / 8));
  pts.forEach((p, idx) => {
    if (idx % step === 0 || idx === pts.length - 1) {
      parts.push(
        `<text x="${xOf(idx).toFixed(1)}" y="${
          H - 10
        }" text-anchor="middle" font-size="10" fill="${textColor}">${p.label}</text>`
      );
    }
  });

  // 数据点
  pts.forEach((p, idx) => {
    const isErr = p.value > dataset.baselineThreshold;
    const cx = xOf(idx).toFixed(1);
    const cy = yOf(p.value).toFixed(1);
    parts.push(
      `<circle data-idx="${idx}" cx="${cx}" cy="${cy}" r="${isErr ? 4.8 : 3.2}" fill="${
        isErr ? errColor : lineColor
      }" stroke="${dark ? '#131314' : '#ffffff'}" stroke-width="1.5" style="cursor:pointer" />`
    );
  });

  lineChartSvg.innerHTML = parts.join('');

  lineChartSvg.querySelectorAll('circle[data-idx]').forEach((circle) => {
    circle.addEventListener('mouseenter', () => {
      const idx = Number(circle.getAttribute('data-idx'));
      const p = pts[idx];
      if (!p) return;
      chartTooltipEl.textContent = `[#${p.index}] ${p.label} · 采样值: ${p.value} ${
        dataset.unit
      } (${p.value > dataset.baselineThreshold ? '超过基线阈值' : '正常'}) ${
        p.note ? `· ${p.note}` : ''
      }`;
    });
    circle.addEventListener('click', () => {
      const idx = Number(circle.getAttribute('data-idx'));
      openHandoffModal(Math.max(0, idx - 2), Math.min(pts.length - 1, idx + 3));
    });
  });
}

function renderAll(): void {
  const pts = dataset.series;
  const vals = pts.map((p) => p.value);
  const min = vals.length ? Math.min(...vals) : 0;
  const max = vals.length ? Math.max(...vals) : 0;
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const anomalies = pts.filter((p) => p.value > dataset.baselineThreshold);

  statCountEl.textContent = `${pts.length} 点`;
  statAvgEl.textContent = `${avg.toFixed(1)} / ${min.toFixed(1)} ${dataset.unit}`;
  statMaxEl.textContent = `${max.toFixed(1)} ${dataset.unit}`;
  statAnomaliesEl.textContent = `${anomalies.length} 处`;

  chartTitleEl.textContent = `${dataset.metricName} (${dataset.fileName})`;
  envPillEl.textContent = `${dataset.samplingRateHz} Hz · 阈值 ${dataset.baselineThreshold} ${dataset.unit}`;
  rawTextarea.value = JSON.stringify(dataset, null, 2);

  renderLineChart();

  anomalyTbody.innerHTML = '';
  if (anomalies.length === 0) {
    anomalyTbody.innerHTML = `<tr><td colspan="3" style="text-align:center;opacity:0.7">暂无超阈值异常点</td></tr>`;
    return;
  }

  for (const pt of anomalies) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>#${pt.index} (${pt.label})</td>
      <td><span class="badge-err">${pt.value} ${dataset.unit}</span></td>
      <td></td>
    `;
    const btn = document.createElement('button');
    btn.textContent = '切片送 B 分析 →';
    btn.addEventListener('click', () => {
      openHandoffModal(
        Math.max(0, pt.index - 2),
        Math.min(pts.length - 1, pt.index + 3),
        `发现索引 #${pt.index} (${pt.label}) 达到 ${pt.value}${dataset.unit}，超出基线 ${dataset.baselineThreshold}${dataset.unit}`
      );
    });
    tr.lastElementChild?.appendChild(btn);
    anomalyTbody.appendChild(tr);
  }
}

function openHandoffModal(sliceStart?: number, sliceEnd?: number, customSummary?: string): void {
  const anomalies = dataset.series.filter((p) => p.value > dataset.baselineThreshold);
  const defaultStart =
    sliceStart ?? (anomalies.length > 0 ? Math.max(0, anomalies[0].index - 2) : 0);
  const defaultEnd =
    sliceEnd ??
    (anomalies.length > 0
      ? Math.min(dataset.series.length - 1, anomalies[anomalies.length - 1].index + 1)
      : Math.max(0, dataset.series.length - 1));

  mFilename.value = dataset.fileName;
  mCluster.value = currentCtx.cluster;
  mNode.value = currentCtx.node;
  mEnvTag.value = dataset.envTag;
  mRate.value = String(dataset.samplingRateHz);
  mThreshold.value = String(dataset.baselineThreshold);
  mUnit.value = dataset.unit;
  mSliceStart.value = String(defaultStart);
  mSliceEnd.value = String(defaultEnd);
  mSummary.value =
    customSummary ||
    `[${dataset.fileName}] 检测到 ${anomalies.length} 个采样点超出基线阈值 ${dataset.baselineThreshold}${dataset.unit}，移交分析台 B 进行分布与阈值分析。`;

  modalEl.classList.add('open');
}

function closeHandoffModal(): void {
  modalEl.classList.remove('open');
}

async function submitHandoff(): Promise<void> {
  const targetToolId = mTargetTool.value || 'tool-terminal';
  const start = Math.max(0, Number(mSliceStart.value) || 0);
  const end = Math.max(start, Number(mSliceEnd.value) || dataset.series.length - 1);
  const threshold = Number(mThreshold.value);
  const rate = Number(mRate.value) || dataset.samplingRateHz;
  const unit = mUnit.value.trim() || dataset.unit;
  const envTag = mEnvTag.value.trim() || dataset.envTag;
  const cluster = mCluster.value.trim() || currentCtx.cluster;
  const node = mNode.value.trim() || currentCtx.node;
  const fileName = mFilename.value.trim() || dataset.fileName;

  const slicedPoints = dataset.series.slice(start, end + 1);
  const contextPayload: DiagHandoffContext = {
    target: {
      fileId: dataset.fileId,
      fileName,
      format: 'json',
      sizeBytes: new Blob([JSON.stringify(dataset)]).size,
    },
    focus: {
      rowRange: [start, end],
      columns: ['index', 'label', 'value', 'note'],
      highlightKeys: [dataset.metricName],
    },
    filters: {
      cluster,
      node,
      timeRange: currentCtx.timeRange,
      baselineThreshold: threshold,
    },
    findings: {
      anomalyType: dataset.metricName,
      severity: dataset.series.some((p) => p.value > threshold) ? 'critical' : 'info',
      summary: mSummary.value.trim(),
      suspectSamples: slicedPoints.map((p) => ({
        index: p.index,
        label: p.label,
        value: p.value,
        note: p.note || '',
      })),
    },
    globalContext: {
      ...currentCtx,
      cluster,
      node,
    },
    extra: {
      environment: {
        cluster,
        node,
        timeRange: currentCtx.timeRange,
        envTag,
        samplingRateHz: rate,
        baselineThreshold: threshold,
        unit,
        metricName: dataset.metricName,
      },
    },
  };

  setStatus('正在直接调用 POST /api/workspace/handoffs 保存分析上下文...');
  try {
    const res = await fetch('/api/workspace/handoffs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceToolId: 'tool-inspector',
        targetToolId,
        context: contextPayload,
      }),
    });
    const body = (await res.json()) as { code: number; message: string; data: HandoffRecord };
    if (!res.ok || body.code !== 0) {
      throw new Error(body?.message || `HTTP ${res.status}`);
    }

    const handoffId = body.data.handoffId;
    closeHandoffModal();
    setStatus(
      `已保存上下文至后端 PostgreSQL，返回 handoffId=${handoffId} → 正在通知主应用打开 ${targetToolId}`
    );
    client.notify('success', `已生成上下文 ID: ${handoffId}，正在跳转分析台 B`);
    client.navigateToTool(targetToolId, {
      handoffId,
      fileId: body.data.fileId,
      from: 'tool-inspector',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    setStatus(`保存上下文失败: ${msg}`);
    client.notify('error', `保存上下文失败: ${msg}`);
  }
}

async function restoreFromHandoffId(handoffId: string): Promise<void> {
  setStatus(`正在通过 handoffId=${handoffId} 直调主应用后端拉取上下文...`);
  try {
    const res = await fetch(`/api/workspace/handoffs/${encodeURIComponent(handoffId)}`);
    const body = (await res.json()) as { code: number; message: string; data: HandoffRecord };
    if (!res.ok || body.code !== 0) {
      throw new Error(body?.message || `HTTP ${res.status}`);
    }
    const rec = body.data;
    const env = ((rec.context.extra || {}).environment || {}) as Record<string, unknown>;
    const samples = (rec.context.findings?.suspectSamples || []) as Array<Record<string, unknown>>;

    receivedBannerEl.style.display = 'block';
    receivedBannerEl.innerHTML =
      `<b>[已接收来自 ${rec.sourceToolId} 的上下文]</b> 句柄: <code>${rec.handoffId}</code> · ` +
      `文件: <code>${rec.fileName || rec.fileId}</code> · 环境: <code>${String(
        env.envTag || '-'
      )}</code> (${String(env.samplingRateHz || '-')}Hz, 阈值=${String(
        env.baselineThreshold ?? '-'
      )}${String(env.unit || '')})<br/>结论: ${rec.summary || ''}`;

    if (samples.length > 0) {
      dataset = {
        fileId: rec.fileId,
        fileName: rec.fileName || rec.fileId,
        metricName: String(env.metricName || rec.context.findings?.anomalyType || '还原 JSON 序列'),
        unit: String(env.unit || 'ms'),
        baselineThreshold: Number(env.baselineThreshold ?? 100),
        samplingRateHz: Number(env.samplingRateHz ?? 1000),
        envTag: String(env.envTag || 'restored-context'),
        series: samples.map((s, idx) => ({
          index: Number(s.index ?? idx),
          label: String(s.label ?? `#${idx}`),
          value: Number(s.value ?? 0),
          note: s.note ? String(s.note) : undefined,
        })),
      };
      renderAll();
    }
    setStatus(`已成功从后端还原上下文 ${handoffId} 并完成 JSON 时序重绘`);
  } catch (err) {
    setStatus(`拉取上下文失败: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// 初始化预设列表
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
    receivedBannerEl.style.display = 'none';
    renderAll();
    setStatus(`已切换内置 JSON 文件: ${dataset.fileName}`);
  }
});

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    dataset = normalizeParsedJson(parsed, file.name);
    receivedBannerEl.style.display = 'none';
    renderAll();
    setStatus(`已解析本地 JSON 文件 "${file.name}" (${dataset.series.length} 个点)`);
  } catch (err) {
    client.notify('error', `JSON 文件解析失败: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    fileInput.value = '';
  }
});

document.getElementById('btn-toggle-raw')?.addEventListener('click', () => {
  const showing = rawEditorCard.style.display === 'block';
  rawEditorCard.style.display = showing ? 'none' : 'block';
});

document.getElementById('btn-apply-raw')?.addEventListener('click', () => {
  try {
    const parsed = JSON.parse(rawTextarea.value);
    dataset = normalizeParsedJson(parsed, dataset.fileName);
    renderAll();
    setStatus(`已根据编辑的 JSON 重新渲染图表 (${dataset.series.length} 点)`);
  } catch (err) {
    client.notify('error', `JSON 语法错误: ${err instanceof Error ? err.message : String(err)}`);
  }
});

document.getElementById('btn-open-handoff')?.addEventListener('click', () => openHandoffModal());
document.getElementById('btn-close-modal')?.addEventListener('click', closeHandoffModal);
document.getElementById('btn-cancel-modal')?.addEventListener('click', closeHandoffModal);
document.getElementById('btn-submit-handoff')?.addEventListener('click', () => void submitHandoff());

client.onContextChange((ctx) => {
  currentCtx = ctx;
  document.body.classList.toggle('dark', ctx.theme === 'dark');
  ctxInfoEl.textContent = `集群: ${ctx.cluster} | 节点: ${ctx.node} | 窗口: ${ctx.timeRange}`;
  renderLineChart();
});

client.onNavParams((params) => {
  if (params.handoffId && params.handoffId !== lastResolvedHandoffId) {
    lastResolvedHandoffId = params.handoffId;
    void restoreFromHandoffId(params.handoffId);
  }
});

renderAll();
