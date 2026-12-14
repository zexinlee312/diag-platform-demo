import { defineComponent } from 'vue';
import { ElEmpty, ElTag } from 'element-plus';
import './DataManagementPage.scss';

export default defineComponent({
  name: 'DataManagementPage',
  setup() {
    return () => (
      <section class="pfdt-portal-data-mgmt">
        <div class="pfdt-portal-data-mgmt-card">
          <ElEmpty description="数据管理模块待开发">
            <ElTag type="info" round>
              敬请期待 · 待接入数据文件管理服务
            </ElTag>
          </ElEmpty>
        </div>
      </section>
    );
  },
});
