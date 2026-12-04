<template>
  <a-config-provider :theme="theme">
    <router-view v-slot="{ Component }">
      <keep-alive include="Print,Editor">
        <component :is="Component" />
      </keep-alive>
    </router-view>
  </a-config-provider>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { beginEdit, markSessionReady } from "./edit-session";
import { IMAGE_EXT } from "./files";
const router = useRouter();
const theme = {
  token: {
    colorPrimary: "#007aff",
    colorLink: "#007aff",
    colorText: "#1d1d1f",
    colorTextSecondary: "#86868b",
    colorBorder: "rgba(0, 0, 0, 0.1)",
    colorBgLayout: "#f5f5f7",
    borderRadius: 8,
    borderRadiusLG: 14,
    controlHeight: 32,
    fontSize: 13,
    fontFamily: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", sans-serif`,
  },
  components: {
    Button: {
      primaryShadow: "none",
      defaultShadow: "none",
      dangerShadow: "none",
      defaultBorderColor: "rgba(0, 0, 0, 0.08)",
      defaultBg: "#ffffff",
      defaultColor: "#1d1d1f",
      borderRadius: 8,
      controlHeight: 32,
      fontWeight: 500,
      paddingInline: 12,
    },
    Segmented: {
      trackBg: "rgba(0, 0, 0, 0.06)",
      itemSelectedBg: "#ffffff",
      itemSelectedColor: "#1d1d1f",
      itemColor: "#6e6e73",
      itemHoverBg: "transparent",
      itemHoverColor: "#1d1d1f",
      borderRadius: 9,
      borderRadiusSM: 7,
    },
    Modal: {
      borderRadiusLG: 14,
      titleFontSize: 15,
    },
    Select: {
      borderRadius: 8,
      controlHeight: 36,
    },
    Input: {
      borderRadius: 8,
      controlHeight: 36,
      activeShadow: "0 0 0 3px rgba(0, 122, 255, 0.22)",
    },
    Checkbox: {
      borderRadiusSM: 4,
    },
  },
};

function normalize(files: string[]) {
  const seen = new Set<string>();
  const images: string[] = [];
  for (let i = 0; i < (files || []).length; i++) {
    const item = files[i];
    if (!IMAGE_EXT.test(item) || seen.has(item)) continue;
    seen.add(item);
    images.push(item);
  }
  return images;
}

function acceptOpened(files: string[]) {
  const images = normalize(files);
  if (!images.length) return;
  beginEdit({ paths: images });
  if (router.currentRoute.value.path !== "/edit") router.push("/edit");
}

onMounted(() => {
  const ipc = window.ipcRenderer;
  if (!ipc) {
    markSessionReady();
    return;
  }
  ipc.on("open_images", (_event, files: string[]) => acceptOpened(files));
  ipc
    .invoke("take_open_images")
    .then((files: string[]) => acceptOpened(files || []))
    .catch(() => {})
    .finally(() => markSessionReady());
});
</script>
