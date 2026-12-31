// One-time operator command. Requires a migration connection and a secret supplied externally.
import { PrismaClient } from '@prisma/client'
import argon2 from 'argon2'
if (!process.env.DIRECT_URL || !process.env.INITIAL_OWNER_PASSWORD) throw Error('Missing operator configuration')
const db=new PrismaClient({datasourceUrl:process.env.DIRECT_URL})
try {
 const passwordHash=await argon2.hash(process.env.INITIAL_OWNER_PASSWORD,{type:argon2.argon2id})
 delete process.env.INITIAL_OWNER_PASSWORD
 await db.user.create({data:{name:'Dhaval',username:'dhaval',passwordHash,isOwner:true,role:'ADMIN'},select:{id:true}})
 console.log('Owner created.')
} catch(e){console.error('Owner provisioning failed',e.code||e.name);process.exitCode=1}
finally{await db.$disconnect()}
