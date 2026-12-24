# 珍衣橱正式图标设计方案

三款候选，源文件为同目录 SVG（文本文件，可直接进仓库）：

| 方案 | 文件 | 构图 | 适合 |
| --- | --- | --- | --- |
| A（推荐） | `icon-a-hanger-pearl.svg` | 莓果粉渐变底 + 白色衣架 + 珍珠 | 小尺寸识别度最高；衣架 = 衣橱管理，珍珠呼应「珍」字；和 App 内莓果粉主色一致 |
| B | `icon-b-dress.svg` | 浅粉底 + 莓果粉连衣裙 + 珍珠扣 | 最女性化、最柔和；但只代表服装，鞋包首饰没覆盖到 |
| C | `icon-c-wardrobe.svg` | 莓果粉底 + 衣橱双开门 + 珍珠把手 | 「衣橱」字面最贴；线条多，小尺寸（通知栏/设置列表）会糊 |

推荐 A：桌面上和一堆粉色 App 放一起，白色衣架轮廓一眼能认；换主题色时图标仍是品牌莓果粉，不跟随换肤（图标是品牌标识，保持稳定）。

## 定稿后需要导出的 PNG（Steven 从电脑推，推送通道传不了二进制）

以选定 SVG 为源，导出以下文件覆盖 `assets/` 现有同名文件：

| 文件 | 尺寸 | 说明 |
| --- | --- | --- |
| `assets/icon.png` | 1024×1024 | 主图标。导出前把背景 `<rect>` 的 `rx` 去掉、满幅方形导出，不要带透明角（iOS 要求不透明方形图，系统自己裁圆角；带 alpha 上架会被拒） |
| `assets/android-icon-foreground.png` | 1024×1024 | Android 自适应图标前景：只保留衣架+珍珠（删背景矩形），图形缩到画布中央约 66% 安全区，透明底 |
| `assets/android-icon-background.png` | 1024×1024 | 自适应图标背景：纯色 `#E75480` 满幅，或渐变版 |
| `assets/android-icon-monochrome.png` | 1024×1024 | Android 13 主题图标：衣架+珍珠的单色剪影，透明底 |
| `assets/splash-icon.png` | 1024×1024 | 启动图（见下方说明） |
| `assets/favicon.png` | 48×48 | Web 用，可选 |

## app.json 需要新增的字段

当前 `app.json` 还没有图标字段（只有 `android.adaptiveIcon.backgroundColor: "#FFE4EC"`），
定稿时把下面片段合并进去（`backgroundColor` 改成品牌粉 `#E75480`）：

```json
{
  "expo": {
    "icon": "./assets/icon.png",
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/android-icon-foreground.png",
        "backgroundImage": "./assets/android-icon-background.png",
        "monochromeImage": "./assets/android-icon-monochrome.png",
        "backgroundColor": "#E75480"
      }
    },
    "web": {
      "favicon": "./assets/favicon.png"
    }
  }
}
```

启动图：项目没装 `expo-splash-screen`，`splash.image` 字段在 SDK 58 不生效。
要正式启动图需先 `npx expo install expo-splash-screen` 并在 plugins 里配置；
不装的话 `splash-icon.png` 换不换都不影响，先只换图标即可。

## 导出方法（任选）

- 在线/桌面矢量工具打开 SVG，导出 PNG 指定尺寸。
- 命令行（装了 librsvg 时）：`rsvg-convert -w 1024 -h 1024 icon-a-hanger-pearl.svg -o icon.png`（记得先去掉背景 rect 的 `rx`）
- 自适应前景：把 SVG 里背景 `<rect>` 删掉、整体 `<g transform="translate(174,174) scale(0.66)">` 包住图形后再导出。
