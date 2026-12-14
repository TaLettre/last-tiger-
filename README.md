# 末路狂虎 · LAST TIGER

**Three.js · WebGL 2 · Web Audio · Vite**

1945 年 4 月，柏林市中心。从电车大道穿过纪念广场，进入住宅庭院、铁路货场和运河街区。你将驾驶 237 号车，在这场虚构的单人战役里迎接四波挑战。

![末路狂虎主菜单，电车大道上的 237 号车](docs/menu.jpg)

## 游戏特色

- **可破坏的街区**　墙面、门廊和店铺会随碰撞或破坏改变形状与通行路线。扬尘逐渐散去，残骸会留在街道上。
- **实时过场**　开场、第四波登场和终场使用同一个三维场景，保留战役中留下的街景变化。
- **程序生成的视听效果**　模型、贴图和立体声音效在浏览器内生成。单文件版包含全部运行资源，可断网游玩。

<details>
<summary>查看第一波的实机画面</summary>

![第一波开始时的第三人称视角与街道环境](docs/gameplay.jpg)

</details>

## 开始游戏

使用支持 WebGL 2 的桌面版 Edge 或 Chrome，配合键盘和鼠标。拿到单文件版后，双击 `LAST-TIGER.html`，等场景加载完成，点击「进入战场」。完整键位见主菜单的「操作说明」。

| 操作 | 按键 |
| --- | --- |
| 移动与转向 | W、A、S、D |
| 跳过过场 | 空格或 Esc |
| 暂停或继续 | P 或 Esc |
| 声音开关 | M |
| 全屏切换 | F |

## 从源码运行

项目使用 npm 和 Node.js，建议使用与 [.nvmrc](.nvmrc) 相同的 Node.js 版本。在包含 `package.json` 的目录执行以下命令。

```sh
npm ci
npm run dev
```

打开终端显示的本地网址，默认是 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。首次安装需要联网或已有的 npm 缓存。根目录的 `index.html` 是开发入口。

## 构建与发布

| 用途 | 命令 | 结果 |
| --- | --- | --- |
| 构建静态网站 | `npm run build` | 生成 `dist/` |
| 预览静态网站 | 构建后运行 `npm run preview` | 终端显示预览网址 |
| 生成单文件版 | `npm run build:single` | 生成 `release/LAST-TIGER.html` |

静态网站使用相对路径。上传 `dist/` 中的 `index.html`、`assets/` 和 `licenses/`，保持目录结构即可。单文件命令会独立构建一次，内嵌程序、字体、样式、图标和第三方许可。

### GitHub Pages

[Build and Pages 工作流](.github/workflows/pages.yml) 在推送和拉取请求时执行单元测试，并构建两种版本。只有从默认分支手动运行工作流时才部署网站。

1. 在仓库的 **Settings → Pages** 中，将 **Source** 设为 **GitHub Actions**。[发布来源设置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
2. 前往 **Actions → Build and Pages → Run workflow**，选择默认分支并运行。[手动运行工作流](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
3. 等待 `deploy` 成功，打开该任务显示的站点链接。后续更新网站时重复第 2 步。

## 验证

- `npm test` 运行单元测试，覆盖车辆移动、碰撞、场景破坏、视野与寻路。
- `npm run test:offline` 在断网浏览器中检查已构建的 `dist/index.html`。
- `npm run test:offline -- release/LAST-TIGER.html` 检查已生成的单文件版。
- `npm run test:layout` 在七种窗口尺寸下检查菜单。先启动开发服务器，再开一个终端运行该命令。

浏览器测试使用 Playwright Core，需要本机的 Edge、Chrome 或 Chromium。若未自动找到浏览器，可通过 `BROWSER_PATH` 指定可执行文件。若开发端口有变化，用 `GAME_URL` 指定本地网址。测试截图保存在 `.playtest/`。

## 代码导览

| 位置 | 主要内容 |
| --- | --- |
| [src/main.js](src/main.js) | 加载字体和初始化游戏 |
| [src/core](src/core/) | 状态、输入、相机、过场与渲染 |
| [src/world](src/world/) | 地图、建筑、碰撞与街区破坏 |
| [src/assets](src/assets/) | 模型、材质与贴图生成 |
| [src/entities](src/entities/) 与 [src/ai](src/ai/) | 车辆、行为、波次与寻路 |
| [src/ui](src/ui/) | 菜单、战斗界面和结算 |
| [src/vfx](src/vfx/) 与 [src/audio](src/audio/) | 粒子、碎片、光效和声音 |
| [vite.config.js](vite.config.js) 与 [scripts/standalone.mjs](scripts/standalone.mjs) | 静态网站构建和单文件打包 |
| [tests](tests/) | 单元测试与浏览器检查 |

## 第三方组件

渲染使用 [Three.js](licenses/Three.js.txt)。[Barlow Condensed](licenses/Barlow-Condensed.txt)、[JetBrains Mono](licenses/JetBrains-Mono.txt) 和 [Oswald](licenses/Oswald.txt) 由 Fontsource 提供。[licenses/](licenses/) 中的许可对应上述第三方组件。
