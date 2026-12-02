/**
 * 公众号排版预览面板
 *
 * 以 Dialog 形式展示：主题选择 + 预览（iframe 隔离思源全局样式）+ 复制/导出操作。
 */
import { Dialog, showMessage } from "siyuan";
import { convertMarkdownToWechat, wrapHtmlDocument } from "../convert";
import { builtInThemes } from "../themes";
import { copyStyledHtml, copyPlainText } from "./clipboard";

export interface PreviewHost {
    i18n: Record<string, string>;
    /** 读取当前打开的文档（Markdown 与标题），无文档时返回 null */
    getCurrentDoc: () => Promise<{ markdown: string; title: string } | null>;
    /** 默认主题 id */
    getDefaultTheme: () => string;
    getThemeCss: (id: string) => string;
    /** 是否显示代码块 Mac 窗口栏 */
    getShowMacBar: () => boolean;
}

interface PreviewState {
    markdown: string;
    title: string;
    themeCss: string;
    styledHtml: string;
}

export function openPreviewDialog(host: PreviewHost): void {
    const i18n = host.i18n;
    const isNarrow = window.innerWidth < 768;

    const themeOptions = builtInThemes
        .map((theme) => `<option value="${theme.id}">${theme.name}</option>`)
        .join("");

    const dialog = new Dialog({
        title: i18n.previewTitle,
        content: `<div class="b3-dialog__content wemd-panel">
    <div class="wemd-toolbar">
        <span class="wemd-toolbar__label">${i18n.theme}</span>
        <select class="b3-select wemd-theme-select">${themeOptions}</select>
        <label class="wemd-macbar">
            <input type="checkbox" class="b3-switch wemd-macbar-input" />
            <span>${i18n.showMacBar}</span>
        </label>
        <label class="wemd-macbar">
            <input type="checkbox" class="b3-switch wemd-mobile-input" checked />
            <span>${i18n.mobilePreview}</span>
        </label>
        <span class="fn__flex-1"></span>
        <button class="b3-button b3-button--outline wemd-refresh">
            <svg><use xlink:href="#iconRefresh"></use></svg>${i18n.refresh}
        </button>
    </div>
    <div class="wemd-preview wemd-preview--mobile">
        <iframe class="wemd-preview-iframe" sandbox="allow-same-origin"></iframe>
    </div>
    <div class="wemd-actions">
        <button class="b3-button b3-button--text wemd-copy-wechat">${i18n.copyToWechat}</button>
        <button class="b3-button b3-button--outline wemd-copy-html">${i18n.copyHtml}</button>
        <button class="b3-button b3-button--outline wemd-download">${i18n.downloadHtml}</button>
    </div>
</div>`,
        width: isNarrow ? "94vw" : "880px",
        height: "92vh",
    });

    const $ = <T extends HTMLElement>(selector: string) =>
        dialog.element.querySelector(selector) as T;

    const themeSelect = $<HTMLSelectElement>(".wemd-theme-select");
    const macBarInput = $<HTMLInputElement>(".wemd-macbar-input");
    const refreshBtn = $<HTMLButtonElement>(".wemd-refresh");
    const copyWechatBtn = $<HTMLButtonElement>(".wemd-copy-wechat");
    const copyHtmlBtn = $<HTMLButtonElement>(".wemd-copy-html");
    const downloadBtn = $<HTMLButtonElement>(".wemd-download");
    const iframe = $<HTMLIFrameElement>(".wemd-preview-iframe");
    const mobileInput = $<HTMLInputElement>(".wemd-mobile-input");
    mobileInput.addEventListener("change", () => {
        iframe.parentElement.classList.toggle("wemd-preview--mobile", mobileInput.checked);
    });

    themeSelect.value = host.getDefaultTheme();
    macBarInput.checked = host.getShowMacBar();

    let state: PreviewState | null = null;

    const renderPreview = async () => {
        const doc = await host.getCurrentDoc();
        if (!doc) {
            showMessage(i18n.noDoc);
            return;
        }
        const themeCss = host.getThemeCss(themeSelect.value);
        const { html } = convertMarkdownToWechat(doc.markdown, themeCss, {
            showMacBar: macBarInput.checked,
        });
        state = {
            markdown: doc.markdown,
            title: doc.title,
            themeCss,
            styledHtml: html,
        };
        iframe.srcdoc = wrapHtmlDocument(doc.title, html, themeCss);
    };

    const ensureRendered = async (): Promise<PreviewState | null> => {
        if (!state) {
            await renderPreview();
        }
        return state;
    };

    refreshBtn.addEventListener("click", () => {
        state = null;
        void renderPreview();
    });

    themeSelect.addEventListener("change", () => {
        void renderPreview();
    });

    macBarInput.addEventListener("change", () => {
        void renderPreview();
    });

    copyWechatBtn.addEventListener("click", async () => {
        const current = await ensureRendered();
        if (!current) return;
        const ok = await copyStyledHtml(current.styledHtml);
        showMessage(ok ? i18n.copiedWechat : i18n.copyFailed);
    });

    copyHtmlBtn.addEventListener("click", async () => {
        const current = await ensureRendered();
        if (!current) return;
        const ok = await copyPlainText(current.styledHtml);
        showMessage(ok ? i18n.copiedHtml : i18n.copyFailed);
    });

    downloadBtn.addEventListener("click", async () => {
        const current = await ensureRendered();
        if (!current) return;
        const fullHtml = wrapHtmlDocument(
            current.title,
            current.styledHtml,
            current.themeCss,
        );
        const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${current.title || "wemd"}.html`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
        showMessage(i18n.downloadedHtml);
    });

    // 打开面板即渲染一次
    void renderPreview();
}
