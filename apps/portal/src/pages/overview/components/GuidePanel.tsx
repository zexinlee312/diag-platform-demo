import { defineComponent } from 'vue';

export default defineComponent({
  name: 'GuidePanel',
  setup() {
    return () => (
      <div class="pfdt-portal-guide-surface">
        <h3 class="pfdt-portal-guide-title">交互与规范验证点</h3>
        <ol class="pfdt-portal-guide-list">
          <li>
            <b>侧栏双态平滑切换</b>：鼠标悬停左侧边栏右边缘会出现折叠按钮，点击可切换至{' '}
            <code>80px Navigation Rail</code>{' '}
            模式；收起后悬停/点击「运维与外部集成」可弹出悬浮二级菜单。
          </li>
          <li>
            <b>Element Plus + Material 3 主题同步</b>：点击右上角胶囊开关切换明/暗主题，基座、
            Element Plus 组件与所有嵌入子工具同步切换。
          </li>
          <li>
            <b>4 种数据驱动交互行为</b>：支持工作区页签（<code>open_tab</code>）、右侧抽屉（
            <code>open_drawer</code> 打开 Web 终端）、变量插值外链（<code>external_link</code>
            ）与二次确认指令（<code>dispatch_command</code>）。
          </li>
          <li>
            <b>三层接入全链路联动</b>：打开「节点健康体检 (Monorepo)」点击联动 →「日志检索诊断
            (Vue 3 Wujie)」点击 Trace →「链路与指标诊断 (React 18 Wujie)」。
          </li>
        </ol>
      </div>
    );
  },
});
