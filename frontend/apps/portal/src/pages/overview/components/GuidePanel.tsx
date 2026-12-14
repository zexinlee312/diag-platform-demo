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
            <b>4 种数据驱动交互行为</b>：支持工作区页签（<code>open_tab</code>）、保留右侧抽屉能力（
            <code>open_drawer</code> 可在菜单配置中切换）、变量插值外链（<code>external_link</code>
            ）与二次确认指令（<code>dispatch_command</code>）。
          </li>
          <li>
            <b>跨应用联动（Monorepo ↔ iframe#1 ↔ iframe#2）</b>：在「事件与抓包诊断台 (iframe#1)」点击{' '}
            <code>RPC 查询终端状态</code> 或 <code>唤醒终端执行</code>，主应用中继 Hub 会自动唤醒{' '}
            「Web 诊断终端 (iframe#2)」并完成双向 RPC 回传与 Pub/Sub 全平台广播。
          </li>
        </ol>
      </div>
    );
  },
});
