/**
 * 剪贴板复制工具
 *
 * 微信公众号会清洗最外层容器的样式，因此需要让浏览器把「继承后的计算样式」
 * 逐个落到节点上——这正是原生选区 + execCommand("copy") 的行为。
 * 复制失败时再回退到异步 Clipboard API。
 */

const getRenderedPlainText = (container: HTMLElement): string => {
    const innerText = container.innerText;
    if (typeof innerText === "string" && innerText.trim().length > 0) {
        return innerText;
    }
    return container.textContent || "";
};

/**
 * 选中容器内容并使用原生复制命令，确保内联/继承样式被完整序列化。
 */
const copyViaNativeExecCommand = (container: HTMLElement): boolean => {
    const selection = window.getSelection();
    if (!selection) return false;

    let payloadWritten = false;
    const handleCopy = (event: Event) => {
        const clipboardEvent = event as ClipboardEvent;
        if (!clipboardEvent.clipboardData) return;
        try {
            clipboardEvent.clipboardData.setData("text/html", container.innerHTML);
            clipboardEvent.clipboardData.setData("text/plain", getRenderedPlainText(container));
            clipboardEvent.preventDefault();
            payloadWritten = true;
        } catch {
            payloadWritten = false;
        }
    };

    document.addEventListener("copy", handleCopy, true);
    try {
        const range = document.createRange();
        range.selectNodeContents(container);
        selection.removeAllRanges();
        selection.addRange(range);
        const commandSucceeded = document.execCommand("copy");
        return commandSucceeded || payloadWritten;
    } catch {
        return false;
    } finally {
        document.removeEventListener("copy", handleCopy, true);
        selection.removeAllRanges();
    }
};

/**
 * 将已内联样式的 HTML 写入剪贴板。
 * @param html 内联样式后的完整 HTML（通常包含 #wemd 容器）
 * @returns 是否复制成功
 */
export async function copyStyledHtml(html: string): Promise<boolean> {
    if (!html) return false;

    // 离屏容器：保证 execCommand 能取到渲染后的计算样式
    const container = document.createElement("div");
    container.style.position = "fixed";
    container.style.top = "0";
    container.style.left = "-10000px";
    container.style.width = "760px";
    container.style.colorScheme = "light";
    container.style.color = "#000000";
    container.style.background = "#ffffff";
    container.innerHTML = html;
    document.body.appendChild(container);

    try {
        if (copyViaNativeExecCommand(container)) {
            return true;
        }
        if (navigator.clipboard && window.ClipboardItem) {
            const htmlBlob = new Blob([container.innerHTML], { type: "text/html" });
            const textBlob = new Blob([getRenderedPlainText(container)], { type: "text/plain" });
            await navigator.clipboard.write([
                new ClipboardItem({
                    "text/html": htmlBlob,
                    "text/plain": textBlob,
                }),
            ]);
            return true;
        }
        return false;
    } catch (error) {
        console.error("[WeMD] 复制失败:", error);
        return false;
    } finally {
        container.remove();
    }
}

/**
 * 复制纯文本（用于复制 HTML 源码）。
 */
export async function copyPlainText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        // 回退到 textarea + execCommand
        try {
            const textarea = document.createElement("textarea");
            textarea.value = text;
            textarea.style.position = "fixed";
            textarea.style.left = "-10000px";
            document.body.appendChild(textarea);
            textarea.select();
            const ok = document.execCommand("copy");
            textarea.remove();
            return ok;
        } catch {
            return false;
        }
    }
}
