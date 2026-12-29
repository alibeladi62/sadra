// Weighted-WBS math recovered from WBS_Sadra, corrected for the two defects found in the
// original engine: phase weights do not sum to 70 (84.16889 for main blocks, 67.90 for the
// parking blocks) and the engine divided by the hardcoded 70, which pushed project progress
// past 100%. Each block type is rescaled to 70 instead, so a block always totals 100 = 30 + 70.
//
// hierarchy: project → block → (floor | block-level) → phase → subphase → task
// floors only host phases that are floor-based; نما و آسانسور و تاسیسات بلوک-سطح هستند.

export const SKELETON_CODE = 'S0'
export const SKELETON_TITLE = 'فونداسیون، اسکلت و دیوارچینی'
export const SKELETON_WEIGHT = 30
export const WBS_WEIGHT = 70

export type BlockType = 'main' | 'z'

export type CatalogueNode = {
  code: string
  mode: BlockType
  level: number
  phase: string | null
  weight: number | null
  parentId: string | null
}

export type ProgressInput = {
  /** کلید: `کد بلوک|کد فاز` — درصد ۰..۱۰۰ همان فازی که در آن بلوک انجام شده */
  phaseProgress: Record<string, number>
  /** بلوک‌هایی که فونداسیون/اسکلت/دیوارچینی‌شان تمام شده */
  skeletonDone: string[]
}

export function sumWeights(nodes: CatalogueNode[], mode: BlockType): number {
  return nodes
    .filter((n) => n.mode === mode && n.level === 1 && n.phase !== SKELETON_CODE)
    .reduce((a, n) => a + (n.weight ?? 0), 0)
}

/** ضریب نرمال‌سازی فازهای یک نوع بلوک، به‌طوریکه جمع وزن‌ها دقیقاً ۷۰ شود */
export function phaseScale(nodes: CatalogueNode[], mode: BlockType): number {
  const total = sumWeights(nodes, mode)
  return total === 0 ? 0 : WBS_WEIGHT / total
}

export function blockProgress(
  nodes: CatalogueNode[],
  blockCode: string,
  blockType: BlockType,
  progress: ProgressInput,
): number {
  const scale = phaseScale(nodes, blockType)
  const phases = nodes.filter((n) => n.mode === blockType && n.level === 1 && n.phase !== SKELETON_CODE)
  const wbsPart = phases.reduce((a, n) => {
    const pct = progress.phaseProgress[`${blockCode}|${n.phase}`] ?? 0
    return a + (n.weight ?? 0) * scale * clamp(pct)
  }, 0)
  const skeletonPart = progress.skeletonDone.includes(blockCode) ? SKELETON_WEIGHT : 0
  return skeletonPart + wbsPart / 100
}

export function projectProgress(
  nodes: CatalogueNode[],
  blocks: { code: string; type: BlockType; share: number }[],
  progress: ProgressInput,
): number {
  const shareSum = blocks.reduce((a, b) => a + b.share, 0)
  if (shareSum === 0) return 0
  return (
    blocks.reduce((a, b) => a + b.share * blockProgress(nodes, b.code, b.type, progress), 0) / shareSum
  )
}

const clamp = (p: number) => Math.min(100, Math.max(0, p))
