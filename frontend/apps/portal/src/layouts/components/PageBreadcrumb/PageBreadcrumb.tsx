import { computed, defineComponent, Fragment, type PropType } from 'vue';
import { ElIcon } from 'element-plus';
import { ArrowRight } from '@element-plus/icons-vue';
import { getBreadcrumbsById } from '@/api/menu';
import type { MenuNode } from '@/models/menu';
import './PageBreadcrumb.scss';

export default defineComponent({
  name: 'PageBreadcrumb',
  props: {
    menuTree: { type: Array as PropType<MenuNode[]>, default: () => [] },
    activeId: { type: String, default: '' },
    fallbackTitle: { type: String, default: '' },
  },
  setup(props) {
    const items = computed(() => {
      const path = getBreadcrumbsById(props.menuTree, props.activeId);
      if (path.length > 0) return path;
      if (props.activeId && props.fallbackTitle) {
        return [{ id: props.activeId, title: props.fallbackTitle }];
      }
      return [];
    });

    return () => {
      if (items.value.length === 0) return null;

      return (
        <nav aria-label="Breadcrumb" class="pfdt-portal-breadcrumb">
          {items.value.map((node, index) => {
            const isLast = index === items.value.length - 1;
            return (
              <Fragment key={node.id}>
                {index > 0 && (
                  <ElIcon size={16} class="pfdt-portal-breadcrumb-sep">
                    <ArrowRight />
                  </ElIcon>
                )}
                {isLast ? (
                  <h1 class="pfdt-portal-breadcrumb-current">{node.title}</h1>
                ) : (
                  <span class="pfdt-portal-breadcrumb-parent">{node.title}</span>
                )}
              </Fragment>
            );
          })}
        </nav>
      );
    };
  },
});
