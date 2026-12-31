const {PGlite}=require('@electric-sql/pglite')
const {pg_trgm}=require('@electric-sql/pglite/contrib/pg_trgm')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const db=new PGlite({extensions:{pg_trgm}})
 try{
 for(const name of ['0001_initial','0002_accounts'])await db.exec(fs.readFileSync('prisma/migrations/'+name+'/migration.sql','utf8'))
 await db.exec(`INSERT INTO "User" (username,"passwordHash",name,role,"isOwner") VALUES ('dhaval','$argon2id$test','Dhaval','ADMIN',true),('example','$argon2id$test','Example','ADMIN',false)`)
 for(const sql of [`DELETE FROM "User" WHERE "isOwner"`,`UPDATE "User" SET role='STUDENT' WHERE "isOwner"`,`UPDATE "User" SET status='BLOCKED' WHERE "isOwner"`])await assert.rejects(db.exec(sql),{code:'23514'})
 await db.exec(`INSERT INTO "Session" ("tokenHash","userId","expiresAt") SELECT repeat('a',64),id,now()+interval '1 hour' FROM "User" WHERE username='example';UPDATE "User" SET status='INACTIVE' WHERE username='example'`)
 assert.equal((await db.query('SELECT * FROM "Session"')).rows.length,0)
 console.log('Two migrations passed. Owner protected and sessions revoked.')
 }finally{await db.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
