import { createRouter, createWebHashHistory } from "vue-router";
import Print from "./components/print.vue";

export default createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", component: Print },
    { path: "/preview", component: () => import("./components/preview.vue") },
    { path: "/edit", component: () => import("./components/editor.vue") },
    { path: "/image-print", component: () => import("./components/image-print.vue") },
  ],
});
