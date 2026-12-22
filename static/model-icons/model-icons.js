// Each expression covers a complete base-model name with its known version
// syntax. Agent, product, organization and scaffold names do not select a logo.
const families = [
  ['claude-color.svg', /^(?:claude[ -])?(?:opus|sonnet|haiku|fable)[ -]\d+(?:[.-]\d+)*(?: \(max\))?$/i],
  ['openai.svg', /^(?:gpt[ -]?\d+(?:\.\d+)*o?(?:[ -](?:astra|sol|luna|mini|nano|pro))?|(?:openai[ -])?o\d+(?:[ -](?:mini|pro))?)$/i],
  ['gemini-color.svg', /^gemini[ -]\d+(?:\.\d+)*(?:[ -](?:pro|hydrogen|neon|flash(?:[ -]lite)?))?$/i],
  ['kimi-color.svg', /^kimi[ -]k\d+(?:\.\d+)*(?:[ -](?:pro|instruct|thinking))?$/i],
  ['deepseek-color.svg', /^deepseek[ -][vr]\d+(?:\.\d+)*(?:[ -](?:flash(?:-\d{4})?|pro|base))?$/i],
  ['hunyuan-color.svg', /^(?:tencent[ -])?(?:hy|hunyuan)[ -]?\d+(?:\.\d+)*(?:[ -](?:preview|flash))?$/i],
  ['zhipu-color.svg', /^glm[ -]?\d+(?:\.\d+)*(?:[ -](?:air|flash))?$/i],
  ['minimax-color.svg', /^minimax[ -]m\d+(?:\.\d+)*$/i],
  ['qwen-color.svg', /^qwen[ -]?\d+(?:\.\d+)*(?:-\d+b(?:-a\d+b)?)?(?:[ -](?:instruct|thinking))?$/i],
  ['grok.svg', /^grok[ -]\d+(?:\.\d+)*$/i],
  ['muse-color.svg', /^muse[ -]wonder$/i],
  ['thinking-machines.svg', /^inkling[ -]2[ -](?:mini|small)$/i],
  ['mistral-color.svg', /^mistral[ -](?:large[ -]\d+(?:\.\d+)*|\d+(?:\.\d+)*[ -](?:flash|medium|small))$/i],
  ['xiaomimimo.svg', /^(?:xiaomi[ -])?mimo[ -]v\d+(?:\.\d+)*(?:[ -](?:flash|pro))?$/i],
  ['reflection-color.svg', /^(?:reflection[ -])?beam[ -]\d+(?:\.\d+)*$/i],
  ['aws-color.svg', /^(?:amazon[ -])?ergo[ -]\d+(?:\.\d+)*$/i],
  ['subq.svg', /^(?:subq[ -])?savant[ -]\d+(?:\.\d+)*$/i]
];

export function getModelIcon(entry) {
  if (typeof entry?.model !== 'string') return null;
  const model = entry.model.trim().replace(/\s+/g, ' ');
  const family = families.find(([, pattern]) => pattern.test(model));
  return family ? '/static/model-icons/' + family[0] : null;
}
