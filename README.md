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

> 升级到 v0.3.5 及以上版本时会清空「旧版收藏」，不影响「喜欢的歌」和自建歌单。如需保留旧版收藏，请先将歌曲加入自建歌单。

## 安装与升级

1. 在 [最新正式版](https://github.com/JingleCate/lx-music-mobile/releases/latest) 下载文件名以 `arm64-v8a.apk` 结尾的安装包，适用于 Android ARM64 设备。
2. 升级前，建议在「设置 → 同步与备份 → 导出歌单」保存一份歌单。签名一致时可覆盖安装。
3. 从 v0.3.2 起，后续更新可在「设置 → 关于澄音 → 检查更新」中下载。文件校验通过后，点「安装更新」并在系统界面确认。

可在「设置 → 歌词与交互」开启[流体云歌词](./FAQ.md#如何开启流体云歌词)，显示效果取决于系统支持。

## 首次使用

在「设置 → 音乐平台」选择常用平台。搜索和音乐库共用此选择。澄音不附带音乐文件或自定义音源，请仅使用可信且有权使用的内容。

应用包名为 `app.chengyin.mobile`，可与原版并存。两款应用的数据相互独立。

## 从哪里开始

| 页面 | 可以做什么 |
| --- | --- |
| 聆听 | 管理喜欢的歌和自建歌单，查看最近播放，拖动调整队列 |
| 搜索 | 自动分页，歌手和专辑详情按搜索匹配的曲目展示 |
| 音乐库 | 浏览推荐歌单和排行榜，收藏歌单或播放全部，下拉刷新 |
| 设置 | 调整主题色、封面取色和歌词样式，管理音源与更新。支持按范围恢复本地歌单、在线收藏、最近播放及界面偏好 |

默认主题色取自橙子图标。开启「封面取色」后，迷你播放器和全屏背景共用同一张封面的颜色。当前歌词放大加粗，主题色逐字推进。只有行时间戳时，逐字进度为估算值。偏好静态界面时，可以打开「设置 → 减少动效」。

## 开发与反馈

开发分支为 [chengyin](https://github.com/JingleCate/lx-music-mobile/tree/chengyin)。项目使用 React Native、TypeScript 和 Android 原生模块。开发环境与验证步骤见 [开发计划](./ROADMAP.md) 和 [构建工作流](./.github/workflows/chengyin-check.yml)。

反馈问题时，请附应用版本、复现步骤和预期结果。分享诊断日志前，请移除私人地址、令牌及其他个人信息。

## 许可与致谢

本分支保留 [Apache License 2.0](./LICENSE) 与[上游项目说明及协议](https://github.com/lyswhut/lx-music-mobile#readme)，仅供非商业学习交流。澄音由社区独立维护，不代表上游官方发行版。

感谢 [lyswhut](https://github.com/lyswhut) 和 [LX Music Mobile 的所有贡献者](https://github.com/lyswhut/lx-music-mobile/graphs/contributors) 提供播放引擎、歌单管理和同步基础。感谢 [React Native](https://reactnative.dev/)、[gluestack](https://gluestack.io/)、[Lucide](https://lucide.dev/) 及其他开源项目的维护者，也感谢每一位参与测试和反馈的用户。
