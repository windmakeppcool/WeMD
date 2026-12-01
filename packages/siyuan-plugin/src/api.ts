/**
 * 思源 kernel API 封装（仅包含本插件用到的接口）
 *
 * 参考思源 API 文档：https://github.com/siyuan-note/siyuan/blob/master/API_zh_CN.md
 */
import { fetchSyncPost } from "siyuan";
import type { IWebSocketData } from "siyuan";

export interface ApiResponse<T = any> {
    ok: boolean;
    raw: IWebSocketData;
    data: T | null;
}

/**
 * 执行一次思源 kernel API 请求，同时保留状态码与原始响应。
 */
export async function request<T = any>(url: string, data?: any): Promise<ApiResponse<T>> {
    const raw: IWebSocketData = await fetchSyncPost(url, data);
    const ok = raw.code === 0;
    return {
        ok,
        raw,
        data: ok ? (raw.data as T) : null,
    };
}

/**
 * 导出文档的 Markdown 内容。
 * @see https://github.com/siyuan-note/siyuan/issues/14032
 */
export async function exportMdContent(id: DocumentId, options?: {
    refMode?: 2 | 3 | 4;
    embedMode?: 0 | 1;
    yfm?: boolean;
}): Promise<ApiResponse<IResExportMdContent>> {
    return request<IResExportMdContent>("/api/export/exportMdContent", {
        id,
        ...(options ?? {}),
    });
}
