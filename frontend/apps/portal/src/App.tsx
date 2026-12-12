import { defineComponent, onMounted, onUnmounted } from 'vue';
import GlobalModal from '@/components/business/GlobalModal/GlobalModal';
import MenuConfigDebugger from '@/components/business/MenuConfigDebugger/MenuConfigDebugger';
import ToolDrawer from '@/components/business/ToolDrawer/ToolDrawer';
import MainLayout from '@/layouts/MainLayout/MainLayout';
import { initPortalRuntime } from '@/stores/usePortalStore';

export default defineComponent({
  name: 'App',
  setup() {
    let cleanup: (() => void) | null = null;

    onMounted(() => {
      cleanup = initPortalRuntime();
    });

    onUnmounted(() => {
      cleanup?.();
    });

    return () => (
      <>
        <MainLayout />
        <ToolDrawer />
        <GlobalModal />
        <MenuConfigDebugger />
      </>
    );
  },
});
