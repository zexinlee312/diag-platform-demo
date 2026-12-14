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
            模式；收起后悬停/点击「分析协同与扩展」可弹出悬浮二级菜单。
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
            <b>JSON 文件分析 & 弹窗传参联动（A → 后端存证 → B）</b>：在「JSON 时序分析台 A」加载或上传 JSON 绘图后，点击{' '}
            <code>调用子应用深度分析</code> 在弹窗中编辑环境参数并保存至后端 <code>/api/workspace/handoffs</code>，随后「JSON 分布分析台 B」凭 <code>handoffId</code> 拉取完整上下文、渲染环境卡片并依据阈值绘制分布图。
          </li>
        </ol>
      </div>
    );
  },
});
