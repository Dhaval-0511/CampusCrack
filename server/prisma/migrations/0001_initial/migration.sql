-- Campus Crack | PostgreSQL 15+ | apply once to an empty database
BEGIN;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('STUDENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "FolderKind" AS ENUM ('ROOT', 'DEPARTMENT', 'SEMESTER', 'SUBJECT', 'FOLDER', 'TRACK', 'TOPIC', 'COMPANY');

-- CreateEnum
CREATE TYPE "ItemKind" AS ENUM ('FILE', 'LINK', 'CODE', 'NOTE');

-- CreateEnum
CREATE TYPE "NoteType" AS ENUM ('GENERAL', 'FORMULA', 'CHEATSHEET', 'QA', 'STEP');

-- CreateEnum
CREATE TYPE "FileStatus" AS ENUM ('PENDING', 'READY');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "googleSub" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'STUDENT',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateTable
CREATE TABLE "Folder" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "parentId" UUID,
    "kind" "FolderKind" NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "tips" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Folder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Item" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "folderId" UUID NOT NULL,
    "kind" "ItemKind" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "category" TEXT,
    "topic" TEXT,
    "source" TEXT NOT NULL,
    "url" TEXT,
    "requiresLogin" BOOLEAN NOT NULL DEFAULT false,
    "body" TEXT,
    "language" TEXT,
    "noteType" "NoteType",
    "fileId" UUID,
    "downloads" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoredFile" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "status" "FileStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedItem" (
    "userId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedItem_pkey" PRIMARY KEY ("userId","itemId")
);

-- CreateTable
CREATE TABLE "ContactMessage" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "delivered" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContactMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID,
    "action" TEXT NOT NULL,
    "targetId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_googleSub_key" ON "User"("googleSub");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Folder_parentId_position_id_idx" ON "Folder"("parentId", "position", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Folder_parentId_slug_key" ON "Folder"("parentId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Item_fileId_key" ON "Item"("fileId");

-- CreateIndex
CREATE INDEX "Item_folderId_createdAt_idx" ON "Item"("folderId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_key_key" ON "StoredFile"("key");

-- CreateIndex
CREATE INDEX "SavedItem_itemId_idx" ON "SavedItem"("itemId");

-- CreateIndex
CREATE INDEX "SavedItem_userId_createdAt_idx" ON "SavedItem"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Folder" ADD CONSTRAINT "Folder_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Folder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "Folder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "StoredFile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedItem" ADD CONSTRAINT "SavedItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedItem" ADD CONSTRAINT "SavedItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Integrity rules that are not fully expressible in the Prisma data model.
CREATE UNIQUE INDEX single_admin ON "User" (role) WHERE role = 'ADMIN';
ALTER TABLE "User" ADD CONSTRAINT user_identity CHECK (
  email = lower(btrim(email)) AND email ~ '^[^[:space:]@]+@[^[:space:]@]+$'
  AND btrim(name) <> '' AND btrim("googleSub") <> '');
ALTER TABLE "Session" ADD CONSTRAINT valid_session CHECK (
  "expiresAt" > "createdAt" AND "tokenHash" ~ '^[a-f0-9]{64}$');
ALTER TABLE "ContactMessage" ADD CONSTRAINT valid_message CHECK (
  length(btrim(name)) BETWEEN 1 AND 100 AND length(btrim(message)) BETWEEN 1 AND 5000
  AND email ~ '^[^[:space:]@]+@[^[:space:]@]+$');
ALTER TABLE "AuditLog" ADD CONSTRAINT audit_action CHECK (btrim(action) <> '');
CREATE INDEX pending_messages ON "ContactMessage" ("createdAt") WHERE NOT delivered;

ALTER TABLE "Folder" ADD CONSTRAINT valid_folder CHECK (
  length(btrim(name)) BETWEEN 1 AND 90 AND length(slug) <= 120
  AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND position >= 0
  AND (kind = 'ROOT') = ("parentId" IS NULL)
  AND (kind <> 'ROOT' OR slug IN ('campus','placement'))
  AND (kind = 'COMPANY' OR tips IS NULL)
  AND id IS DISTINCT FROM "parentId");
CREATE UNIQUE INDEX unique_roots ON "Folder"(slug) WHERE "parentId" IS NULL;
CREATE UNIQUE INDEX sibling_name ON "Folder" ("parentId",lower(btrim(name)));
CREATE INDEX folder_search ON "Folder" USING gin (name gin_trgm_ops);

-- A node must be inserted under an existing parent. Structural keys stay fixed
-- so a descendant cannot later be turned into its own ancestor.
CREATE FUNCTION enforce_tree() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE p "Folder"%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.kind IN ('ROOT','TRACK') THEN
      RAISE EXCEPTION 'Core folder cannot be deleted' USING ERRCODE='23514';
    END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF ROW(NEW.id,NEW."parentId",NEW.kind,NEW.slug) IS DISTINCT FROM
       ROW(OLD.id,OLD."parentId",OLD.kind,OLD.slug) THEN
      RAISE EXCEPTION 'Immutable tree key' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.kind = 'ROOT' THEN RETURN NEW; END IF;
  SELECT * INTO STRICT p FROM "Folder" WHERE id=NEW."parentId" FOR KEY SHARE;
  IF NOT (
    (p.kind='ROOT' AND p.slug='campus' AND NEW.kind='DEPARTMENT') OR
    (p.kind='ROOT' AND p.slug='placement' AND NEW.kind='TRACK' AND
     NEW.slug IN ('aptitude','coding-dsa','technical-interview','hr-interview','roadmap','companies')) OR
    (p.kind='DEPARTMENT' AND NEW.kind='SEMESTER') OR
    (p.kind='SEMESTER' AND NEW.kind='SUBJECT') OR
    (p.kind IN ('SUBJECT','FOLDER') AND NEW.kind='FOLDER') OR
    (p.kind='TRACK' AND p.slug='aptitude' AND NEW.kind='TOPIC') OR
    (p.kind='TRACK' AND p.slug='companies' AND NEW.kind='COMPANY')
  ) THEN RAISE EXCEPTION 'Invalid parent for folder' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER folder_tree BEFORE INSERT OR UPDATE OR DELETE ON "Folder"
FOR EACH ROW EXECUTE FUNCTION enforce_tree();

ALTER TABLE "StoredFile" ADD CONSTRAINT valid_upload CHECK (
  "sizeBytes" BETWEEN 1 AND 26214400 AND extension IN ('pdf','doc','docx','txt','ppt','pptx')
  AND btrim(key)<>'' AND btrim("originalName")<>'' AND lower("originalName") LIKE '%.'||extension);
CREATE INDEX pending_uploads ON "StoredFile" ("createdAt") WHERE status='PENDING';
ALTER TABLE "Item" ADD CONSTRAINT item_content CHECK (
  length(btrim(title)) BETWEEN 1 AND 160 AND btrim(source)<>'' AND downloads>=0
  AND ("fileId" IS NOT NULL) = (kind='FILE')
  AND (url IS NOT NULL) = (kind='LINK')
  AND (url IS NULL OR url ~* '^https?://[^/[:space:]]+[^[:space:]]*$')
  AND (body IS NOT NULL) = (kind IN ('NOTE','CODE'))
  AND (body IS NULL OR btrim(body)<>'')
  AND (language IS NOT NULL) = (kind='CODE')
  AND (language IS NULL OR btrim(language)<>'')
  AND ("noteType" IS NOT NULL) = (kind='NOTE')
  AND (kind IN ('FILE','LINK') OR NOT "requiresLogin")
  AND (kind<>'FILE' OR "requiresLogin"));
CREATE INDEX item_title_search ON "Item" USING gin (title gin_trgm_ops);
CREATE INDEX item_description_search ON "Item" USING gin (description gin_trgm_ops);
CREATE INDEX item_topic_search ON "Item" USING gin (topic gin_trgm_ops);
CREATE INDEX item_recent ON "Item" ("createdAt" DESC,id);

CREATE FUNCTION validate_material() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Folder" WHERE id=NEW."folderId" AND kind='ROOT') THEN
    RAISE EXCEPTION 'Choose a content folder' USING ERRCODE='23514';
  END IF;
  IF NEW.kind='FILE' THEN
    PERFORM id FROM "StoredFile" WHERE id=NEW."fileId" AND status='READY' FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Upload not ready' USING ERRCODE='23514'; END IF;
  END IF;
  IF NEW.kind='LINK' AND NEW.url ~* '^https?://(drive|docs)[.]google[.]com([/:?#]|$)' THEN
    NEW."requiresLogin"=true;
  END IF;
  NEW."updatedAt"=now();
  RETURN NEW;
END $$;
CREATE TRIGGER item_guard BEFORE INSERT OR UPDATE ON "Item"
FOR EACH ROW EXECUTE FUNCTION validate_material();
CREATE FUNCTION freeze_ready_file() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status='READY' AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Replace rather than mutate verified files' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_upload BEFORE UPDATE ON "StoredFile"
FOR EACH ROW EXECUTE FUNCTION freeze_ready_file();

-- Starter navigation only. No passwords, users, sample items or private data.
INSERT INTO "Folder"(kind,name,slug) VALUES
 ('ROOT','Campus Hub','campus'),('ROOT','Placement Crack','placement');
INSERT INTO "Folder"("parentId",kind,name,slug)
 SELECT id,'DEPARTMENT','Computer Engineering','computer-engineering'
 FROM "Folder" WHERE kind='ROOT' AND slug='campus';
INSERT INTO "Folder"("parentId",kind,name,slug,position)
 SELECT f.id,'TRACK',v.title,v.slug,v.pos FROM "Folder" f CROSS JOIN (VALUES
 ('Aptitude','aptitude',1),('Coding & DSA','coding-dsa',2),
 ('Technical Interview','technical-interview',3),('HR Interview','hr-interview',4),
 ('Roadmap','roadmap',5),('Company Prep','companies',6)) AS v(title,slug,pos)
 WHERE f.kind='ROOT' AND f.slug='placement';
COMMIT;
