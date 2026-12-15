# WeMD 思源插件维护指引

本插件沿用 [plugin-sample-vite 的开发流程](https://github.com/frostime/plugin-sample-vite/blob/main/README.zh-CN.md)，但排版引擎直接来自工作区的 `packages/core/src/index.ts`。`siyuan` 由宿主提供；单独打开 `dist/index.js` 不是有效的插件测试。

## 本地开发

在仓库根目录执行 `pnpm install`。以下命令也从根目录运行：

| 命令                                         | 用途                                                             |
| -------------------------------------------- | ---------------------------------------------------------------- |
| `pnpm --filter siyuan-plugin-wemd check`     | 检查插件与 Vite 配置的 TypeScript 类型                           |
| `pnpm --filter siyuan-plugin-wemd dev`       | 监听源码并生成插件目录 `dev/`                                    |
| `pnpm --filter siyuan-plugin-wemd make-link` | 将开发目录链接到所选思源工作空间，仅在确认目标后执行             |
| `pnpm --filter siyuan-plugin-wemd build`     | 重新生成 `packages/siyuan-plugin/dist/` 和同目录的 `package.zip` |

Windows 若缺少符号链接权限，可启用系统开发者模式或使用包内 `make-link-win` 脚本。不要手改 `dist/`，也不要在未确认目标的情况下安装到用户的笔记空间。

## 修改入口

- **右侧面板**：在 `src/index.ts` 的 `onload()` 首次 `await` 之前用 `addDock` 注册 `RightTop`。侧栏图标、顶栏和命令共用同一个 Dock。`src/ui/preview.ts` 挂载到宿主提供的元素，不创建 Dialog。手机端使用原生侧栏，不强行左右分屏。
- **当前文档**：取活动编辑器的 `protyle.block.rootID`，通过 `switch-protyle` 跟随切换。面板获得焦点不改变来源；“刷新”重新读取该笔记的最新正文，直接复制命令独立定位活动笔记。不要将 `getAllEditor()` 的数组顺序当成标签激活顺序。
- **标题与正文**：`src/api.ts` 调用 `/api/export/exportMdContent`。排版请求传 `yfm: false`，避免内核附加的 YAML 被 Markdown 当作标题；HTML 文档标题取自返回的 `hPath`。不要按字段名称全局删除正文里的 `title:` 或 `date:`。
- **引用兼容**：微信公众号的引用组件限制单条文字引用不超过 300 字。`src/convert.ts` 在主题样式内联后用 `convertBlockquotesToSections` 把 `blockquote` 换成 `section`，保留类名和内联样式，外观不变但不再触发公众号的引用字数限制；不要改回输出 `blockquote`。
- **独立主题**：与网页端 `themeStore.getThemeCSS` 一样，按选中 ID 取一份完整 CSS，不叠加其他主题。右侧“自定义主题”支持从内置主题另存、编辑、删除、导入 `.css` 和导出 `.css`。网页版导出的 v1 可视化 `.json` 通过原版 `generateCSS` 转为可编辑的 CSS 主题，不保留可视化编辑参数。选择会记为默认值，预览、复制与下载共用。主题库存于插件数据 `wemd-themes.json`；升级时会把旧 `customCss` 与原默认主题合成为独立的迁移主题。
- **手机预览**：`src/ui/preview.ts` 只切换 iframe 外部的布局类；宽度在 `src/index.scss` 中定义，对齐 `apps/web/src/components/Preview/MarkdownPreview.css` 的 402px 画布。预览窄于 402px 时跟随容器；切勿把模拟宽度写进导出正文。
- **设置与文案**：用现有 `SettingUtils` 注册持久化设置，同时更新 `public/i18n/zh-CN.json` 和 `en.json`。除非要改变框架行为，否则无需改 `src/libs/` 或同步整个上游模板。

## 宿主验收

1. 同时打开 A、B，激活 B，从顶栏打开排版预览，应在右侧显示 B，左侧编辑器仍可输入。切回 A，预览应跟随；编辑 A 后点击“刷新”应读取改动。重复执行打开命令不应产生第二个面板，收起后可从侧栏图标重新打开。
2. 使用思源导出时会带 `title/date/lastmod` 的笔记。预览和复制结果不应出现自动附加的字段；正文中刻意写的 `date:` 或分隔线应保留。
3. 在右侧导入 `templates/Aurora-Glass.css`，再另存第二个不同颜色的主题。切换内置和两个自定义主题，检查样式互不影响；重开后应保留选择，直接复制与下载应反映所选主题。删除当前自定义主题后应回到默认主题。
4. 宽屏打开面板，默认应为居中的手机宽度；关闭“公众号手机预览”后应填满预览区。切换前后复制的 HTML 应一致。缩窄窗口检查按钮及画布不横向溢出。
