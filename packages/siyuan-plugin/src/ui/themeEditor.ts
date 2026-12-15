import { showMessage } from "siyuan";
import { generateCSS } from "../../../../apps/web/src/components/Theme/ThemeDesigner/generateCSS";
import { DEFAULT_THEME_ID, type WemdTheme } from "../themes";

export interface ThemeHost {
    i18n: Record<string, string>;
    getThemes: () => WemdTheme[];
    getDefaultTheme: () => string;
    selectTheme: (id: string) => Promise<unknown>;
    saveThemes: (themes: WemdTheme[], selected: string) => Promise<void>;
}

export function mountThemeEditor(
    root: Element, select: HTMLSelectElement, host: ThemeHost, render: () => void,
) {
    const t = host.i18n;
    root.innerHTML = `<details><summary>${t.customThemes}</summary>
        <fieldset class="wemd-theme-fields">
            <input class="b3-text-field" aria-label="${t.themeName}" placeholder="${t.themeName}" required>
            <textarea class="b3-text-field" aria-label="CSS" spellcheck="false" rows="6"></textarea>
            <div class="wemd-toolbar">
                <button type="button" class="b3-button" data-action="save">${t.saveTheme}</button>
                <button type="button" data-action="copy">${t.saveAsTheme}</button>
                <button type="button" data-action="import">${t.importTheme}</button>
                <button type="button" data-action="export">${t.exportTheme}</button>
                <button type="button" data-action="delete">${t.deleteTheme}</button>
                <input type="file" accept=".css,.json" hidden>
            </div>
        </fieldset></details>`;
    const name = root.querySelector<HTMLInputElement>("input:not([type])");
    const css = root.querySelector("textarea");
    const file = root.querySelector<HTMLInputElement>("[type=file]");
    const fields = root.querySelector("fieldset");
    const button = (action: string) => root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
    const custom = () => host.getThemes().filter(t => t.id.startsWith("custom-"));
    const uniqueName = (base: string) => {
        const used = new Set(host.getThemes().map(t => t.name));
        let result = base;
        for (let n = 1; used.has(result); n++) result = `${base} (${n})`;
        return result;
    };
    const sync = () => {
        const themes = host.getThemes();
        const active = themes.find(t => t.id === host.getDefaultTheme()) ?? themes[0];
        select.replaceChildren(...themes.map(t => new Option(t.name, t.id)));
        select.value = active.id;
        const isCustom = active.id.startsWith("custom-");
        name.value = isCustom ? active.name : uniqueName(active.name);
        css.value = active.css;
        button("save").hidden = !isCustom;
        button("delete").hidden = !isCustom;
    };
    const commit = async (mutate: () => Promise<unknown>) => {
        select.disabled = fields.disabled = true;
        try {
            await mutate();
            sync();
            render();
        } catch (error) {
            console.error("[WeMD] Theme:", error);
            showMessage(t.themeFailed);
            select.value = host.getDefaultTheme();
        } finally {
            select.disabled = fields.disabled = false;
        }
    };
    const create = (name: string, css: string) => {
        const id = `custom-${Date.now()}-${crypto.getRandomValues(new Uint32Array(1))[0]}`;
        return host.saveThemes([...custom(), { id, name: uniqueName(name), css }], id);
    };
    const save = (asCopy: boolean) => {
        if (!name.value.trim() || !css.value.trim()) {
            showMessage(t.themeRequired);
            return;
        }
        const edited = { id: select.value, name: name.value.trim(), css: css.value };
        void commit(() => asCopy ? create(edited.name, edited.css)
            : host.saveThemes(custom().map(item => item.id === edited.id ? edited : item), edited.id));
    };
    button("save").onclick = () => save(false);
    button("copy").onclick = () => save(true);
    button("delete").onclick = () => {
        if (window.confirm(t.confirmDeleteTheme)) {
            void commit(() => host.saveThemes(custom().filter(item => item.id !== select.value), DEFAULT_THEME_ID));
        }
    };
    button("import").onclick = () => file.click();
    file.onchange = () => {
        const source = file.files?.[0];
        file.value = "";
        if (!source) return;
        void commit(async () => {
            const text = await source.text();
            if (/\.json$/i.test(source.name)) {
                const data = JSON.parse(text);
                if (data?.version !== 1 || typeof data.name !== "string" || !data.designerVariables) {
                    throw new Error("Invalid WeMD visual theme");
                }
                await create(data.name.trim() || t.customThemes, generateCSS(data.designerVariables));
            } else if (/\.css$/i.test(source.name) && text.trim()) {
                await create(source.name.slice(0, -4) || t.customThemes, text);
            } else {
                throw new Error("Expected a CSS or WeMD JSON file");
            }
        });
    };
    button("export").onclick = () => {
        const url = URL.createObjectURL(new Blob([css.value], { type: "text/css;charset=utf-8" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `${name.value.trim() || "theme"}.css`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    select.onchange = () => { void commit(() => host.selectTheme(select.value)); };
    sync();
    return sync;
}
