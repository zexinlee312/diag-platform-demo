import { createApp } from 'vue';
import App from './App.vue';

let instance = null;

function mount() {
  instance = createApp(App);
  instance.mount('#app');
}

function unmount() {
  if (instance) {
    instance.unmount();
    instance = null;
  }
}

if (window.__POWERED_BY_WUJIE__) {
  window.__WUJIE_MOUNT = mount;
  window.__WUJIE_UNMOUNT = unmount;
} else {
  mount();
}
