import { PrismaClient } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { breadcrumb, listChildren, listItems } from '../dist/catalog.js'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')
const db = new PrismaClient()
const id = randomUUID()
const rollback = new Error('intentional rollback')
try {
  const {data} = await listChildren(db, 'campus', {page:1,limit:50})
  const department = data.find(f=>f.slug==='computer-engineering')
  assert.ok(department)
  const sections = await listChildren(db,'placement',{page:1,limit:10})
  assert.equal(sections.total,6)
  assert.equal((await listItems(db,{q:id,page:1,limit:10})).total,0)
  try {
    await db.$transaction(async tx=>{
      await tx.folder.create({data:{id,parentId:department.id,kind:'SEMESTER',slug:'check-'+id,name:'Connection check '+id}})
      const row=await breadcrumb(tx,id)
      assert.deepEqual(row.breadcrumb.map(f=>f.slug),['campus','computer-engineering'])
      await tx.folder.update({where:{id},data:{name:'Renamed '+id}})
      await tx.auditLog.create({data:{targetId:id,action:'CHECK_ROLLBACK'}})
      throw rollback
    }, {timeout:30000})
    throw new Error('Rollback did not run')
  } catch(e) {
    if (e!==rollback) throw e
  }
  assert.equal(await db.folder.count({where:{id}}),0)
  assert.equal(await db.auditLog.count({where:{targetId:id}}),0)
  console.log('Live catalog, search, folder write, audit and rollback checks passed.')
} catch(e) {
  console.error('Live check failed:', e.code || e.name)
  process.exitCode=1
} finally {
  await db.$disconnect()
}
