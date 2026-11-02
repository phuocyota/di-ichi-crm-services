-- Run on di_ichi_db using an account with INSERT on staff and "user".
-- ADMIN is resolved from staff.type by both login flows.
-- Current backend ADMIN permissions are system-wide; branch_id records affiliation.
BEGIN;
DO $create_admin$
DECLARE
  target_branch uuid;
  new_staff uuid;
BEGIN
  SELECT id INTO STRICT target_branch
  FROM public.branch
  WHERE id = '387bc8b3-354a-4dc1-b4fd-c596bd4fd119'
    AND code = 'BR-DL' AND lower(status) = 'active';

  IF EXISTS (SELECT 1 FROM public."user" WHERE lower(email) = 'admin.dalat@di-ichi.edu.vn')
     OR EXISTS (SELECT 1 FROM public.staff WHERE lower(email) = 'admin.dalat@di-ichi.edu.vn' OR code = 'ADMIN-DALAT') THEN
    RAISE EXCEPTION 'Account or staff already exists; no changes applied';
  END IF;

  INSERT INTO public.staff (code, branch_id, name, type, email, status)
  VALUES ('ADMIN-DALAT', target_branch, U&'Admin \0110\00e0 L\1ea1t', 'ADMIN', 'admin.dalat@di-ichi.edu.vn', 'active')
  RETURNING id INTO new_staff;

  INSERT INTO public."user" (staff_id, email, password_hash, status)
  VALUES (new_staff, 'admin.dalat@di-ichi.edu.vn', '$2b$12$vuwPY/FsUq6hzxsFUDWcVeijSyEDhGLU2R0Wo31MFpW5OKtlCRg4W', 'ACTIVE');
END
$create_admin$;
COMMIT;

SELECT u.email, u.status, s.type, b.code AS branch_code, b.name AS branch_name
FROM public."user" u
JOIN public.staff s ON s.id = u.staff_id
JOIN public.branch b ON b.id = s.branch_id
WHERE u.email = 'admin.dalat@di-ichi.edu.vn';
