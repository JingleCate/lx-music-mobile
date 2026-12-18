<p align="center"><img src="./doc/chengyin.svg" width="96" alt="戴耳机的橙子"></p>
<h1 align="center">澄音 · Chengyin</h1>
<p align="center">为 Android 设计的音乐播放器</p>
<p align="center">
  <a href="https://github.com/JingleCate/lx-music-mobile/releases/latest">下载正式版</a> ·
  <a href="./TODO.md">使用指南</a> ·
  <a href="./FAQ.md">常见问题</a> ·
  <a href="./CHANGELOG.md">更新记录</a>
</p>

澄音是基于 [LX Music Mobile](https://github.com/lyswhut/lx-music-mobile) 的独立社区分支。打开「聆听」就能找到喜欢的歌、最近播放和自己的歌单。播放时左右滑动切换唱片与歌词，下拉回到迷你播放器。

## 安装与升级

1. 从 [v0.3.0 发行页](https://github.com/JingleCate/lx-music-mobile/releases/tag/v0.3.0) 下载 **Chengyin-v0.3.0-arm64-v8a.apk**，适用于支持 ARM64 的 Android 设备。
2. 旧版澄音用户请先到「设置 → 同步与备份」导出歌单。签名一致时可直接覆盖安装。若系统提示签名冲突，请先核实备份，避免卸载导致数据丢失。
3. 在「设置 → 音乐平台」选择常用平台。搜索和音乐库共用此选择。澄音不附带音乐文件或自定义音源，请仅使用可信且有权使用的内容。

应用包名为 `app.chengyin.mobile`，可与原版并存。两款应用的数据相互独立。

## 从哪里开始

| 页面 | 可以做什么 |
| --- | --- |
| 聆听 | 管理喜欢的歌和自建歌单，查看最近播放，拖动调整队列 |
| 搜索 | 按歌曲、歌手、专辑或歌单查找，可关闭搜索历史 |
| 音乐库 | 浏览推荐歌单和排行榜，收藏歌单或播放全部，下拉刷新 |
| 设置 | 调整主题色、封面取色和歌词样式，管理音源、备份与更新 |

播放页的唱片与背景跟随封面配色。当前歌词放大加粗，主题色逐字推进。只有行时间戳时，逐字进度为估算值。偏好静态界面时，可以打开「设置 → 减少动效」。

## 开发与反馈

开发分支为 [chengyin](https://github.com/JingleCate/lx-music-mobile/tree/chengyin)。项目使用 React Native、TypeScript 和 Android 原生模块。开发环境与验证步骤见 [开发计划](./ROADMAP.md) 和 [构建工作流](./.github/workflows/chengyin-check.yml)。

反馈问题时，请附应用版本、复现步骤和预期结果。分享诊断日志前，请移除私人地址、令牌及其他个人信息。

## 许可与致谢

本分支保留 [Apache License 2.0](./LICENSE) 与[上游项目说明及协议](https://github.com/lyswhut/lx-music-mobile#readme)，仅供非商业学习交流。澄音由社区独立维护，不代表上游官方发行版。

感谢 [lyswhut](https://github.com/lyswhut) 和 [LX Music Mobile 的所有贡献者](https://github.com/lyswhut/lx-music-mobile/graphs/contributors) 提供播放引擎、歌单管理和同步基础。感谢 [React Native](https://reactnative.dev/)、[gluestack](https://gluestack.io/)、[Lucide](https://lucide.dev/) 及其他开源项目的维护者，也感谢每一位参与测试和反馈的用户。
