/**
 * 混排（rerank）阶段可选模型的静态清单。
 * value 为后端识别的模型标识，label 用于下拉展示；用 `as const` 保留字面量类型，
 * 便于上层在不额外定义枚举的情况下获得联合类型校验。
 */
export const RERANK_MODELS = [{ value: 'doubao-rerank', label: '豆包 Remark Rerank' }] as const
