import { defineComponent } from 'vue';

export default defineComponent({
  name: 'BrandHeader',
  props: {
    menuVersion: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <div class="pfdt-portal-brand-header">
        <div class="pfdt-portal-brand-logo">
          <span>DH</span>
        </div>
        <div class="pfdt-portal-brand-name-wrap">
          <span class="pfdt-portal-brand-name">DiagHub</span>
          {props.menuVersion && (
            <span class="pfdt-portal-brand-version">v{props.menuVersion}</span>
          )}
        </div>
      </div>
    );
  },
});
