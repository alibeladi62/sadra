// Weighted-WBS model recovered from WBS_Sadra, corrected for the defect that made real
// percentages impossible: the recovered phase weights sum to 84.16889 (main blocks) and
// 67.90 (parking Z), never to the documented 70, while the old engine divided by a hardcoded
// 70 — so a finished main block scored 1.202 of its share and the project passed 100%.
// The fix leaves the recovered weights untouched and rescales each block type to 70.
//
// hierarchy: project → block → (floor | block-level) → phase → subphase → task
// a block is 100 = 30 (foundation, skeleton, walling — one completed task) + 70 (the WBS tree)
// floors only carry floor-based phases; نما، آسانسور و تاسیسات مشترک در سطح بلوک سنجیده می‌شوند.

export const SKELETON_CODE = 'S0'
export const SKELETON_TITLE = 'فونداسیون، اسکلت و دیوارچینی'
export const SKELETON_WEIGHT = 30
export const WBS_WEIGHT = 70

export type BlockType = 'main' | 'z'
