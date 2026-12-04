<template>
  <div
    class="print-app"
    :class="{ 'is-over': state.draggingOver }"
    @dragenter.prevent="onDragEnter"
    @dragover.prevent="onDragOver"
    @dragleave="onDragLeave"
    @drop.prevent="onDrop"
  >
    <section class="toolbar">
      <div class="toolbar-row">
        <div class="actions">
          <span class="add-split">
            <a-button type="primary" @click="opendir('file')">
              <template #icon><folder-open-outlined /></template>
              添加图片
            </a-button>
            <a-dropdown v-model:open="addMenuOpen" placement="bottomLeft" trigger="click">
              <a-button type="primary" class="add-caret" aria-label="选择文件夹">
                <down-outlined />
              </a-button>
              <template #overlay>
                <a-menu @click="onAddMenu">
                  <a-menu-item key="file">选择图片</a-menu-item>
                  <a-menu-item key="directory">选择文件夹</a-menu-item>
                </a-menu>
              </template>
            </a-dropdown>
          </span>
          <a-button @click="openFetch">
            <template #icon><link-outlined /></template>
            抓取网页
          </a-button>
          <a-button @click="openEditor">
            <template #icon><edit-outlined /></template>
            图片编辑
          </a-button>
          <a-button @click="openPhone">
            <template #icon><mobile-outlined /></template>
            手机传图
          </a-button>
          <span class="split" aria-hidden="true" />
          <a-dropdown :disabled="state.fileList.length < 2">
            <a-button :disabled="state.fileList.length < 2">
              <template #icon><sort-ascending-outlined /></template>
              排序
            </a-button>
            <template #overlay>
              <a-menu @click="handleMenuClick">
                <a-sub-menu key="create" title="创建时间">
                  <a-menu-item key="create,asc">从早到晚</a-menu-item>
                  <a-menu-item key="create,desc">从晚到早</a-menu-item>
                </a-sub-menu>
                <a-sub-menu key="update" title="修改时间">
                  <a-menu-item key="update,asc">从早到晚</a-menu-item>
                  <a-menu-item key="update,desc">从晚到早</a-menu-item>
                </a-sub-menu>
              </a-menu>
            </template>
          </a-dropdown>
          <a-button :disabled="!state.fileList.length" @click="dedupe">
            <template #icon><filter-outlined /></template>
            去重
          </a-button>
          <a-button :disabled="!state.fileList.length" @click="clearAll">
            <template #icon><clear-outlined /></template>
            清空
          </a-button>
        </div>
        <div class="actions">
          <a-tooltip title="转换记录">
            <a-button type="text" class="icon-btn" aria-label="转换记录" @click="openHistory">
              <template #icon><history-outlined /></template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="运行日志">
            <a-button type="text" class="icon-btn" aria-label="运行日志" @click="openLogs">
              <template #icon>
                <svg class="log-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="1" y="2" width="22" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="1.8" />
                  <path d="M5.2 9.2 8.6 12.2 5.2 15.2M11.2 15.2h7.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </template>
            </a-button>
          </a-tooltip>
          <a-tooltip title="设置">
            <a-button type="text" class="icon-btn" aria-label="设置" @click="state.settingsOpen = true">
              <template #icon><setting-outlined /></template>
            </a-button>
          </a-tooltip>
          <a-button
            type="primary"
            :disabled="!state.fileList.length || Boolean(state.outputMode)"
            :loading="state.outputMode === 'preview'"
            @click="openPreview"
          >
            <template #icon><file-pdf-outlined /></template>
            预览
          </a-button>
        </div>
      </div>
      <div class="toolbar-row options">
        <div class="actions">
          <div class="option">
            <span>纸张</span>
            <a-segmented v-model:value="state.pageSize" :options="pageSizeOptions" />
          </div>
          <div class="option">
            <span>方向</span>
            <a-segmented v-model:value="state.layout" :options="layoutOptions" />
          </div>
          <div class="option">
            <span>边距</span>
            <a-segmented v-model:value="state.margin" :options="marginOptions" />
          </div>
          <div class="option">
            <span>排列</span>
            <a-segmented v-model:value="state.stack" :options="stackOptions" />
          </div>
        </div>
        <div class="metrics">
          <div class="metric">
            <strong>{{ state.detectedCount }}</strong>
            <span>检测到</span>
          </div>
          <div class="metric metric-saved">
            <strong>{{ state.fetchedCount }}</strong>
            <span>已抓取</span>
          </div>
          <div class="metric">
            <strong>{{ state.fileList.length }}</strong>
            <span>待打印</span>
          </div>
        </div>
      </div>
    </section>

    <p class="hint">拖拽卡片可以调整打印顺序</p>
    <div v-if="state.phoneConnected" class="phone-live">
      <span class="phone-dot" aria-hidden="true" />
      <strong>{{ state.phoneNames.length > 1 ? state.phoneNames.length + ' 台手机已连接' : (state.phoneNames[0] || '手机') + ' 已连接' }}</strong>
      <span v-if="state.phoneNames.length > 1">{{ state.phoneNames.join('、') }}</span>
      <span v-else>关掉二维码窗口也可以继续传图</span>
      <span v-if="state.phoneCount" class="phone-live-count">已收到 {{ state.phoneCount }} 张</span>
    </div>

    <main class="stage">
      <div v-if="!state.fileList.length" class="empty" @click="opendir('file')">
        <inbox-outlined />
        <strong>把图片拖到这里</strong>
        <span>点击「添加图片」选择图片，右侧箭头可以选择文件夹。支持 JPG、JPEG、PNG、WebP</span>
      </div>

      <VueDraggable
        v-if="state.fileList.length"
        v-model="state.fileList"
        class="grid"
        :class="{ landscape: state.layout === 'landscape' }"
        :animation="180"
        force-fallback
        :fallback-on-body="true"
        filter=".card-tools"
        ghost-class="ghost"
        drag-class="drag-card"
        @start="onStart"
        @end="onEnd"
      >
          <article v-for="(item, i) in state.fileList" :key="item.id" class="card">
            <img
              :src="fileSrc(item.path)"
              :alt="item.name"
              :style="imageStyle(item)"
              loading="lazy"
              decoding="async"
              draggable="false"
            />
            <span class="index">{{ i + 1 }}</span>
            <div class="card-tools" @click.stop>
              <button type="button" title="查看大图" @click="$preview(i, previewList)">
                <eye-outlined />
              </button>
              <button type="button" title="编辑" @click="editAt(i)">
                <edit-outlined />
              </button>
              <button type="button" title="旋转" @click="rotateAt(i)">
                <rotate-right-outlined />
              </button>
              <button type="button" title="移除" @click="removeAt(i)">
                <delete-outlined />
              </button>
            </div>
          </article>
      </VueDraggable>
    </main>

    <a-modal
      v-model:open="state.fetchOpen"
      title="抓取网页图片"
      ok-text="开始抓取"
      cancel-text="取消"
      :width="460"
      :confirm-loading="state.fetchLoading"
      :cancel-button-props="{ disabled: state.fetchLoading }"
      :mask-closable="!state.fetchLoading"
      :keyboard="!state.fetchLoading"
      :closable="!state.fetchLoading"
      @ok="fetchFromUrl"
    >
      <a-input
        ref="urlInput"
        v-model:value="state.pageUrl"
        size="large"
        allow-clear
        :disabled="state.fetchLoading"
        :status="state.fetchError ? 'error' : ''"
        placeholder="粘贴以 http 或 https 开头的链接"
        @pressEnter="fetchFromUrl"
        @change="state.fetchError = ''"
      />
      <div v-if="state.recentUrls.length" class="recent-urls">
        <button
          v-for="item in state.recentUrls"
          :key="item.url"
          type="button"
          :disabled="state.fetchLoading"
          @click="useRecentUrl(item.url)"
        >
          {{ item.url }}
        </button>
      </div>
      <p v-if="state.fetchError" class="fetch-error">{{ state.fetchError }}</p>
      <div v-if="state.fetchLoading || state.fetchText" class="fetch-progress">
        <div class="fetch-status">
          <span>{{ state.fetchText }}</span>
          <strong>{{ state.fetchPercent }}%</strong>
        </div>
        <a-progress
          :percent="state.fetchPercent"
          :show-info="false"
          :status="state.fetchError ? 'exception' : 'active'"
          stroke-color="#1d4ed8"
        />
      </div>
    </a-modal>

    <a-modal v-model:open="state.phoneOpen" title="手机传图" :footer="null" :width="420">
      <div class="phone-box">
        <img v-if="state.phoneQr" class="phone-qr" :src="state.phoneQr" alt="传图二维码" />
        <p v-if="state.phoneHint" class="phone-hint">{{ state.phoneHint }}</p>
        <p v-if="state.phoneError" class="fetch-error">{{ state.phoneError }}</p>
      </div>
    </a-modal>

    <a-modal v-model:open="state.settingsOpen" title="设置" :width="440">
      <template #footer>
        <div class="setting-actions">
          <span class="setting-version">{{ state.version ? `当前版本 v${state.version}` : "当前版本" }}</span>
          <a-button :loading="state.checkingUpdate" @click="checkUpdate">检查更新</a-button>
          <a-button :disabled="state.settingsSaving" @click="state.settingsOpen = false">取消</a-button>
          <a-button type="primary" :loading="state.settingsSaving" @click="saveSettings">保存</a-button>
        </div>
      </template>
      <label class="setting">
        <a-checkbox v-model:checked="settingsDraft.openPdfExternal">通过默认程序打开 PDF</a-checkbox>
        <span>不勾选时，预览在软件内打开。保存后立即生效。</span>
      </label>
      <label class="setting">
        <span class="setting-label">更新代理</span>
        <a-select v-model:value="settingsDraft.updateProxy" class="setting-select" :options="proxyOptions" />
        <span>访问 GitHub 较慢时，用代理检查更新。选「直接连接」则不用代理。保存后立即生效。</span>
      </label>
      <label class="setting">
        <a-checkbox v-model:checked="settingsDraft.checkOnStartup">启动时检查更新</a-checkbox>
      </label>
      <div
        v-if="state.update.status === 'available' || state.update.status === 'downloading' || state.update.status === 'downloaded'"
        class="setting-update"
      >
        <div class="setting-update-row">
          <span v-if="state.update.status === 'downloaded'">v{{ state.update.version }} 已下载，可以重启安装</span>
          <span v-else>正在下载 {{ state.update.version ? `v${state.update.version} ` : "" }}{{ state.update.percent }}%</span>
          <a-button v-if="state.update.status === 'downloaded'" type="primary" size="small" @click="installUpdate">立即重启</a-button>
          <a-button v-else size="small" @click="closeUpdate">取消下载</a-button>
        </div>
        <a-progress
          :percent="state.update.status === 'downloaded' ? 100 : state.update.percent"
          :show-info="false"
          stroke-color="#1d4ed8"
        />
      </div>
    </a-modal>

    <a-drawer
      v-model:open="state.historyOpen"
      root-class-name="history-drawer"
      placement="bottom"
      height="82%"
      title="转换记录"
    >
      <template #extra>
        <a-button type="text" :disabled="!state.history.length" @click="clearHistory">清空</a-button>
      </template>
      <div class="history-panel">
        <aside class="history-side">
          <div class="stat-cards">
            <div>
              <span>今日</span>
              <strong>{{ state.stats.today.sheets }}</strong>
              <em>页 · {{ state.stats.today.ok }} 次</em>
            </div>
            <div>
              <span>本月</span>
              <strong>{{ state.stats.month.sheets }}</strong>
              <em>页 · {{ state.stats.month.ok }} 次</em>
            </div>
            <div>
              <span>累计</span>
              <strong>{{ state.stats.total.sheets }}</strong>
              <em>页 · {{ state.stats.total.ok }} 次</em>
            </div>
          </div>
          <div class="stat-chart">
            <canvas ref="usageChart" />
          </div>
          <p class="stat-meta">
            近 7 天页数 · 本月 A4 {{ state.stats.papers.a4 }} 页 · A3 {{ state.stats.papers.a3 }} 页
            <template v-if="state.stats.month.failed"> · 失败 {{ state.stats.month.failed }} 次</template>
          </p>
        </aside>
        <section class="history-board">
          <p v-if="!state.history.length" class="history-empty">{{ state.stats.total.jobs ? "记录列表是空的" : "还没有转换记录" }}</p>
          <div v-else ref="historyBox" class="history-list" @scroll="onHistoryScroll">
            <div class="history-head">
              <span>时间</span>
              <span>内容</span>
              <span>页数</span>
              <span>大小</span>
              <span>状态</span>
            </div>
            <template v-for="group in historyGroups" :key="group.label">
              <h3 class="history-day">{{ group.label }}</h3>
              <button
                v-for="item in group.items"
                :key="item.id"
                type="button"
                class="history-row"
                :class="[item.status, { openable: item.fileExists }]"
                :disabled="!item.fileExists"
                @click="openSavedPdf(item)"
              >
                <span class="history-time">{{ formatHistoryClock(item.createdAt) }}</span>
                <span class="history-text">
                  {{ historyText(item) }}
                  <small v-if="item.status === 'error' && item.error">{{ item.error }}</small>
                </span>
                <span>{{ item.pageCount || item.pages || 0 }} 页</span>
                <span>{{ item.fileSize ? formatBytes(item.fileSize) : "—" }}</span>
                <span class="history-status">{{ item.fileExists ? "可打开" : item.status === "ok" ? "已生成" : "失败" }}</span>
              </button>
            </template>
            <p v-if="state.historyLoading" class="history-more">正在加载</p>
            <p v-else-if="state.history.length < state.historyTotal" class="history-more">继续下滑加载更早的记录</p>
          </div>
        </section>
      </div>
    </a-drawer>

    <a-drawer
      v-model:open="state.logOpen"
      root-class-name="log-drawer"
      placement="bottom"
      height="82%"
      title="运行日志"
      @after-open-change="onLogOpen"
    >
      <template #extra>
        <span class="log-count">{{ state.logs.length }} 条 · 本次运行</span>
      </template>
      <div ref="logBox" class="log-term">
        <p v-if="!state.logs.length" class="log-empty">这次运行还没有日志</p>
        <div v-for="item in state.logs" :key="item.id" class="log-line" :class="item.level">
          <span class="log-time">{{ item.time }}</span>
          <span class="log-level">{{ logLevelText(item.level) }}</span>
          <span class="log-msg">{{ item.message }}</span>
        </div>
      </div>
    </a-drawer>

    <a-modal
      v-model:open="state.updateOpen"
      title="发现新版本"
      :ok-text="state.update.status === 'downloaded' ? '立即重启' : '正在下载'"
      :cancel-text="state.update.status === 'downloaded' ? '稍后' : '取消下载'"
      :ok-button-props="{ disabled: state.update.status !== 'downloaded' }"
      @ok="installUpdate"
      @cancel="closeUpdate"
    >
      <p v-if="state.update.status !== 'downloaded'" class="update-copy">正在下载 {{ state.update.percent }}%</p>
      <p v-else class="update-copy">v{{ state.update.version }} 已下载，可以重启安装</p>
      <a-progress
        :percent="state.update.status === 'downloaded' ? 100 : state.update.percent"
        :show-info="false"
        stroke-color="#1d4ed8"
      />
    </a-modal>

    <button
      v-if="state.update.status === 'downloaded'"
      type="button"
      class="version-badge"
      @click="installUpdate"
    >
      更新到 v{{ state.update.version }}
    </button>
    <button
      v-else-if="state.update.status === 'downloading' || state.update.status === 'available'"
      type="button"
      class="version-badge"
      @click="state.updateOpen = true"
    >
      {{ state.update.status === 'downloading' ? `正在更新 ${state.update.percent}%` : `v${state.update.version}` }}
    </button>
    <span v-else-if="state.version" class="version-badge">v{{ state.version }}</span>

    <div v-if="state.draggingOver" class="drop-mask">
      <inbox-outlined />
      <span>松开即可添加</span>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { VueDraggable } from "vue-draggable-plus";
import {
  ClearOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  EyeOutlined,
  FilePdfOutlined,
  FilterOutlined,
  HistoryOutlined,
  FolderOpenOutlined,
  InboxOutlined,
  LinkOutlined,
  MobileOutlined,
  RotateRightOutlined,
  SettingOutlined,
  SortAscendingOutlined,
} from "@ant-design/icons-vue";
import { Modal, message } from "ant-design-vue";
import { beginEdit, takeEditResult } from "../edit-session";
import QRCode from "qrcode";
import { IMAGE_EXT, fileName, fileSrc } from "../files";

defineOptions({ name: "Print" });

const router = useRouter();
const pageSizeOptions = [
  { label: "A4", value: "A4" },
  { label: "A3", value: "A3" },
];
const layoutOptions = [
  { label: "纵向", value: "portrait" },
  { label: "横向", value: "landscape" },
];
const marginOptions = [
  { label: "无", value: "none" },
  { label: "小", value: "small" },
];
const stackOptions = [
  { label: "自动", value: "auto" },
  { label: "上下", value: "vertical" },
];

const urlInput = ref(null);
const proxyOptions = [
  { label: "直接连接 GitHub", value: "" },
  { label: "gh-proxy.org", value: "gh-proxy.org" },
  { label: "gh-proxy.com", value: "gh-proxy.com" },
  { label: "ghproxy.net", value: "ghproxy.net" },
  { label: "ghfast.top", value: "ghfast.top" },
];
const settings = reactive({
  openPdfExternal: false,
  updateProxy: "",
  checkOnStartup: true,
});
const settingsDraft = reactive({
  openPdfExternal: false,
  updateProxy: "",
  checkOnStartup: true,
});
let settingsReady = false;
let ignoreUpdate = false;
const addMenuOpen = ref(false);

const state = reactive({
  fileList: [],
  drag: false,
  draggingOver: false,
  outputMode: "",
  version: "",
  update: { status: "", version: "", percent: 0 },
  updateOpen: false,
  settingsOpen: false,
  settingsSaving: false,
  checkingUpdate: false,
  pdfPath: "",
  pdfKey: "",
  fetchOpen: false,
  fetchLoading: false,
  fetchPercent: 0,
  fetchText: "",
  fetchError: "",
  phoneOpen: false,
  phoneConnected: false,
  phoneNames: [],
  phoneUrl: "",
  phoneQr: "",
  phoneHint: "",
  phoneCount: 0,
  phoneError: "",
  detectedCount: 0,
  fetchedCount: 0,
  pageUrl: "",
  pageSize: "A4",
  layout: "portrait",
  margin: "none",
  stack: "auto",
  logOpen: false,
  logs: [],
  historyOpen: false,
  history: [],
  historyTotal: 0,
  historyLoading: false,
  stats: emptyStats(),
  recentUrls: [],
});

const logBox = ref(null);

function scrollLogs() {
  const box = logBox.value;
  if (box) box.scrollTop = 0;
}

function openLogs() {
  state.logOpen = true;
}

function logLevelText(level) {
  if (level === "warn") return "警告";
  if (level === "error") return "错误";
  return "信息";
}

function historyText(item) {
  const file = String(item.filePath || item.summary || "").split(/[/\\]/).pop();
  return file || "PDF";
}

function emptyStats() {
  const span = () => ({ jobs: 0, ok: 0, failed: 0, sheets: 0 });
  return {
    today: span(),
    month: span(),
    total: span(),
    days: [],
    papers: { a4: 0, a3: 0 },
    printers: [],
  };
}

const historyBox = ref(null);
const usageChart = ref(null);
let usageChartInstance = null;

const historyGroups = computed(() => {
  const groups = [];
  for (const item of state.history) {
    const label = historyDayLabel(item.createdAt);
    const last = groups[groups.length - 1];
    if (!last || last.label !== label) groups.push({ label, items: [item] });
    else last.items.push(item);
  }
  return groups;
});

function historyDayLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const start = (day) => new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const diff = Math.round((start(new Date()) - start(date)) / 86400000);
  if (diff === 0) return "今天";
  if (diff === 1) return "昨天";
  const pad = (part) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatHistoryClock(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part) => String(part).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatBytes(size) {
  const bytes = Number(size) || 0;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function drawCharts() {
  usageChartInstance?.destroy();
  usageChartInstance = null;
  if (!usageChart.value) return;
  const { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip } = await import("chart.js");
  Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
  if (!usageChart.value) return;
  usageChartInstance = new Chart(usageChart.value, {
    type: "bar",
    data: {
      labels: state.stats.days.map((day) => day.label),
      datasets: [{
        label: "页数",
        data: state.stats.days.map((day) => day.sheets || 0),
        backgroundColor: "#3b82f6",
        hoverBackgroundColor: "#1d4ed8",
        borderRadius: 8,
        maxBarThickness: 36,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 8 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#172033",
          displayColors: false,
          callbacks: {
            label(item) {
              return `${item.parsed.y} 页`;
            },
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: "#eef2f6" },
          ticks: { precision: 0, color: "#8b95a5", font: { size: 12 } },
        },
        x: {
          border: { display: false },
          grid: { display: false },
          ticks: { color: "#667085", font: { size: 12 } },
        },
      },
    },
  });
}

async function openSavedPdf(item) {
  if (!item?.fileExists || !item.filePath) return;
  try {
    if (settings.openPdfExternal) {
      await window.ipcRenderer?.invoke("open_saved_pdf", item.filePath);
      return;
    }
    state.historyOpen = false;
    await router.push({ path: "/preview", query: { file: item.filePath } });
  } catch {
    message.error("PDF 打开失败");
  }
}

async function loadHistory(reset) {
  if (state.historyLoading) return;
  if (!reset && state.history.length >= state.historyTotal) return;
  state.historyLoading = true;
  const offset = reset ? 0 : state.history.length;
  try {
    const page = await window.ipcRenderer?.invoke("get_print_jobs", offset).catch(() => null);
    const items = Array.isArray(page?.items) ? page.items : [];
    state.historyTotal = items.length ? (Number(page?.total) || 0) : state.history.length;
    state.history = reset ? items : state.history.concat(items);
  } finally {
    state.historyLoading = false;
  }
  nextTick(() => {
    const box = historyBox.value;
    if (box && box.scrollHeight <= box.clientHeight + 8) loadHistory(false);
  });
}

function onHistoryScroll(event) {
  const box = event.target;
  if (!box || state.historyLoading || state.history.length >= state.historyTotal) return;
  if (box.scrollTop + box.clientHeight >= box.scrollHeight - 80) loadHistory(false);
}

async function openHistory() {
  const stats = await window.ipcRenderer?.invoke("get_print_stats").catch(() => null);
  state.stats = stats || emptyStats();
  await loadHistory(true);
  state.historyOpen = true;
  nextTick(() => {
    requestAnimationFrame(drawCharts);
    const box = historyBox.value;
    if (box && box.scrollHeight <= box.clientHeight + 8) loadHistory(false);
  });
}

function clearHistory() {
  Modal.confirm({
    title: "清空转换记录",
    content: "转换记录和对应的 PDF 会删掉。今日、本月和累计的页数会保留。传过来的图片仍在退出时清理。",
    okText: "清空",
    cancelText: "取消",
    onOk: async () => {
      await window.ipcRenderer?.invoke("clear_print_jobs").catch(() => {});
      state.history = [];
      state.historyTotal = 0;
    },
  });
}

function useRecentUrl(url) {
  state.pageUrl = url;
  state.fetchError = "";
}

function onLogOpen(open) {
  if (open) nextTick(scrollLogs);
}

const previewList = computed(() => state.fileList.map((item) => fileSrc(item.path)));

let uid = 0;
let dragDepth = 0;

function settingsPayload() {
  return {
    openPdfExternal: settings.openPdfExternal,
    updateProxy: settings.updateProxy,
    checkOnStartup: settings.checkOnStartup,
    pageSize: state.pageSize,
    layout: state.layout,
    margin: state.margin,
    stack: state.stack,
  };
}

function persistSettings() {
  if (!settingsReady || !window.ipcRenderer) return Promise.resolve();
  return window.ipcRenderer.invoke("save_settings", JSON.stringify(settingsPayload())).catch(() => {});
}

function copySettings(target) {
  target.openPdfExternal = settings.openPdfExternal;
  target.updateProxy = settings.updateProxy;
  target.checkOnStartup = settings.checkOnStartup;
}

async function saveSettings() {
  const previous = {
    openPdfExternal: settings.openPdfExternal,
    updateProxy: settings.updateProxy,
    checkOnStartup: settings.checkOnStartup,
  };
  settings.openPdfExternal = settingsDraft.openPdfExternal;
  settings.updateProxy = settingsDraft.updateProxy;
  settings.checkOnStartup = settingsDraft.checkOnStartup;
  state.settingsSaving = true;
  try {
    if (settingsReady && window.ipcRenderer) {
      await window.ipcRenderer.invoke("save_settings", JSON.stringify(settingsPayload()));
    }
    message.success("已保存，已生效");
    state.settingsOpen = false;
  } catch {
    settings.openPdfExternal = previous.openPdfExternal;
    settings.updateProxy = previous.updateProxy;
    settings.checkOnStartup = previous.checkOnStartup;
    message.error("保存失败");
    return Promise.reject();
  } finally {
    state.settingsSaving = false;
  }
}

async function loadSettings() {
  const saved = await window.ipcRenderer?.invoke("get_settings").catch(() => null);
  if (saved) {
    settings.openPdfExternal = saved.openPdfExternal === true;
    settings.updateProxy = proxyOptions.some((item) => item.value === saved.updateProxy) ? saved.updateProxy : "";
    settings.checkOnStartup = saved.checkOnStartup !== false;
    state.pageSize = saved.pageSize === "A3" ? "A3" : "A4";
    state.layout = saved.layout === "landscape" ? "landscape" : "portrait";
    state.margin = saved.margin === "small" ? "small" : "none";
    state.stack = saved.stack === "vertical" ? "vertical" : "auto";
  }
  settingsReady = true;
  if (state.settingsOpen) copySettings(settingsDraft);
}

onBeforeUnmount(() => {
  usageChartInstance?.destroy();
});

onMounted(() => {
  loadSettings();
  applyPrintEdit();
  window.ipcRenderer?.on("fetch_page_progress", (_event, progress) => {
    state.fetchPercent = progress?.percent || 0;
    state.fetchText = progress?.text || "";
  });
  window.ipcRenderer?.on("app_update", (_event, payload) => {
    const status = payload?.status || "";
    if (status === "cancelled") {
      ignoreUpdate = false;
      state.updateOpen = false;
      state.update = { status: "", version: "", percent: 0 };
      return;
    }
    if (ignoreUpdate && status !== "downloaded") return;
    if (status === "downloaded") ignoreUpdate = false;
    state.update = {
      status,
      version: payload?.version || state.update.version,
      percent: payload?.percent || 0,
    };
    if (state.settingsOpen) state.updateOpen = false;
    else if (status === "available" || status === "downloaded") state.updateOpen = true;
  });
  window.ipcRenderer?.invoke("app_version").then((version) => {
    if (version) state.version = version;
  }).catch(() => {});
  window.ipcRenderer?.invoke("get_logs").then((list) => {
    if (Array.isArray(list)) state.logs = list.slice().reverse();
  }).catch(() => {});
  window.ipcRenderer?.on("session_log", (_event, entry) => {
    if (!entry?.id) return;
    state.logs.unshift(entry);
    if (state.logs.length > 400) state.logs.length = 400;
    if (state.logOpen) nextTick(scrollLogs);
  });
  const phonePending = new Set();
  window.ipcRenderer?.on("phone_transfer", async (_event, payload) => {
    if (payload?.type === "offer" && payload.hash) {
      const exists = phonePending.has(payload.hash) || state.fileList.some((item) => item.hash === payload.hash);
      if (exists) noteSkipped(1);
      else phonePending.add(payload.hash);
      window.ipcRenderer.invoke("phone_transfer_decide", { id: payload.id, keep: !exists });
      return;
    }
    if (payload?.type === "offer-cancel" && payload.hash) {
      phonePending.delete(payload.hash);
      return;
    }
    if (payload?.type === "join" || payload?.type === "clients") {
      const names = Array.isArray(payload.devices) ? payload.devices.filter(Boolean) : [];
      const previous = state.phoneNames.slice();
      state.phoneNames = names;
      state.phoneConnected = names.length > 0;
      if (names.length > previous.length) message.success(`${names[names.length - 1]} 已连接`);
      if (payload.type === "clients" && names.length < previous.length) message.info("一台手机已断开");
      state.phoneHint = `${names.join("、") || "手机"} 已连上。关掉窗口也可以继续传图，图片会直接出现在列表里。`;
      return;
    }
    if (payload?.type === "disconnect") {
      const wasConnected = state.phoneConnected;
      state.phoneConnected = false;
      state.phoneNames = [];
      state.phoneHint = "用小程序扫这个码。手机和电脑要连同一个 Wi-Fi。";
      if (wasConnected) {
        message.info(payload.reason === "idle" ? "超过 30 分钟没有传图，手机连接已结束" : "手机已断开");
      }
      return;
    }
    if (payload?.type === "image" && payload.path) {
      const added = await appendFiles([payload.path]);
      if (payload.hash) phonePending.delete(payload.hash);
      if (!added) {
        if (!state.fileList.some((item) => item.path === payload.path)) {
          window.ipcRenderer.invoke("phone_transfer_discard", payload.path);
        }
        return;
      }
      state.phoneConnected = true;
      state.phoneCount += added;
      state.phoneHint = `已收到 ${state.phoneCount} 张，图片已经出现在列表里`;
    }
  });
  ensurePhone();
});

onActivated(applyPrintEdit);
onDeactivated(() => {
  addMenuOpen.value = false;
  state.phoneOpen = false;
});

watch(() => JSON.stringify(settingsPayload()), persistSettings);

watch(() => state.settingsOpen, (open) => {
  if (!open) return;
  copySettings(settingsDraft);
  state.updateOpen = false;
});

function toItem(filePath) {
  uid += 1;
  return { id: `${Date.now()}-${uid}`, path: filePath, name: fileName(filePath), rotation: 0, hash: "" };
}

let appendQueue = Promise.resolve();
let skippedNotice = 0;
let skippedTimer = 0;

function noteSkipped(count) {
  skippedNotice += count;
  window.clearTimeout(skippedTimer);
  skippedTimer = window.setTimeout(() => {
    const count = skippedNotice;
    skippedNotice = 0;
    if (!count) return;
    message.info(count === 1 ? "这张图片已经在列表里" : `已跳过 ${count} 张重复图片`);
  }, 400);
}

function appendFiles(paths) {
  const run = appendQueue.then(() => appendUnique(paths));
  appendQueue = run.catch(() => 0);
  return run;
}

async function appendUnique(paths) {
  const images = (paths || []).filter((item) => IMAGE_EXT.test(item));
  if (!images.length) {
    if (paths?.length) message.warning("只支持 JPG、JPEG、PNG、WebP 图片");
    return 0;
  }
  const hashes = window.ipcRenderer
    ? await window.ipcRenderer.invoke("image_hashes", images).catch(() => images.map(() => ""))
    : images.map(() => "");
  const seenHash = new Set(state.fileList.map((item) => item.hash).filter(Boolean));
  const seenPath = new Set(state.fileList.map((item) => item.path));
  const fresh = [];
  images.forEach((filePath, index) => {
    const hash = hashes[index] || "";
    if (seenPath.has(filePath) || (hash && seenHash.has(hash))) return;
    seenPath.add(filePath);
    if (hash) seenHash.add(hash);
    const item = toItem(filePath);
    item.hash = hash;
    fresh.push(item);
  });
  const skipped = images.length - fresh.length;
  if (fresh.length) state.fileList.push(...fresh);
  if (skipped) noteSkipped(skipped);
  return fresh.length;
}

function imageStyle(item) {
  const rotation = item.rotation || 0;
  const scale = rotation % 180 === 0 ? 1 : 0.75;
  return { transform: `rotate(${rotation}deg) scale(${scale})` };
}

function rotateAt(index) {
  const item = state.fileList[index];
  item.rotation = ((item.rotation || 0) + 90) % 360;
}

function editAt(index) {
  const item = state.fileList[index];
  if (!item) return;
  beginEdit({
    paths: [item.path],
    index,
    id: item.id,
    source: "print",
  });
  router.push("/edit");
}

function openEditor() {
  beginEdit({ source: "" });
  router.push("/edit");
}

function applyPrintEdit() {
  const saved = takeEditResult();
  if (!saved || saved.source !== "print") return;
  const item = state.fileList.find((file) => file.id === saved.id) || state.fileList[saved.index];
  if (!item || !saved.path) return;
  item.path = saved.path;
  item.rotation = 0;
}

function pdfPayload() {
  return JSON.stringify({
    files: state.fileList.map((item) => ({ path: item.path, rotation: item.rotation || 0 })),
    size: state.pageSize,
    layout: state.layout,
    margin: state.margin,
    stack: state.stack,
  });
}

function paths() {
  return state.fileList.map((item) => item.path);
}

async function paintPhoneQr(url) {
  if (!url) return;
  state.phoneQr = await QRCode.toDataURL(url, {
    margin: 1,
    width: 280,
    errorCorrectionLevel: "M",
  });
}

async function ensurePhone() {
  if (!window.ipcRenderer) return;
  try {
    const session = await window.ipcRenderer.invoke("phone_transfer_start");
    if (session?.url) state.phoneUrl = session.url;
  } catch {
    state.phoneError = "没有可用的局域网地址";
  }
}

async function openPhone() {
  state.phoneError = "";
  state.phoneHint = state.phoneNames.length
    ? `${state.phoneNames.join("、")} 已连上。关掉窗口也可以继续传图，图片会直接出现在列表里。`
    : "用小程序扫这个码。手机和电脑要连同一个 Wi-Fi。";
  state.phoneOpen = true;
  if (!window.ipcRenderer) {
    state.phoneError = "请在软件里打开手机传图";
    state.phoneHint = "";
    return;
  }
  try {
    if (!state.phoneUrl) await ensurePhone();
    if (!state.phoneUrl) return;
    await paintPhoneQr(state.phoneUrl);
  } catch {
    state.phoneError = "没有可用的局域网地址";
    state.phoneHint = "";
  }
}

async function openFetch() {
  state.fetchError = "";
  state.fetchText = "";
  state.fetchPercent = 0;
  state.recentUrls = (await window.ipcRenderer?.invoke("get_recent_urls").catch(() => [])) || [];
  state.fetchOpen = true;
}

watch(
  () => state.fetchOpen,
  (open) => {
    if (open) nextTick(() => urlInput.value?.focus());
  }
);

function resetFetchStats() {
  state.detectedCount = 0;
  state.fetchedCount = 0;
  state.pageUrl = "";
  state.fetchPercent = 0;
  state.fetchText = "";
  state.fetchError = "";
}

async function fetchFromUrl() {
  const pageUrl = state.pageUrl.trim();
  state.fetchError = "";
  if (!pageUrl) {
    state.fetchError = "请先粘贴网页链接";
    urlInput.value?.focus();
    return;
  }
  if (!/^https?:\/\//i.test(pageUrl)) {
    state.fetchError = "链接需要以 http 或 https 开头";
    urlInput.value?.focus();
    return;
  }
  if (!window.ipcRenderer) {
    state.fetchError = "无法连接本地打印服务";
    return;
  }
  state.fetchPercent = 2;
  state.fetchText = "正在打开页面";
  state.fetchLoading = true;
  try {
    const result = await window.ipcRenderer.invoke("fetch_page_images", pageUrl);
    if (result?.error) {
      state.fetchError = result.error;
      state.fetchText = "";
      return;
    }
    const files = result?.files || [];
    const detected = Number(result?.detected ?? files.length);
    const saved = Number(result?.saved ?? files.length);
    state.detectedCount = detected;
    state.fetchedCount = saved;
    if (!files.length) {
      state.fetchError = detected ? `检测到 ${detected} 张，没有可打印的图片` : "这个页面里没有找到图片";
      state.fetchText = "";
      return;
    }
    const before = state.fileList.length;
    appendFiles(files);
    const added = state.fileList.length - before;
    message.success(
      added === saved ? `检测到 ${detected} 张，已抓取 ${saved} 张` : `检测到 ${detected} 张，已抓取 ${saved} 张，新增 ${added} 张`
    );
    state.fetchOpen = false;
  } catch {
    state.fetchError = "抓取失败，请检查链接是否可以打开";
    state.fetchText = "";
  } finally {
    state.fetchLoading = false;
  }
}

function onAddMenu({ key }) {
  addMenuOpen.value = false;
  opendir(key);
}

async function opendir(kind = "file") {
  if (!window.ipcRenderer) {
    message.error("无法打开文件选择");
    return;
  }
  const directory = kind === "directory";
  const res = await window.ipcRenderer.invoke("openDialogSync", directory ? "directory" : "file");
  if (!res) return;
  if (!res.length) {
    message.warning(directory ? "这个文件夹里没有 JPG、JPEG、PNG、WebP 图片" : "只支持 JPG、JPEG、PNG、WebP 图片");
    return;
  }
  appendFiles(res);
}

async function dedupe() {
  const missing = state.fileList.filter((item) => !item.hash);
  if (missing.length && window.ipcRenderer) {
    const hashes = await window.ipcRenderer.invoke("image_hashes", missing.map((item) => item.path)).catch(() => []);
    missing.forEach((item, index) => {
      if (hashes[index]) item.hash = hashes[index];
    });
  }
  const seen = new Set();
  const next = state.fileList.filter((item) => {
    const key = item.hash || item.path;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const removed = state.fileList.length - next.length;
  state.fileList = next;
  message.success(removed ? `已去除 ${removed} 张重复图片` : "没有重复图片");
}

function clearAll() {
  if (!state.fileList.length) return;
  Modal.confirm({
    title: "清空全部图片？",
    content: `将移除 ${state.fileList.length} 张图片，不会删除电脑上的原文件。`,
    okText: "清空",
    cancelText: "取消",
    okButtonProps: { danger: true },
    onOk() {
      state.fileList = [];
      resetFetchStats();
    },
  });
}

function removeAt(index) {
  state.fileList.splice(index, 1);
}

async function ensurePdfPath() {
  const key = pdfPayload();
  if (state.pdfKey === key && state.pdfPath) return state.pdfPath;
  const result = await window.ipcRenderer.invoke("preview_pdf", key);
  const pdfPath = result?.path || "";
  state.pdfPath = pdfPath;
  state.pdfKey = key;
  if (!pdfPath) throw new Error("empty");
  return pdfPath;
}

async function openPreview() {
  if (!state.fileList.length) {
    message.warning("请先添加图片");
    return;
  }
  if (!window.ipcRenderer) {
    message.error("无法连接本地打印服务");
    return;
  }
  if (state.outputMode) return;
  state.outputMode = "preview";
  try {
    const pdfPath = await ensurePdfPath();
    if (settings.openPdfExternal) {
      await window.ipcRenderer.invoke("open_pdf_external", JSON.stringify({ path: pdfPath }));
    } else {
      await router.push({ path: "/preview", query: { file: pdfPath } });
    }
  } catch {
    message.error("预览失败，请检查图片是否可以读取");
  } finally {
    state.outputMode = "";
  }
}

async function checkUpdate() {
  if (!window.ipcRenderer) {
    message.info("安装后的软件才会检查更新");
    return;
  }
  state.checkingUpdate = true;
  try {
    const result = await window.ipcRenderer.invoke("check_update");
    if (!result?.ok && result?.reason === "unpackaged") {
      message.info("安装后的软件才会检查更新");
      return;
    }
    if (!result?.ok) {
      message.error("检查更新失败，请换一个代理或改为直接连接");
      return;
    }
    if (!result.available) message.success("已是最新版本");
  } catch {
    message.error("检查更新失败，请换一个代理或改为直接连接");
  } finally {
    state.checkingUpdate = false;
  }
}

async function installUpdate() {
  if (state.update.status !== "downloaded") return;
  await window.ipcRenderer?.invoke("install_update");
}

function closeUpdate() {
  const active = state.update.status === "downloading" || state.update.status === "available";
  if (!active) return;
  ignoreUpdate = true;
  state.update = { status: "", version: "", percent: 0 };
  window.ipcRenderer?.invoke("cancel_update").catch(() => {
    ignoreUpdate = false;
  });
  message.info("已取消下载");
}

async function handleMenuClick({ key }) {
  if (!window.ipcRenderer) {
    message.error("无法读取文件时间");
    return;
  }
  const [type, order] = key.split(",");
  try {
    const fileList = await window.ipcRenderer.invoke(
      "sort_files",
      JSON.stringify({ type, sort: order, files: paths() })
    );
    const groups = new Map();
    state.fileList.forEach((item) => {
      const list = groups.get(item.path) || [];
      list.push(item);
      groups.set(item.path, list);
    });
    state.fileList = fileList.map((filePath) => groups.get(filePath)?.shift() || toItem(filePath));
  } catch {
    message.error("排序失败，请稍后重试");
  }
}

function isFileDrag(event) {
  return Array.from(event.dataTransfer?.types || []).includes("Files");
}

function onDragEnter(event) {
  if (state.drag || !isFileDrag(event)) return;
  dragDepth += 1;
  state.draggingOver = true;
}

function onDragOver(event) {
  if (!state.drag && isFileDrag(event)) state.draggingOver = true;
}

function onDragLeave(event) {
  if (!isFileDrag(event)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) state.draggingOver = false;
}

async function onDrop(event) {
  dragDepth = 0;
  state.draggingOver = false;
  const dropped = Array.from(event.dataTransfer?.files || [])
    .map((item) => item.path || window.webUtils?.getPathForFile(item) || "")
    .filter(Boolean);
  if (!dropped.length) return;
  if (!window.ipcRenderer) {
    appendFiles(dropped);
    return;
  }
  const expanded = await window.ipcRenderer.invoke("collect_images", dropped);
  appendFiles(expanded || []);
}

function onStart() {
  state.drag = true;
}

function onEnd() {
  state.drag = false;
}
</script>

<style scoped>
.print-app {
  position: relative;
  display: flex;
  height: 100%;
  box-sizing: border-box;
  flex-direction: column;
  overflow: hidden;
  padding: 16px 20px 36px;
  color: #172033;
  background: #f5f5f7;
}

.update-copy {
  margin: 0 0 12px;
  color: #445066;
}

.version-badge {
  position: absolute;
  right: 20px;
  bottom: 12px;
  z-index: 2;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: #8b95a5;
  font-size: 12px;
  line-height: 1;
}

button.version-badge {
  color: #1d4ed8;
  cursor: pointer;
}

.metrics {
  display: grid;
  grid-template-columns: repeat(3, 76px);
  flex: none;
  overflow: hidden;
  border: 0;
  border-radius: 12px;
  background: #f3f5f8;
}

.metric {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  padding: 8px 6px 7px;
}

.metric + .metric {
  border-left: 1px solid #eef1f5;
}

.metric strong {
  color: #172033;
  font-size: 22px;
  font-weight: 680;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.metric span {
  color: #6b7585;
  font-size: 12px;
}

.metric-saved strong {
  color: #1d4ed8;
}

.toolbar {
  z-index: 5;
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
  padding: 10px;
  border: 0;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.86);
  box-shadow: 0 1px 2px rgba(23, 32, 51, 0.04);
}

.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.toolbar-row.options {
  padding-top: 2px;
}

.fetch-error {
  margin: 8px 0 0;
  color: #dc2626;
  font-size: 13px;
}

.recent-urls {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 10px;
}

.recent-urls button {
  overflow: hidden;
  padding: 6px 8px;
  border: 0;
  border-radius: 8px;
  background: #f4f7fb;
  color: #445066;
  font-size: 12px;
  line-height: 1.4;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.recent-urls button:hover {
  background: #e7eef8;
}

.history-panel {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(340px, 0.86fr) minmax(460px, 1.14fr);
  gap: 20px;
  min-height: 0;
}

.history-side,
.history-board {
  min-width: 0;
  min-height: 0;
}

.history-side {
  display: flex;
  flex-direction: column;
}

.stat-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.stat-cards div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f4f7fb;
}

.stat-cards span,
.stat-cards em {
  color: #8b95a5;
  font-size: 12px;
  font-style: normal;
}

.stat-cards strong {
  color: #172033;
  font-size: 22px;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}

.stat-chart {
  flex: 1;
  min-height: 240px;
  margin-top: 16px;
}

.stat-meta,
.stat-printers {
  margin: 10px 0 0;
  color: #667085;
  font-size: 12px;
}

.stat-printers {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
}

.history-board {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid #e7ebf2;
  border-radius: 14px;
  background: #fff;
}

.history-empty {
  margin: auto;
  color: #8b95a5;
  text-align: center;
}

.history-list {
  min-height: 0;
  overflow: auto;
}

.history-more {
  margin: 0;
  padding: 12px;
  color: #8b95a5;
  font-size: 12px;
  text-align: center;
}

.history-head,
.history-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) 72px 84px 72px;
  gap: 12px;
  align-items: center;
  padding: 10px 14px;
}

.history-head {
  position: sticky;
  top: 0;
  z-index: 1;
  background: #f8fafc;
  color: #8b95a5;
  font-size: 12px;
}

.history-day {
  margin: 0;
  padding: 12px 14px 4px;
  color: #172033;
  font-size: 13px;
  font-weight: 650;
}

.history-row {
  width: 100%;
  border: 0;
  border-top: 1px solid #f2f4f7;
  background: transparent;
  color: #243044;
  font-size: 13px;
  text-align: left;
}

.history-row.openable {
  cursor: pointer;
}

.history-row.openable:hover {
  background: #f8fafc;
}

.history-row:disabled {
  cursor: default;
}

.history-time {
  color: #8b95a5;
  font-variant-numeric: tabular-nums;
}

.history-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-text small {
  display: block;
  overflow: hidden;
  color: #c2410c;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-status {
  color: #157347;
}

.history-row.error .history-status {
  color: #c2410c;
}

.phone-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 8px 0 4px;
  text-align: center;
}

.phone-qr {
  width: 220px;
  height: 220px;
  border-radius: 12px;
}

.phone-hint {
  margin: 0;
  color: #526173;
  font-size: 13px;
  line-height: 1.6;
}

.fetch-progress {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
}

.fetch-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: #445066;
  font-size: 13px;
}

.fetch-status strong {
  flex: none;
  color: #172033;
  font-variant-numeric: tabular-nums;
}

.fetch-progress :deep(.ant-progress) {
  margin: 0;
}

.actions,
.option {
  display: flex;
  align-items: center;
  flex: none;
  gap: 8px;
}

.add-split {
  display: inline-flex;
  align-items: center;
}

.add-split :deep(.ant-btn:first-child) {
  border-start-end-radius: 0;
  border-end-end-radius: 0;
}

.add-caret {
  width: 32px;
  margin-left: -1px;
  padding-inline: 0;
  border-inline-start: 1px solid rgba(255, 255, 255, 0.28);
  border-start-start-radius: 0;
  border-end-start-radius: 0;
}

.split {
  width: 1px;
  height: 16px;
  flex: none;
  background: #e6ebf2;
}

.icon-btn.ant-btn {
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 8px;
  color: #6e6e73;
  line-height: 0;
}

.icon-btn :deep(.ant-btn-icon) {
  display: inline-flex;
  width: 16px;
  height: 16px;
  align-items: center;
  justify-content: center;
  margin: 0;
  line-height: 0;
}

.icon-btn.ant-btn:hover {
  color: #1d1d1f;
  background: rgba(0, 0, 0, 0.06);
}

.log-icon {
  display: block;
  width: 16px;
  height: 16px;
}

.setting {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
  color: #667085;
  font-size: 12px;
  line-height: 1.5;
}

.setting-label {
  color: #172033;
  font-size: 14px;
}

.setting-select {
  width: 100%;
}

.setting-version {
  margin-right: auto;
  color: #8b95a5;
  font-size: 12px;
  line-height: 1.5;
}

.setting-actions {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.setting-actions :deep(.ant-btn) {
  margin-inline-start: 0;
}

.setting-update {
  margin: -4px 0 16px;
  padding: 10px 12px 8px;
  border-radius: 10px;
  background: #f4f7fb;
}

.setting-update-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  color: #172033;
  font-size: 13px;
}

.option {
  color: #8b95a5;
  font-size: 12px;
}

.option :deep(.ant-segmented) {
  background: rgba(0, 0, 0, 0.06);
}

.option :deep(.ant-segmented-item-selected),
.option :deep(.ant-segmented-thumb) {
  box-shadow: 0 1px 2px rgba(23, 32, 51, 0.08);
}

.stage {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  overflow: auto;
}

.empty {
  display: flex;
  width: 100%;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 1.5px dashed #c9d2e0;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.55);
  color: #6b7585;
  cursor: pointer;
}

.empty:hover,
.print-app.is-over .empty {
  border-color: #2563eb;
  background: #fff;
}

.empty :deep(.anticon) {
  margin-bottom: 6px;
  color: #2563eb;
  font-size: 36px;
}

.empty strong {
  color: #172033;
  font-size: 18px;
  font-weight: 640;
}

.empty span {
  font-size: 13px;
}

.hint {
  flex: none;
  margin: -6px 2px 10px;
  color: #8b95a5;
  font-size: 12px;
  line-height: 1;
}

.phone-live {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  margin: 0 2px 12px;
  padding: 8px 12px;
  border: 1px solid #c7dbff;
  border-radius: 10px;
  background: #eff5ff;
  color: #1d4ed8;
  font-size: 13px;
}

.phone-live strong {
  font-weight: 650;
}

.phone-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #16a34a;
  box-shadow: 0 0 0 4px rgba(22, 163, 74, 0.16);
}

.phone-live-count {
  margin-left: auto;
  font-weight: 650;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(188px, 1fr));
  gap: 16px;
}

.grid.landscape {
  grid-template-columns: repeat(auto-fill, minmax(252px, 1fr));
}

.card {
  position: relative;
  overflow: hidden;
  aspect-ratio: 3 / 4;
  border: 1px solid #e7ebf2;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 8px 20px rgba(23, 32, 51, 0.04);
  cursor: grab;
}

.grid.landscape .card {
  aspect-ratio: 4 / 3;
}

.card:active {
  cursor: grabbing;
}

.card img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  -webkit-user-drag: none;
  user-select: none;
  background:
    linear-gradient(45deg, #f3f5f8 25%, transparent 25%),
    linear-gradient(-45deg, #f3f5f8 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #f3f5f8 75%),
    linear-gradient(-45deg, transparent 75%, #f3f5f8 75%);
  background-color: #fbfcfe;
  background-size: 18px 18px;
  background-position: 0 0, 0 9px, 9px -9px, -9px 0;
}

.index {
  position: absolute;
  top: 10px;
  left: 10px;
  min-width: 26px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(23, 32, 51, 0.78);
  color: #fff;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.card-tools {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 6px;
}

.card-tools button {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  border: 0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 1px 4px rgba(23, 32, 51, 0.16);
  color: #172033;
  font-size: 13px;
  cursor: pointer;
}

.card-tools button:last-child:hover {
  color: #dc2626;
}

.ghost {
  opacity: 0.4;
}

.drag-card {
  opacity: 1;
  cursor: grabbing;
}

.drop-mask {
  position: fixed;
  inset: 16px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 2px dashed #2563eb;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.88);
  color: #1d4ed8;
  font-size: 20px;
  font-weight: 640;
  pointer-events: none;
}

.drop-mask :deep(.anticon) {
  font-size: 40px;
}

@media (max-width: 860px) {
  .print-app {
    padding: 16px 12px 24px;
  }

  .toolbar,
  .toolbar-row {
    align-items: stretch;
    flex-direction: column;
  }

  .metrics {
    width: 100%;
  }
}
</style>

<style>
.log-drawer .ant-drawer-content-wrapper {
  overflow: hidden;
  border-radius: 18px 18px 0 0;
  box-shadow: 0 -12px 40px rgba(15, 23, 42, 0.18);
}

.log-drawer .ant-drawer-content,
.log-drawer .ant-drawer-wrapper-body {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: #141920;
}

.log-drawer .ant-drawer-header {
  flex: none;
  padding: 16px 22px;
  background: #141920;
  border-bottom: 1px solid #2a3340;
}

.log-drawer .ant-drawer-title {
  color: #f4f7fb;
  font-size: 16px;
  font-weight: 640;
}

.log-drawer .ant-drawer-close {
  color: #c5ceda;
}

.log-count {
  color: #8b95a8;
  font-size: 13px;
}

.log-drawer .ant-drawer-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0;
  overflow: hidden;
  background: #141920;
}

.log-term {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px 0 20px;
  background: #141920;
  color: #d7dee8;
  font-size: 14px;
  line-height: 1.55;
}

.log-term::-webkit-scrollbar {
  width: 10px;
}

.log-term::-webkit-scrollbar-thumb {
  border: 2px solid #141920;
  border-radius: 99px;
  background: #3a4454;
}

.log-empty {
  display: flex;
  height: 100%;
  align-items: center;
  justify-content: center;
  margin: 0;
  color: #8b95a8;
}

.log-line {
  display: grid;
  grid-template-columns: 92px 52px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  padding: 9px 22px;
}

.log-line + .log-line {
  border-top: 1px solid rgba(255, 255, 255, 0.05);
}

.log-time,
.log-level {
  font-variant-numeric: tabular-nums;
}

.log-time {
  color: #8b95a8;
}

.log-level {
  color: #9aa6b8;
}

.log-msg {
  min-width: 0;
  white-space: pre-wrap;
  word-break: break-word;
}

.log-line.warn .log-level,
.log-line.warn .log-msg {
  color: #f5c542;
}

.log-line.error .log-level,
.log-line.error .log-msg {
  color: #ff6b6b;
}

.history-drawer .ant-drawer-wrapper-body {
  height: 100%;
}

.history-drawer .ant-drawer-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
</style>
