# gluestack 源码适配层

使用 [gluestack-ui](https://github.com/gluestack/gluestack-ui) 公共仓库的组件核心。取自 2026-12-17 读取的默认分支，读取时 packages/gluestack-core/package.json 标注 5.0.18。许可见 LICENSE.txt，应用资产 CHENGYIN-NOTICE.txt 同步保留声明。

- button、switch、input、modal、toast 子目录中的上游文件来自 packages/gluestack-core/src/组件名/creator。未引入整包或 CLI。
- common、hooks 文件来自 packages/gluestack-utils/src 下对应路径。
- bridge.tsx 和 index.tsx 为澄音本地适配器。直接使用 Android 原生视图，替换样式引擎、表单上下文、触控焦点、开关状态和弹层依赖。过滤 CSS 状态属性，保留可访问性角色和原生事件。
- Switch 移除浏览器 DOM 逻辑，Input 使用 RN 的 editable，composeEventHandlers 不吞异常。ToastList 为本地单屏实现，ToastProvider 在卸载时清理定时器，并清除失效条目。
- 仅支持澄音当前使用的属性。升级时逐个对比上游 creator、检查原生属性和引用转发，在 RN 升级后重新验证渲染器测试脚本。

运行 node scripts/ui-test.cjs 验证通用组件。此测试使用真实 RN 旧架构渲染器，替换原生视图与平台接口。键盘、焦点、返回手势、横屏和读屏需要 Android 设备验收。
