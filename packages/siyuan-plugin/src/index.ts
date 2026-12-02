/**
 * WeMD 公众号排版 —— 思源笔记插件
 *
 * 复用 @wemd/core 的排版引擎：Markdown -> 微信公众号兼容的内联样式 HTML，
 * 并内置多款公众号主题。支持在思源内预览、一键复制到公众号、复制 HTML 源码与导出文件。
 */
import { Plugin, showMessage, getFrontend, getActiveEditor, getAllEditor } from "siyuan";
import "./index.scss";

import { SettingUtils } from "./libs/setting-utils";
import { exportMdContent } from "./api";
import { convertMarkdownToWechat } from "./convert";
import { builtInThemes, DEFAULT_THEME_ID, getThemeById, type WemdTheme } from "./themes";
import { mountPreview } from "./ui/preview";
import { copyStyledHtml } from "./ui/clipboard";

const STORAGE_NAME = "wemd-config";
const THEMES_FILE = "wemd-themes.json";
const ICON_ID = "iconWeMD";
const DOCK_TYPE = "wemd-preview";

/**
 * WeMD 图标（圆角方块 + 字母 W，颜色沿用思源主题变量）
 */
const ICON_SVG = `<symbol id="${ICON_ID}" viewBox="0 0 32 32">
<path d="M5 4h22a1 1 0 0 1 1 1v22a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm2.2 6.4l3.4 12.2h2.7l2.7-8.2 2.7 8.2h2.7l3.4-12.2h-2.8l-2.1 8.1-2.6-8.1h-2.6l-2.6 8.1-2.1-8.1H7.2z"></path>
</symbol>`;

export default class WemdPlugin extends Plugin {
    private isMobile = false;
    private settingUtils: SettingUtils;
    private customThemes: WemdTheme[] = [];
    private previewRootID?: string;
    private refreshPreview?: () => void;
    private dockElement?: Element;
    private dockVisibility?: IntersectionObserver;

    async onload() {
        const frontEnd = getFrontend();
        this.isMobile = frontEnd === "mobile" || frontEnd === "browser-mobile";

        this.addIcons(ICON_SVG);

        // 设置项：默认主题、代码块 Mac 窗口栏
        this.settingUtils = new SettingUtils({
            plugin: this,
            name: STORAGE_NAME,
            callback: () => this.refreshPreview?.(),
        });
        this.settingUtils.addItem({
            key: "defaultTheme",
            value: DEFAULT_THEME_ID,
            type: "select",
            title: this.i18n.settingDefaultTheme,
            description: this.i18n.settingDefaultThemeDesc,
            options: Object.fromEntries(
                builtInThemes.map((theme) => [theme.id, theme.name]),
            ),
        });
        this.settingUtils.addItem({
            key: "showMacBar",
            value: false,
            type: "checkbox",
            title: this.i18n.settingShowMacBar,
            description: this.i18n.settingShowMacBarDesc,
        });
        this.settingUtils.addItem({
            key: "hint",
            value: "",
            type: "hint",
            title: this.i18n.hintTitle,
            description: this.i18n.hintDesc,
        });
        const settingsReady = this.loadThemes();
        const plugin = this;
        this.addDock({
            type: DOCK_TYPE,
            config: {
                position: "RightTop", size: { width: 450, height: 0 },
                icon: ICON_ID, title: this.i18n.previewTitle,
            },
            data: {},
            init() {
                const element = this.element;
                plugin.dockElement = element;
                void settingsReady.then(() => {
                    if (plugin.dockElement !== element) return;
                    plugin.previewRootID ??= plugin.getCurrentRootId();
                    plugin.refreshPreview = mountPreview(element, {
                        i18n: plugin.i18n,
                        getCurrentDoc: () => plugin.getCurrentDoc(plugin.previewRootID),
                        getThemeCss: (id) => plugin.getThemeCss(id),
                        getThemes: () => [...builtInThemes, ...plugin.customThemes],
                        saveThemes: (themes, selected) => plugin.saveThemes(themes, selected),
                        selectTheme: (id) => plugin.settingUtils.setAndSave("defaultTheme", id),
                        getDefaultTheme: () => plugin.getDefaultTheme(),
                        getShowMacBar: () => plugin.getShowMacBar(),
                    });
                    plugin.dockVisibility = new IntersectionObserver(([entry]) => {
                        if (entry.isIntersecting) plugin.refreshPreview?.();
                    });
                    plugin.dockVisibility.observe(element);
                });
            },
            update() { plugin.selectPreviewDoc(plugin.getCurrentRootId()); },
            destroy() {
                if (plugin.dockElement !== this.element) return;
                plugin.dockVisibility?.disconnect();
                plugin.dockElement = undefined;
                plugin.refreshPreview = undefined;
            },
        });
        this.eventBus.on("switch-protyle", this.onSwitchDoc);
        await settingsReady;

        // 命令：打开排版面板 / 复制到公众号
        this.addCommand({
            langKey: "openPanel",
            callback: () => this.openPanel(),
        });
        this.addCommand({
            langKey: "copyToWechat",
            callback: () => this.copyCurrentDoc(),
        });

        console.log(this.i18n.helloPlugin);
    }

    onLayoutReady() {
        this.addTopBar({
            icon: ICON_ID,
            title: this.i18n.addTopBarIcon,
            position: "right",
            callback: () => this.openPanel(),
        });
    }

    onunload() {
        this.eventBus.off("switch-protyle", this.onSwitchDoc);
        this.dockVisibility?.disconnect();
        this.dockElement = undefined;
        this.refreshPreview = undefined;
    }

    private onSwitchDoc = (event: CustomEvent) => {
        this.selectPreviewDoc(event.detail.protyle?.block?.rootID);
    };

    private selectPreviewDoc(rootID?: string) {
        if (!rootID || this.previewRootID === rootID) return;
        this.previewRootID = rootID;
        if (this.dockElement?.getClientRects().length) this.refreshPreview?.();
    }

    async uninstall() {
        await this.removeData(STORAGE_NAME).catch((error) => {
            console.error(`[${this.name}] 清理配置失败:`, error);
        });
    }

    /**
     * 读取当前打开的文档，返回 Markdown 与标题。
     */
    private getCurrentRootId(): string | undefined {
        if (typeof getActiveEditor === "function") {
            return getActiveEditor()?.protyle?.block?.rootID;
        }
        // 旧版思源没有 getActiveEditor；分屏时不能仅凭编辑器顺序判断。
        const visible = (getAllEditor?.() ?? []).filter(({ protyle }) =>
            protyle.element.getClientRects().length > 0);
        const anchor = window.getSelection()?.anchorNode;
        const active = visible.find(({ protyle }) => anchor && protyle.element.contains(anchor))
            ?? visible.find(({ protyle }) => protyle.element.closest(".layout__wnd--active"))
            ?? (visible.length === 1 ? visible[0] : undefined);
        return active?.protyle.block.rootID;
    }

    private async getCurrentDoc(rootID: string | undefined): Promise<{ markdown: string; title: string } | null> {
        if (!rootID) {
            return null;
        }
        const res = await exportMdContent(rootID, { yfm: false });
        if (!res.ok || !res.data) {
            return null;
        }
        const title =
            (res.data.hPath || "").split("/").filter(Boolean).pop() || "WeMD";
        return { markdown: res.data.content || "", title };
    }

    private getDefaultTheme(): string {
        return getThemeById(this.settingUtils.get("defaultTheme"), this.customThemes).id;
    }

    private getThemeCss(id: string): string {
        return getThemeById(id, this.customThemes).css;
    }

    private updateThemeSetting() {
        const select = this.settingUtils.getElement("defaultTheme") as HTMLSelectElement;
        select.replaceChildren(...[...builtInThemes, ...this.customThemes].map(t => new Option(t.name, t.id)));
        select.value = this.getDefaultTheme();
    }

    private async loadThemes() {
        const [config, stored] = await Promise.all([this.settingUtils.load(), this.loadData(THEMES_FILE)]);
        this.customThemes = Array.isArray(stored) ? stored.filter(t =>
            t && typeof t.id === "string" && t.id.startsWith("custom-") &&
            typeof t.css === "string" && typeof t.name === "string") : [];
        if (typeof config?.customCss === "string" && config.customCss.trim()) {
            const id = "custom-legacy";
            const base = getThemeById(config.defaultTheme);
            if (!this.customThemes.some(t => t.id === id)) {
                this.customThemes.push({ id, name: this.i18n.legacyTheme, css: `${base.css}\n${config.customCss}` });
            }
            await this.saveThemes(this.customThemes, id);
        } else {
            this.updateThemeSetting();
        }
    }

    private async saveThemes(themes: WemdTheme[], selected: string) {
        await this.saveData(THEMES_FILE, themes);
        this.customThemes = themes;
        this.updateThemeSetting();
        await this.settingUtils.setAndSave("defaultTheme", selected);
    }

    private getShowMacBar(): boolean {
        return this.settingUtils.get("showMacBar") === true;
    }

    /**
     * 打开排版预览面板。
     */
    private openPanel() {
        this.selectPreviewDoc(this.getCurrentRootId());
        const type = `${this.name}${DOCK_TYPE}`;
        if (this.isMobile) {
            const tab = document.querySelector(`[data-type="sidebar-${type}-tab"]`);
            const sidebar = tab?.closest<HTMLElement>(".side-panel");
            if (sidebar) {
                sidebar.style.transform = "translateX(0px)";
                sidebar.firstElementChild?.dispatchEvent(new CustomEvent("click", { detail: type }));
            }
            return;
        }
        // 查找实际停靠位置，尊重用户在思源中拖动面板后的布局。
        const layout = window.siyuan.layout;
        const dock = [layout?.rightDock, layout?.leftDock, layout?.bottomDock]
            .find(item => item?.data[type]);
        dock?.toggleModel(type, true);
    }

    /**
     * 使用默认主题直接复制当前文档到微信公众号。
     */
    private async copyCurrentDoc() {
        const doc = await this.getCurrentDoc(this.getCurrentRootId());
        if (!doc) {
            showMessage(this.i18n.noDoc);
            return;
        }
        const { html } = convertMarkdownToWechat(doc.markdown, this.getThemeCss(this.getDefaultTheme()), {
            showMacBar: this.getShowMacBar(),
        });
        const ok = await copyStyledHtml(html);
        showMessage(ok ? this.i18n.copiedWechat : this.i18n.copyFailed);
    }
}
