# T MD

三端自适应 Markdown 编辑预览应用。桌面端提供文档列表、编辑器、预览三栏工作台；平板端横向展示文档；手机端切换为更紧凑的标签式编辑和预览体验。

## 功能

- Markdown 实时编辑和预览
- 支持 GFM 表格、任务列表、引用和代码块高亮
- 支持 Mermaid 图表预览
- 多文档管理，自动保存到浏览器本地存储
- 导入 `.md` / `.markdown` / 文本文档
- 导出当前 Markdown 文档
- 桌面、平板、手机三端响应式布局

## Mermaid 示例

使用 `mermaid` fenced code block 编写图表：

````md
```mermaid
flowchart TD
  A[打开文档] --> B[编辑 Markdown]
  B --> C[实时预览]
  C --> D[保存文件]
```
````

## 开发

```bash
npm install
npm run dev
```

打开 `http://127.0.0.1:5173/` 预览应用。

## 桌面运行与打包

本地桌面预览：

```bash
npm run desktop:dev
```

打包前可使用统一构建步骤生成 `dist/`：

```bash
npm run desktop:build
```

按当前宿主平台使用配置中声明的目标打包：

```bash
npm run desktop:pack
```

分平台打包命令：

```bash
npm run desktop:pack:win
npm run desktop:pack:mac
npm run desktop:pack:linux
```

`desktop:dist` 保留为兼容入口，等价于 `npm run desktop:pack`。

桌面打包产物输出到 `release/`。常见产物包括：

- Windows：portable / NSIS `.exe`
- macOS：`.dmg` / `.zip`
- Linux：`.AppImage` / `.tar.gz`

跨平台构建限制：

- Windows 包建议在 Windows 主机构建。
- macOS 包建议在 macOS 主机构建，正式分发通常需要签名和 notarization。
- Linux 包建议在 Linux 主机或 Linux 容器构建。
- `electron-builder --mac` / `--linux` / `--win` 不代表任意宿主系统都能稳定产出所有平台正式安装包。

当前未配置桌面打包图标。正式发布前建议准备 `build/icon.ico`、`build/icon.icns`、`build/icon.png`，再配置到 `electron-builder`。

## 验证

```bash
npm run lint
npm run build
```
