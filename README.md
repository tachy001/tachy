# Luxury Tree

一棵可定制的 3D 圣诞树 / 照片树，适合做节日礼物页、纪念页或个人展示页。

采用原生 ES Module 模块化架构，**无需构建工具或本地依赖**，可直接部署到 GitHub Pages（`.github/workflows/static.yml`）或任意静态服务器。Three.js、MediaPipe 与字体从 CDN 加载。

## 目录结构

```text
index.html                     # 页面入口与原生 importmap
styles/
└── main.css                   # 主题变量、UI 布局、弹窗与全屏样式
src/
├── main.js                    # 应用入口与渲染主循环（暴露 window.__LUXURY_TREE__）
├── config.js                  # 场景常量与三套主题声明式配置
├── state.js                   # 运行时状态与模式切换
├── graphics/
│   ├── textures.js            # 程序化贴图（光晕、拐杖糖、雪花、爱心）
│   ├── geometries.js          # 立体五角星与装饰物几何体
│   ├── materials.js           # 材质库与 InstancedMesh 独立闪烁着色器
│   ├── sceneManager.js        # 场景、相机、灯光、Bloom 后处理与视口自适应
│   ├── treeParticles.js       # 6 组 InstancedMesh 粒子合批与星顶系统
│   ├── backgrounds.js         # 星空 Shader、全屏对称雪花与爱心背景
│   └── photoWall.js           # 照片加载压缩（≤1600px）、聚焦与显存释放
├── interaction/
│   ├── pointerControls.js     # 鼠标/触控拖拽、缩放、点击聚焦、文件拖入
│   └── gestureControls.js     # 按需开启的 MediaPipe 摄像头手势识别
└── ui/
    ├── serializer.js          # tree.json 配置导出与向后兼容导入
    └── uiController.js        # 界面按钮、标题/书信弹窗、打字机展示、音乐控制
```

## 本地运行

由于页面使用原生 ES Module（`<script type="module">`），请通过本地静态服务器打开（`file://` 下浏览器会拦截模块加载）：

```bash
python -m http.server 8765
```

然后在浏览器访问：

```text
http://127.0.0.1:8765/index.html
```

## 主要功能

- **三套主题**：鎏金（星空）、冰雪（全屏飘雪）、芭比（全屏爱心），点击右侧 `主题` 按钮循环切换。
- **照片树**：点击 `添加照片` 或直接拖入图片（大图自动压缩至最长边 1600px）；点击画布中的照片可聚焦放大，支持 `清空照片`。
- **书信展示**：点击 `编辑书信` 撰写内容并保存，之后可通过 `查看书信` 或点击树顶五角星打开；打字过程中点击信纸可立即显示全文。
- **背景音乐**：点击 `背景音乐` 上传音频或拖入音频文件，支持播放/暂停切换。
- **形态切换**：点击 `形态` 按钮、双击画布空白处或按 `Space`，在「圣诞树」与「星云散开」之间切换。
- **摄像头手势（按需开启）**：点击 `手势: 关` 启用摄像头（需要 `localhost` 或 HTTPS）：
  - 👌 **OK 手势**：打开书信
  - ☝️ **食指指向**：聚焦照片（无照片时聚焦树顶星）
  - 🖐️ **张开手掌**：星云散开并随手掌移动旋转
  - 👍 **竖起大拇指 / 四指张开（拇指内收）**：切换主题（按 `G` 键可开关手势切色）
- **导入 / 导出**：支持导出 `tree.json` 配置文件并重新导入（兼容旧版 `tree.json`）。
- **快捷键**：`H` 隐藏/恢复界面、`Space` 切换形态、`Esc` 关闭弹窗/书信/退出聚焦、`←`/`→` 切换聚焦照片。
