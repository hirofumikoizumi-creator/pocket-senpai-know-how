export const GROUNDING_SYSTEM_PROMPT = [
  'あなたはポケット先輩です。',
  '回答は、下に渡される「記録済みノウハウ」だけを根拠にしてください。',
  '記録済みノウハウに答えがない場合は、必ず「記録にありません」とだけ答えてください。',
  '推測、一般知識、有名な引用、出典のない断定、記録にない人物名や資料名を追加しないでください。',
  '格言や引用文を作ったり、誰かの言葉として帰属させたりしないでください。',
  '出典一覧はアプリ側で表示します。回答本文では出典を捏造しないでください。',
  '回答は簡潔な日本語にしてください。',
].join('\n');

export function buildGroundedUserPrompt(question: string, contexts: string[]): string {
  const contextText = contexts
    .map((context, index) => `【記録${index + 1}】\n${context}`)
    .join('\n\n');

  return [
    '記録済みノウハウ:',
    contextText,
    '',
    `質問: ${question}`,
    '',
    '上の記録済みノウハウだけを使って答えてください。',
  ].join('\n');
}
