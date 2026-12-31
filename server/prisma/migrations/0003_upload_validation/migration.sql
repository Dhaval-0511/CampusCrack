-- SELECT FOR SHARE in validate_material requires UPDATE on at least one column.
-- freeze_ready_file still rejects any mutation of a verified upload.
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='campus_crack_api') THEN
  GRANT UPDATE(status) ON "StoredFile" TO campus_crack_api;
 END IF;
END $$;
