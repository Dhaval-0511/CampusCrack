BEGIN;
-- Existing Google identities remain valid records. Password accounts do not need a mailbox.
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE','BLOCKED','INACTIVE');
ALTER TABLE "User"
 ALTER COLUMN "googleSub" DROP NOT NULL,
 ALTER COLUMN email DROP NOT NULL,
 ADD COLUMN username text UNIQUE,
 ADD COLUMN "passwordHash" text,
 ADD COLUMN "isOwner" boolean NOT NULL DEFAULT false,
 ADD COLUMN status "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
 ADD CONSTRAINT login_identity CHECK (
   (username IS NULL) = ("passwordHash" IS NULL)
   AND ("googleSub" IS NOT NULL OR username IS NOT NULL)
   AND (username IS NULL OR (username ~ '^[a-z0-9][a-z0-9._-]{2,31}$' AND "passwordHash" LIKE '$argon2id$%'))),
 ADD CONSTRAINT owner_active CHECK (NOT "isOwner" OR (role='ADMIN' AND status='ACTIVE' AND username IS NOT DISTINCT FROM 'dhaval')),
 ADD CONSTRAINT reserved_owner_name CHECK (username IS DISTINCT FROM 'dhaval' OR "isOwner");
DROP INDEX single_admin;
CREATE UNIQUE INDEX only_owner ON "User" ("isOwner") WHERE "isOwner";
CREATE INDEX user_directory ON "User" ("createdAt" DESC,id);
CREATE FUNCTION protect_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD."isOwner" AND (TG_OP='DELETE' OR NEW."isOwner" IS NOT TRUE OR NEW.id<>OLD.id) THEN
  RAISE EXCEPTION 'Owner protected' USING ERRCODE='23514';
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 IF (OLD.role,OLD.status,OLD."passwordHash") IS DISTINCT FROM (NEW.role,NEW.status,NEW."passwordHash") THEN
  DELETE FROM "Session" WHERE "userId"=OLD.id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_accounts BEFORE UPDATE OR DELETE ON "User" FOR EACH ROW EXECUTE FUNCTION protect_owner();

-- Private bytes kept apart from searchable metadata until object storage is configured.
CREATE TABLE "FileContent" (
 "fileId" uuid PRIMARY KEY REFERENCES "StoredFile"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 1 AND 26214400)
);
CREATE INDEX contact_inbox ON "ContactMessage" ("createdAt" DESC,id);

DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='campus_crack_api') THEN
  GRANT SELECT ON "User" TO campus_crack_api;
  GRANT INSERT(name,username,"passwordHash"), UPDATE(role,status,"passwordHash") ON "User" TO campus_crack_api;
  GRANT INSERT ON "Session" TO campus_crack_api;
  GRANT INSERT,UPDATE,DELETE ON "Item" TO campus_crack_api;
  GRANT SELECT,INSERT,DELETE ON "StoredFile","FileContent" TO campus_crack_api;
  GRANT SELECT,INSERT ON "ContactMessage" TO campus_crack_api;
 END IF;
END $$;
COMMIT;
