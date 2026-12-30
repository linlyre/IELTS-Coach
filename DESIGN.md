# DESIGN.md · AI 雅思写作提分教练本地设计系统规范

> **定位**：面向中文雅思备考生的 Task 2 私人写作教练（IELTS Writing Growth Coach）  
> **设计基调**：**A · 牛津书房 · 学术森林金**（借鉴 Anthropic Claude × The Economist × Craft Docs）  
> **动效逻辑**：**纸墨阻尼（Measured Academic）**

## 1. 色彩体系（Color Tokens）

| 语义角色 | 变量名 | 色值 | 使用场景 |
| :--- | :--- | :--- | :--- |
| 画布底色 | `--background` | `#F7F6F2` | 宣纸暖白全局背景 |
| 外壳/内嵌表面 | `--surface` | `#FAF9F5` | 应用主容器、原文阅读纸面 |
| 主卡片表面 | `--surface-card` | `#FFFFFF` | 诊断卡、表单卡、检视器卡片 |
| 主边框 / 弱边框 | `--border` / `--border-subtle` | `#E2E4DC` / `#EBECE6` | 卡片描边、分割线 |
| 主文字 / 次文字 / 弱文字 | `--foreground` / `--text-secondary` / `--text-muted` | `#132018` / `#5A665E` / `#7E8881` | 正文、说明、元数据 |
| 品牌深牛津绿 | `--brand-deep` | `#123D24` | 主按钮、主标题、重点选中态 |
| 品牌苔藓绿 | `--brand-moss` | `#245B3A` | 进度条、链接、图标强调 |
| 品牌柔绿底 | `--brand-soft` | `#E9F2EC` | 激活导航底、柔绿标签 |
| Hero 深绿底板 | `--brand-hero` | `#163D26` | 报告页/首页核心诊断头深色区 |
| 学术暖金（点睛） | `--accent-gold` / `--accent-gold-soft` / `--accent-gold-text` | `#C68B2C` / `#FBF4E4` / `#8A5B0E` | `Band 7+`、`v2 +0.5/+1.0` 提分徽章 |
| 标红语义色（错误/删除） | `--diff-red` / `--diff-red-soft` / `--diff-red-border` | `#B44335` / `#FDF1EF` / `#EFC6BF` | 标红错句、词级 Diff 删除线 |
| 标黄语义色（表达升级） | `--diff-yellow` / `--diff-yellow-soft` / `--diff-yellow-border` | `#946200` / `#FEF8E6` / `#E8D59C` | 标黄可升级表达 |
| 修订翠绿（新增/通过） | `--diff-green` / `--diff-green-soft` / `--diff-green-border` | `#1D6B42` / `#EBF7F0` / `#BBDAC7` | 词级 Diff 新增词、判分通过 |

## 2. 字体与数字排版（Typography）

- **英文字体与数字**：`Inter`（via `next/font/google`，CSS 变量 `--font-inter`）
- **中文正文**：`Noto Sans SC`（via `next/font/google`，CSS 变量 `--font-noto-sans-sc`）
- **学术标题**：`Noto Serif SC`（via `next/font/google`，CSS 变量 `--font-noto-serif-sc`）
- **分数排版铁律**：全站所有雅思总分、目标分、四维分项统一使用 `formatBand()` 输出一位小数（如 `6.0`、`6.5`、`7.0`），并挂载 `.band-num`（`font-variant-numeric: tabular-nums`），严禁出现 `6` 与 `6.5` 混排。

## 3. 动效与交互逻辑（Measured Academic）

- **统一阻尼曲线**：`cubic-bezier(0.22, 1, 0.36, 1)`（快出慢收、稳重克制，零浮夸弹跳）
- **时长分级**：
  - 微交互（按钮/标签 hover & active）：`160ms–200ms`
  - 面板切换与检视器入场（`academic-enter`）：`280ms`
  - 高亮脉冲锚点（`mark-pulse`）：`700ms`
  - 诊断分数字递增滚动：`700ms`
  - 闪卡 3D 翻面：`420ms`
- **无障碍兜底**：全局启用 `@media (prefers-reduced-motion: reduce)` 降级规则。

## 4. 关键布局约定

- 应用外壳 `AppShell` **必须使用 `overflow-x-clip`** 而非 `overflow-hidden`，确保桌面端 `xl:sticky` 侧栏与单点检视器正常吸顶。
- 危险操作（如删除作文）**严禁使用浏览器原生 `window.confirm` / `window.alert`**，统一使用自定义磨砂 `<ConfirmDialog />` 与内联/轻量反馈。
- 页面面向中文用户，免责声明统一使用简洁中文小字（`12px`），置于页脚位置。
