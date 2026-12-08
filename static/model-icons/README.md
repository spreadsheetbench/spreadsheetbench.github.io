# 基础模型图标

`getModelIcon(entry)` 按排行榜记录的完整 `model` 名称匹配基础模型系列，返回仓库内的 SVG 路径。Agent、应用、表格产品和未知模型均返回 `null`，页面只展示名称。机构与运行框架字段不参与匹配。

例如，`GPT-6.2-astra` 和 `OpenAI o3` 使用 OpenAI 模型标记。`GPT for Excel`、`Claude Files Opus 4.1` 和 `fabric-rlm (MiniMax M3)` 都按产品名称展示。

维护新模型时，在 [model-icons.js](./model-icons.js) 的 `families` 列表中更新相应系列的完整名称规则。添加新系列时，在本目录保存图标，并记录来源与许可。

## 来源

Claude、OpenAI、Gemini、Kimi、DeepSeek、Hunyuan、GLM、MiniMax、Qwen、Grok、Muse、Mistral、MiMo、Reflection 和 AWS 的 SVG 均原样取自 `@lobehub/icons-static-svg` 1.107.0。该包使用 MIT 许可证，副本保存在 [LICENSE](./LICENSE)。[上游版本](https://github.com/lobehub/lobe-icons/tree/979a584b5e04a0354532c3ec296092ce57d9a9c9) · [npm 发布包](https://www.npmjs.com/package/@lobehub/icons-static-svg/v/1.107.0) · [Muse（Meta）图标说明](https://icons.lobehub.com/components/muse/)

Ergo 1.0 没有单独的模型图标，使用发布方 Amazon 的 AWS 彩色标记（`aws-color.svg`）。

SubQ Savant 1.4 使用发布方 Subquadratic 官网的图标。`subq.svg` 原样取自官网 favicon。标记归发布方所有。[官网](https://subq.ai/) · [官方原图](https://subq.ai/favicon.svg)

Inkling 2 Mini 和 Inkling 2 Small 使用发布方 Thinking Machines Lab 的方形标记。`thinking-machines.svg` 根据官网 180 × 180 像素的图标，以两层圆角矩形保存原有配色和比例。合作方排行榜内嵌的 Thinking Machines 图标与官网 PNG 字节一致。标记归发布方所有。[Inkling 官方模型卡](https://thinkingmachines.ai/model-card/inkling/) · [官方原图](https://thinkingmachines.ai/images/apple-touch-icon.png)
