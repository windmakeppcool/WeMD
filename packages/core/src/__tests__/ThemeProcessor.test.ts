import { describe, expect, it } from "vitest";
import { createMarkdownParser } from "../MarkdownParser";
import { basicTheme } from "../themes/basic";
import { convertBlockquotesToSections, processHtml } from "../ThemeProcessor";

describe("ThemeProcessor mac bar", () => {
  it("保留 pre 与 code 之间的 Mac Bar 圆点，并保持代码空格保护", () => {
    const html =
      '<pre class="custom"><span class="mac-sign" style="display:block;padding:10px 14px 0;line-height:0;"><span class="mac-dot" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:rgb(237,108,96);"></span><span class="mac-dot" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:rgb(247,193,81);"></span><span class="mac-dot" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:rgb(100,200,86);"></span></span><code class="hljs language-ts">  const a = 1;\n    console.log(a);</code></pre>';
    const css = `
      #wemd pre.custom > .mac-sign {
        display: block;
      }
    `;

    const output = processHtml(html, css, false, true);

    expect(output.match(/class="mac-dot"/g)).toHaveLength(3);
    expect(output).not.toContain("<svg");
    expect(output).toMatch(
      /<pre[^>]*>\s*<span[^>]*>[\s\S]*class="mac-dot"[\s\S]*<\/span><code/i,
    );
    expect(output).not.toMatch(/<code[^>]*>[\s\S]*class="mac-dot"/i);
    expect(output).toContain("&nbsp;&nbsp;const a = 1;");
    expect(output).toContain("\n&nbsp;&nbsp;&nbsp;&nbsp;console.log(a);");
  });
});

describe("convertBlockquotesToSections", () => {
  it("替换引用标签并保留类名与内联样式", () => {
    const html =
      '<section id="wemd"><blockquote class="multiquote-1" style="border-left:3px solid #ddd;"><p>引用文字</p><blockquote class="multiquote-1">嵌套引用</blockquote></blockquote></section>';

    const output = convertBlockquotesToSections(html);

    expect(output).not.toContain("blockquote");
    expect(output).toContain(
      '<section class="multiquote-1" style="border-left:3px solid #ddd;">',
    );
    expect(output.match(/<section/g)).toHaveLength(3);
    expect(output.match(/<\/section>/g)).toHaveLength(3);
    expect(output).toContain("<p>引用文字</p>");
  });

  it("不改动代码块等文本中已转义的引用标签", () => {
    const html =
      '<pre class="custom"><code class="hljs">&lt;blockquote&gt;示例&lt;/blockquote&gt;</code></pre>';

    expect(convertBlockquotesToSections(html)).toBe(html);
  });

  it("不匹配名称以 blockquote 开头的其他标签", () => {
    const html = "<blockquotes>保留</blockquotes>";

    expect(convertBlockquotesToSections(html)).toBe(html);
  });

  it("样式内联后再转换，长引用保留外观且不再输出 blockquote", () => {
    const markdown = `> ${"引用文字".repeat(100)}`;
    const parser = createMarkdownParser({ mathRenderer: "katex" });
    const styled = processHtml(parser.render(markdown), basicTheme, true, true);
    const output = convertBlockquotesToSections(styled);

    expect(styled).toContain("<blockquote");
    expect(output).not.toContain("blockquote");
    expect(output).toContain('class="multiquote-1"');
    expect(output).toContain("border-left:");
    expect(output).toContain("引用文字".repeat(100));
  });
});
