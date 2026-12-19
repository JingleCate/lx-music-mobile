# 澄音开发与验收

[正式版变更](./CHANGELOG.md) · [使用指南](./TODO.md)

## 本地开发

使用 Node.js 22、JDK 17 和 Android SDK 36。在 chengyin 分支的仓库根目录执行以下命令。

```sh
npm ci --legacy-peer-deps
node node_modules/typescript/lib/tsc.js --noEmit
node --experimental-strip-types scripts/chengyin-test.mjs
node scripts/backup-test.cjs
node scripts/source-test.cjs
node scripts/player-test.cjs
node scripts/interaction-test.cjs
node scripts/ui-test.cjs
```

正式发布由 [Android 工作流](./.github/workflows/chengyin-check.yml) 核验签名、包名、架构和版本。

## 发布前验收

- 连续展开和收起播放器，检查封面配色、动画位置和系统导航栏的衔接。切换歌曲时，旧封面的异步结果不应改变当前歌曲的配色。
- 在音乐库打开榜单并返回，检查滚动位置和卡片颜色。测试长歌单自动翻页、断网和重试。
- 用系统文件选择器导出歌单，分别验证取消、成功保存与重新导入。
- 使用相同签名的低版本验证覆盖安装。检查下载取消、文件校验失败和系统授权返回路径。

## 后续计划

1. 为封面取色、长列表和歌词滚动补充低端设备性能记录。
2. 扩展字体缩放、深色模式及系统手势导航的实机回归。
3. 验证跨设备备份恢复与应用内升级，完善失败后的恢复操作。

已完成的版本与功能见[更新记录](./CHANGELOG.md)。历史开发记录可从 Git 提交历史查阅。
