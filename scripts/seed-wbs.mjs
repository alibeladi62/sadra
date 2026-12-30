// Imports the recovered weighted WBS into blocks / floors / wbs_nodes.
// Run: node scripts/seed-wbs.mjs
import { readFileSync } from 'node:fs'
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()
const WBS = JSON.parse(readFileSync(new URL('../prisma/wbs-sadra.json', import.meta.url), 'utf8'))

const SKELETON = { code: 'S0', title: 'فونداسیون، اسکلت و دیوارچینی', weight: WBS.project.skeletonWeight }
const warn = []

const floorName = (type, level) =>
  level === 0 ? 'همکف' : level > 0 ? `طبقه ${level}` : type === 'z' ? `پارکینگ ${-level}` : `زیرزمین ${-level}`

// A weight is only meaningful against its siblings. The recovered phase weights sum to
// 84.16889 (main) and 67.90 (z), never to the documented 70, so each type is rescaled to 70
// at compute time; the skeleton task keeps a fixed 30 and the block total stays exactly 100.
const phaseTotal = (type) => Object.values(WBS.phaseWeights[type]).reduce((a, b) => a + b, 0)
const phaseScale = (type) => WBS.project.wbsWeight / phaseTotal(type)

const project = await db.projects.findFirst({ orderBy: { id: 'asc' } })
if (!project) throw new Error('no project row — seed the project first')

let blocksTouched = 0
let floorsMade = 0
let floorsDropped = 0
let nodesMade = 0

for (const b of WBS.blocks) {
  const zone = b.code === 'D' ? 'CENTER' : undefined
  const existing = await db.blocks.findUnique({ where: { code: b.code } })
  if (!existing) {
    warn.push(`block ${b.code} was missing in the database — created with zone ${zone} (unverified)`)
  }
  await db.blocks.upsert({
    where: { code: b.code },
    create: {
      id: `blk-${b.code.toLowerCase()}`,
      code: b.code,
      name: b.code,
      zone: zone ?? 'CENTER',
      projectId: project.id,
      area: b.area,
    },
    update: { area: b.area },
  })
  blocksTouched++

  const block = await db.blocks.findUnique({ where: { code: b.code } })
  const wanted = new Map(b.floors.map((f) => [f.level, f]))
  const present = await db.floors.findMany({ where: { blockId: block.id } })

  for (const f of present) {
    if (wanted.has(f.level)) continue
    const used = await db.work_locations.count({ where: { floorId: f.id } })
    if (used > 0) {
      warn.push(`floor ${b.code}/${f.level} is not in the WBS but has ${used} work locations — kept`)
      continue
    }
    await db.floors.delete({ where: { id: f.id } })
    floorsDropped++
  }

  for (const f of b.floors) {
    await db.floors.upsert({
      where: { blockId_level: { blockId: block.id, level: f.level } },
      create: { id: `flr-${b.code.toLowerCase()}-${String(f.level)}`, name: floorName(b.type, f.level), level: f.level, blockId: block.id, area: f.area },
      update: { name: floorName(b.type, f.level), area: f.area },
    })
    floorsMade++
  }
}

for (const type of ['main', 'z']) {
  await db.wbs_nodes.deleteMany({ where: { code: { startsWith: `${type}:` } } })

  const skeletonId = `wbn-${type}-S0`
  await db.wbs_nodes.create({
    data: {
      id: skeletonId,
      projectId: project.id,
      code: `${type}:${SKELETON.code}`,
      title: SKELETON.title,
      level: 1,
      mode: type,
      scope: 'block',
      weight: SKELETON.weight,
      phase: SKELETON.code,
    },
  })
  nodesMade++

  for (const [pid, phaseName] of Object.entries(WBS.phaseNames[type])) {
    const weight = WBS.phaseWeights[type][pid]
    const scope = WBS.phaseIds[type].floor.includes(pid) ? 'floor' : 'block'
    const phaseId = `wbn-${type}-p${pid}`
    await db.wbs_nodes.create({
      data: { id: phaseId, projectId: project.id, code: `${type}:${pid}`, title: phaseName, level: 1, mode: type, scope, weight, phase: pid },
    })
    nodesMade++

    for (const sub of WBS.phaseStructures[type][pid]?.subs ?? []) {
      const subId = `wbn-${type}-s${sub.code}`
      await db.wbs_nodes.create({
        data: { id: subId, projectId: project.id, parentId: phaseId, code: `${type}:${sub.code}`, title: sub.name, level: 2, mode: type, scope, weight: sub.weight, phase: pid, subphase: sub.code },
      })
      nodesMade++
      for (const task of sub.tasks) {
        await db.wbs_nodes.create({
          data: { id: `wbn-${type}-t${task.code}`, projectId: project.id, parentId: subId, code: `${type}:${task.code}`, title: task.name, level: 3, mode: type, scope, weight: task.weight, phase: pid, subphase: sub.code },
        })
        nodesMade++
      }
    }
  }
}

console.log(JSON.stringify({
  blocks: await db.blocks.count(),
  floors: await db.floors.count(),
  negativeFloors: await db.floors.count({ where: { level: { lt: 0 } } }),
  wbsNodes: await db.wbs_nodes.count({ where: { mode: { not: null } } }),
  blocksWithArea: await db.blocks.count({ where: { area: { not: null } } }),
}))
for (const type of ['main', 'z']) {
  console.log(`${type}: phaseWeightSum=${phaseTotal(type).toFixed(5)} scaleTo70=${phaseScale(type).toFixed(6)}`)
}
const shareSum = WBS.blocks.reduce((a, b) => a + b.projectShare, 0)
console.log(`blockShareSum=${shareSum.toFixed(5)} (site works carry no share; remainder ${((100 - shareSum) || 0).toFixed(5)})`)
// acceptance: with only the skeleton task complete, project progress must read exactly 30
const skeletonOnly = WBS.blocks.reduce(
  (a, b) => a + (b.projectShare * (SKELETON.weight + phaseTotal(b.type) * 0)) / 100,
  0,
)
console.log(`projectProgress with skeleton done only = ${skeletonOnly.toFixed(5)}%`)
for (const w of warn) console.log('warn:', w)

await db.$disconnect()
