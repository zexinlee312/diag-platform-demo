import { defineComponent } from 'vue';

export default defineComponent({
  name: 'BrandHeader',
  props: {
    collapsed: { type: Boolean, required: true },
    menuVersion: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <div class="pfdt-portal-brand-header">
        <div class="pfdt-portal-brand-logo">
          <span>DH</span>
        </div>
        <div class="pfdt-portal-brand-name-wrap" aria-hidden={props.collapsed}>
          <span class="pfdt-portal-brand-name">DiagHub</span>
          <span class="pfdt-portal-brand-version">v{props.menuVersion}</span>
        </div>
      </div>
    );
  },
});
