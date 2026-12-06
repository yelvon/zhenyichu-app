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
npm install
npm start          # 扫码用 Expo Go 打开，或按 a / i 进模拟器
npm run android    # 直接以 Android 方式启动
npm run ios        # 直接以 iOS 方式启动
npm run typecheck  # TypeScript 类型检查（tsc --noEmit）
```

当前进度（M1 第一版）：首页 / 衣橱 / 添加单品三页已按小红书风效果图实现，
穿搭、我的为占位页；数据为内存状态 + 演示数据（在 `src/data/demoItems.ts`，
可在「我的」页一键清空），SQLite 持久化在下一步接入。
