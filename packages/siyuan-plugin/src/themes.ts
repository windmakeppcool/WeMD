/**
 * 内置公众号主题注册表
 *
 * 直接复用 @wemd/core 中导出的主题 CSS，组合方式与 WeMD 网页端保持一致：
 * 基础主题（basic）+ 风格主题 + 代码高亮主题。
 */
import {
  basicTheme,
  codeGithubTheme,
  codeGithubDarkTheme,
  customDefaultTheme,
  academicPaperTheme,
  clearGuideTheme,
  dataBlueprintTheme,
  easternNotesTheme,
  knowledgeBaseTheme,
  luxuryGoldTheme,
  modernEditorialTheme,
  morandiForestTheme,
  receiptTheme,
  sunsetFilmTheme,
  whitespaceGalleryTheme,
} from "@wemd/core";

export interface WemdTheme {
  id: string;
  name: string;
  css: string;
}

/**
 * 可选主题列表。与 WeMD 网页端一致，组合顺序为 basic + 风格 + 代码高亮。
 */
export const builtInThemes: WemdTheme[] = [
  {
    id: "default",
    name: "默认主题",
    css: basicTheme + "\n" + customDefaultTheme + "\n" + codeGithubTheme,
  },
  {
    id: "data-blueprint",
    name: "数据蓝图",
    css: basicTheme + "\n" + dataBlueprintTheme + "\n" + codeGithubDarkTheme,
  },
  {
    id: "eastern-notes",
    name: "东方笺谱",
    css: basicTheme + "\n" + easternNotesTheme + "\n" + codeGithubDarkTheme,
  },
  {
    id: "clear-guide",
    name: "清晰指南",
    css: basicTheme + "\n" + clearGuideTheme + "\n" + codeGithubDarkTheme,
  },
  {
    id: "whitespace-gallery",
    name: "留白画册",
    css: basicTheme + "\n" + whitespaceGalleryTheme + "\n" + codeGithubDarkTheme,
  },
  {
    id: "academic-paper",
    name: "学术论文",
    css: basicTheme + "\n" + academicPaperTheme + "\n" + codeGithubTheme,
  },
  {
    id: "knowledge-base",
    name: "知识库",
    css: basicTheme + "\n" + knowledgeBaseTheme + "\n" + codeGithubTheme,
  },
  {
    id: "luxury-gold",
    name: "黑金奢华",
    css: basicTheme + "\n" + luxuryGoldTheme + "\n" + codeGithubTheme,
  },
  {
    id: "morandi-forest",
    name: "莫兰迪森林",
    css: basicTheme + "\n" + morandiForestTheme + "\n" + codeGithubTheme,
  },
  {
    id: "modern-editorial",
    name: "编辑部手记",
    css: basicTheme + "\n" + modernEditorialTheme + "\n" + codeGithubDarkTheme,
  },
  {
    id: "receipt",
    name: "购物小票",
    css: basicTheme + "\n" + receiptTheme + "\n" + codeGithubTheme,
  },
  {
    id: "sunset-film",
    name: "落日胶片",
    css: basicTheme + "\n" + sunsetFilmTheme + "\n" + codeGithubTheme,
  },
];

export const DEFAULT_THEME_ID = builtInThemes[0].id;

export function getThemeById(id: string | undefined, custom: WemdTheme[] = []): WemdTheme {
  return builtInThemes.find((theme) => theme.id === id) ?? custom.find((theme) => theme.id === id) ?? builtInThemes[0];
}
