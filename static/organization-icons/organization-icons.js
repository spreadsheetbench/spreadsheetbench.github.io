// Keys match the organization field used by the three historical boards.
const organizationIcons = new Map([
  ["Acephalt Inc.", "/static/organization-icons/acephalt-inc.svg"],
  ["Alibaba", "/static/model-icons/qwen-color.svg"],
  ["Anthropic", "/static/model-icons/claude-color.svg"],
  ["arito", "/static/organization-icons/arito.png"],
  ["ByteDance Lark Base & NovaBase Team", "/static/organization-icons/bytedance-lark-base-novabase-team.png"],
  ["Catalyst", "/static/organization-icons/catalyst.png"],
  ["DealGlass", "/static/organization-icons/dealglass.png"],
  ["Decide", "/static/organization-icons/decide.svg"],
  ["Decide AI", "/static/organization-icons/decide.svg"],
  ["DeepSeek", "/static/model-icons/deepseek-color.svg"],
  ["Emblem", "/static/organization-icons/emblem.png"],
  ["Google", "/static/model-icons/gemini-color.svg"],
  ["GRID", "/static/organization-icons/grid.png"],
  ["Kingsoft Office", "/static/organization-icons/kingsoft-office.png"],
  ["Leni Inc.", "/static/organization-icons/leni-inc.png"],
  ["Microsoft", "/static/organization-icons/microsoft.svg"],
  ["MiniMax", "/static/organization-icons/minimax.png"],
  ["Moonshot", "/static/organization-icons/moonshot.svg"],
  ["Nobie", "/static/organization-icons/nobie.svg"],
  ["OpenAI", "/static/model-icons/openai.svg"],
  ["Shortcut.ai", "/static/organization-icons/shortcut-ai.svg"],
  ["Talarian", "/static/organization-icons/talarian.png"],
  ["Univer", "/static/organization-icons/univer.svg"],
  ["Vertex Consulting", "/static/organization-icons/vertex-consulting.png"],
  ["Zhipu.AI", "/static/organization-icons/zhipu-ai.svg"]
]);

export function getOrganizationIcon(organization) {
  return organizationIcons.get(organization) ?? null;
}

export function getOrganizationInitials(organization) {
  if (!organization) return "";
  const words = organization.split(/[\s.&]+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  return organization.slice(0, 1).toUpperCase() + organization.slice(1, 2).toLowerCase();
}
