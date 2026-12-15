/**
 * Markdown -> 微信公众号兼容 HTML
 *
 * 复用 WeMD 核心（@wemd/core）的解析与样式内联能力：
 * 1. createMarkdownParser 将 Markdown 渲染为 HTML（GFM、表格、公式、代码高亮等）
 * 2. processHtml 借助 juice 把主题 CSS 内联到每个元素，得到微信公众号可保留的样式
 */
import {
  convertBlockquotesToSections,
  createMarkdownParser,
  processHtml,
} from "@wemd/core";
// 公式样式随主题一起内联，避免污染思源全局样式
import katexCss from "katex/dist/katex.min.css?raw";

export interface ConvertOptions {
  /** 代码块是否显示 macOS 风格的窗口栏圆点 */
  showMacBar?: boolean;
}

export interface ConvertResult {
  /** 已内联样式、可直接粘贴到公众号的完整 HTML（含 #wemd 容器） */
  html: string;
  /** 未内联样式的原始渲染 HTML */
  rawHtml: string;
}

/**
 * 微信公众号会过滤 <input> 标签，把任务列表的复选框转成 emoji。
 */
const convertCheckboxesToEmoji = (html: string): string => {
  let result = html.replace(/<input[^>]*checked[^>]*>/gi, "✅&nbsp;");
  result = result.replace(
    /<input[^>]*type=["']checkbox["'][^>]*>/gi,
    "⬜&nbsp;",
  );
  return result;
};

/**
 * 将 Markdown 转换为已内联主题样式的微信公众号 HTML。
 */
export function convertMarkdownToWechat(
  markdown: string,
  themeCss: string,
  options: ConvertOptions = {},
): ConvertResult {
  const parser = createMarkdownParser({
    mathRenderer: "katex",
    showMacBar: options.showMacBar === true,
  });
  const rawHtml = parser.render(markdown ?? "");
  const css = themeCss ? `${themeCss}\n${katexCss}` : katexCss;
  const styled = processHtml(rawHtml, css, true, true);
  return {
    html: convertCheckboxesToEmoji(convertBlockquotesToSections(styled)),
    rawHtml: convertBlockquotesToSections(rawHtml),
  };
}

/**
 * 将内联样式后的正文片段包装为一个可直接打开的完整 HTML 文档。
 * @param extraCss 追加的样式（如主题 CSS，用于预览/导出时补充无法内联的规则）
 */
export function wrapHtmlDocument(
  title: string,
  bodyHtml: string,
  extraCss = "",
): string {
  const styleTag = extraCss
    ? `<style>\n${extraCss.replace(/<\/style/gi, "<\\/style")}\nhtml,body{margin:0;padding:0;background:#ffffff;}\nbody{padding:24px 16px;box-sizing:border-box;}\n</style>`
    : "";
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</title>
${styleTag}
</head>
<body style="margin:0;background:#ffffff;">
${bodyHtml}
</body>
</html>`;
}
