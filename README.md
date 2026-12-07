# 珍衣橱 zhenyichu-app

跨平台服饰管理 App，帮女性管理服装、鞋子、包包和首饰：拍照建档、精确筛选、穿搭组合、换季收纳、贵重首饰凭证保管。

- 平台：Android + iOS（一套代码）
- 技术：React Native + Expo (TypeScript)，EAS Build
- 数据：**纯本地存储** — 全部数据只存用户本机，不存云端、无账号、无统计埋点；换机靠本地备份文件导出/导入
- UI：小红书社交风定版 — 白底留白、莓果粉主色、浅粉渐变今日穿搭卡、双列瀑布流、大圆角 + 胶囊标签

## 文档
- [需求梳理 v1](docs/REQUIREMENTS.md) — 功能分级 P0/P1/P2、UI 设计规范与验收流程、里程碑

## 里程碑
- M1 需求冻结 + Expo 脚手架双端跑通
- M2 P0：建档 / 精确筛选 / 物品状态
- M3 穿搭组合 + 本地备份，出双端测试包
- M4 P1：穿搭日历 / 闲置提醒 / 首饰保险箱

## 本地运行

环境：Node.js 20+，手机装 Expo Go（或用 Android 模拟器 / iOS 模拟器）。

```bash
# 注：app.json 暂未引用图标文件（用 Expo 默认图标），正式图标确定后再由
# Steven 在自己电脑上用 git 推送 assets/ 的 PNG 并恢复 app.json 引用。
# scripts/gen-placeholder-assets.mjs 可在本地生成占位图标备用。
npm install
npm start          # 终端出二维码，手机和电脑连同一 Wi-Fi，用 Expo Go 扫码打开
npm run typecheck  # TypeScript 类型检查（tsc --noEmit）
```

真机注意：开发服务器跑在自己电脑上、走局域网时不需要 Expo 账号；
只有走云端隧道（--tunnel）或 EAS 云打包时才需要登录 Expo 账号。

当前进度（M2）：首页 / 衣橱 / 添加 / 详情编辑 / 穿搭组合 / 我的（统计 + 本地
备份导出导入）均已实现；数据为本地 SQLite + 本机照片目录，纯本地不联网，
演示数据在 `src/data/demoItems.ts`（首次启动种入，「我的」页可一键清空）。
