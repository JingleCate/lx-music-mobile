# 澄音 UI 组件库选型

评估日期为 2026-12-17。当前基线为 React 18.2.0、React Native 0.73.11、Hermes、传统架构和 React Native Navigation。网页原型使用的 HeroUI 配色仍是视觉参考。

## 决策

当前分支采用 gluestack 组件核心源码和本地 Android 适配层。完整 NativeWind 样式栈留在后续独立升级分支评估。播放器、歌词滚动、唱片、播放进度、歌曲行、队列布局继续由澄音维护。组件库可以减少通用控件样式与交互代码，仍需维护音乐场景、动态颜色和平台手势。

| 组合 | 评估证据 | 处理 |
| --- | --- | --- |
| gluestack v5 | CLI 标出的 RN 版本下限为 0.72.5。当前非 Expo 工程使用 NativeWind v5 路线，其官方支持要求 RN 0.81+、新架构和 Reanimated 4+ | 等待基础架构升级后验证 |
| gluestack v4 | 官方升级示例使用 NativeWind 4 和 Reanimated 4.2，后者只支持新架构 | 不在旧架构强行安装 |
| gluestack v3 | 独立目录验证 core 3.0.25、utils 3.x、NativeWind 4.1.23、Reanimated 3.15.5、SVG 15.8.0、安全区 4.10.9 | npm 访问受限，未完成解析，未采用 |

首次 v5 隔离解析时，自动选取的 react-native-web 0.22.0 要求 React 19，当前使用 React 18。固定较旧的 Web 依赖可能绕开这项解析冲突，但不能消除原生运行时的架构限制。未对主项目执行 CLI 初始化，未使用强制安装或跳过对等依赖检查。

## 当前迁移范围

已接入按钮、图标按钮、开关、输入框、居中弹窗、队列与定时弹层、页面内提示。搜索平台与分类、设置选项、歌曲操作菜单使用共用按钮。保留专用播放器手势、歌词、进度和定时滑杆、系统警告及后台消息。详见[源码与本地适配说明](./src/Chengyin/gluestack/README.md)。

本地测试不替代真机验收。安装验证前不能确认动画、输入法、长列表性能与原生弹窗层次。

## 后续完整样式栈试点范围

1. 核对定制 Track Player、QuickJS、原生导航及文件模块的新架构支持，记录现有包体积、首屏耗时和列表帧耗时。
2. 独立升级分支固定 CLI 和依赖版本，逐项审查 Metro、Babel、全局样式与 Android 原生工程变更。每个原生导航根页面提供同一套主题和弹层上下文。
3. 以 src/Chengyin/ui.tsx 为替换边界。先试 Toggle 与 Dialog，映射 design.ts 的间距、圆角与颜色，保持现有中文文案、浅色、深色和主题色。
4. 测试输入法遮挡、文件选择器、弹窗返回键、读屏焦点、字体缩放、横竖屏和夜间模式。用相同设备及同一千首列表对比包体积、冷启动和滚动。
5. 通过后再迁移搜索输入、选择控件和通知。若未减少维护成本或出现兼容性回退，保留现有实现，避免长期维护两套基础组件。

## 官方资料

- [gluestack 安装与样式引擎](https://gluestack.io/ui/docs/home/getting-started/installation)
- [NativeWind v5 兼容条件](https://www.nativewind.dev/blog/v5-migration-guide)
- [gluestack v4 升级依赖](https://v5.gluestack.io/ui/docs/guides/more/upgrade-to-v4)
- [Reanimated 兼容表](https://docs.swmansion.com/react-native-reanimated/docs/3.x/guides/compatibility/)
