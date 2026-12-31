const { PGlite } = require("@electric-sql/pglite");
const { pg_trgm } = require("@electric-sql/pglite/contrib/pg_trgm");
const assert = require("node:assert/strict");
const fs = require("node:fs");
async function test() {
  const db = new PGlite({ extensions: { pg_trgm } });
  const run = async (sql, args = []) => (await db.query(sql, args)).rows;
  const reject = async (sql, args = [], code = "23514") =>
    assert.rejects(run(sql, args), { code });
  try {
    await db.exec(
      fs.readFileSync("prisma/migrations/0001_initial/migration.sql", "utf8"),
    );
    assert.equal((await run('SELECT * FROM "Folder"')).length, 9);
    const [{ id }] = await run(
      "SELECT id FROM \"Folder\" WHERE kind='DEPARTMENT'",
    );
    const add =
      'INSERT INTO "Folder"("parentId",kind,name,slug) VALUES ($1,$2,$3,$4) RETURNING id';
    await reject(add, [id, "SUBJECT", "DBMS", "dbms"]);
    const [sem] = await run(add, [id, "SEMESTER", "Semester 5", "semester-5"]);
    const [subject] = await run(add, [sem.id, "SUBJECT", "DBMS", "dbms"]);
    await reject(add, [sem.id, "SUBJECT", "dbms", "dbms-2"], "23505");
    await reject('UPDATE "Folder" SET "parentId"=$1 WHERE id=$2', [
      subject.id,
      id,
    ]);
    await reject('DELETE FROM "Folder" WHERE id=$1', [sem.id], "23001");
    const user =
      'INSERT INTO "User"("googleSub",email,name,role) VALUES ($1,$2,$3,$4) RETURNING id';
    const [u] = await run(user, ["1", "owner@example.org", "Owner", "ADMIN"]);
    await reject(user, ["2", "test@example.org", "Other", "ADMIN"], "23505");
    const file = `INSERT INTO "StoredFile"(key,"originalName",extension,"sizeBytes") VALUES ('private','notes.pdf','pdf',$1) RETURNING id`;
    await reject(file, [26214401]);
    const [stored] = await run(file, [300]);
    const insert = `INSERT INTO "Item"("folderId",kind,title,source,"fileId","requiresLogin") VALUES ($1,'FILE','Notes','Owner',$2,true) RETURNING id`;
    await reject(insert, [subject.id, stored.id]);
    await run(`UPDATE "StoredFile" SET status='READY'`);
    const [item] = await run(insert, [subject.id, stored.id]);
    await reject(`UPDATE "StoredFile" SET status='PENDING'`);
    await reject(`UPDATE "Item" SET source=' '`);
    await reject('DELETE FROM "StoredFile" WHERE id=$1', [stored.id], "23001");
    const [drive] = await run(
      `INSERT INTO "Item"("folderId",kind,title,source,url) VALUES ($1,'LINK','Reference','Owner','https://drive.google.com/file/d/demo') RETURNING "requiresLogin"`,
      [subject.id],
    );
    assert.equal(drive.requiresLogin, true);
    const save = 'INSERT INTO "SavedItem" ("userId","itemId") VALUES ($1,$2)';
    await run(save, [u.id, item.id]);
    await reject(save, [u.id, item.id], "23505");
    await run('DELETE FROM "Item" WHERE id=$1', [item.id]);
    assert.equal((await run('SELECT * FROM "SavedItem"')).length, 0);
    console.log("PostgreSQL migration and constraints passed in memory");
  } finally {
    await db.close();
  }
}
test().catch((e) => {
  console.error(e.message, e.position);
  process.exitCode = 1;
});
