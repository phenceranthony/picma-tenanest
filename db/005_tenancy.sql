ALTER TABLE tenants ADD email text NOT NULL DEFAULT '', ADD phone text NOT NULL DEFAULT '', ADD id_number text NOT NULL DEFAULT '', ADD emergency text NOT NULL DEFAULT '',
  ADD screening text NOT NULL DEFAULT '', ADD status text NOT NULL DEFAULT 'applicant' CHECK(status IN ('applicant','approved','rejected','former')), ADD user_id uuid REFERENCES users;
ALTER TABLE leases ADD rent numeric(14,2) NOT NULL DEFAULT 0, ADD deposit numeric(14,2) NOT NULL DEFAULT 0, ADD body text NOT NULL DEFAULT '',
  ADD status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','sent','signed','active','ended')),
  ADD signed_name text, ADD signed_at timestamptz, ADD signed_hash text, ADD end_reason text NOT NULL DEFAULT '';
CREATE UNIQUE INDEX one_active_lease ON leases(unit_id) WHERE status='active';
CREATE TABLE tenant_people(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), landlord_id uuid NOT NULL REFERENCES landlords, tenant_id uuid NOT NULL,
  kind text NOT NULL CHECK(kind IN ('joint tenant','guarantor','occupant')), name text NOT NULL, phone text NOT NULL DEFAULT '', FOREIGN KEY(tenant_id,landlord_id) REFERENCES tenants(id,landlord_id));
CREATE TABLE lease_templates(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), landlord_id uuid NOT NULL REFERENCES landlords, name text NOT NULL, body text NOT NULL);
CREATE TABLE inspections(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), landlord_id uuid NOT NULL REFERENCES landlords, lease_id uuid NOT NULL,
  kind text NOT NULL CHECK(kind IN ('move-in','move-out')), done date NOT NULL, notes text NOT NULL, FOREIGN KEY(lease_id,landlord_id) REFERENCES leases(id,landlord_id));
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['tenant_people','lease_templates','inspections'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY own ON %I TO tenanest_app USING (landlord_id = nullif(current_setting('app.landlord_id',true),'')::uuid)$p$, t);
    EXECUTE format('GRANT SELECT,INSERT ON %I TO tenanest_app', t);
  END LOOP;
END $$;

-- tenants see only their own lease, through these functions
CREATE FUNCTION tenant_leases(h text) RETURNS TABLE(id uuid, unit text, starts date, ends date, rent numeric, deposit numeric, currency text, status text, body text, signed_name text, signed_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
  SELECT l.id, u.number, l.starts, l.ends, l.rent, l.deposit, u.currency, l.status, l.body, l.signed_name, l.signed_at
  FROM sessions s JOIN tenants t ON t.user_id=s.user_id JOIN leases l ON l.tenant_id=t.id JOIN units u ON u.id=l.unit_id
  WHERE s.token_hash=h AND s.expires_at>now() AND l.status<>'draft' ORDER BY l.starts DESC $$;
CREATE FUNCTION tenant_sign(h text, lid uuid, n text) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
  WITH x AS (UPDATE leases l SET status='signed', signed_name=n, signed_at=now(), signed_hash=encode(sha256(convert_to(l.body,'UTF8')),'hex')
    FROM sessions s JOIN tenants t ON t.user_id=s.user_id
    WHERE s.token_hash=h AND s.expires_at>now() AND l.tenant_id=t.id AND l.id=lid AND l.status='sent' AND length(trim(n))>1 RETURNING l.landlord_id, s.user_id)
  , a AS (INSERT INTO audit_log(landlord_id,user_id,action) SELECT landlord_id,user_id,'lease signed by '||n FROM x)
  SELECT EXISTS(SELECT 1 FROM x) $$;
CREATE FUNCTION invite_tenant(h text, tid uuid, pw text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE l uuid; e text; n uuid; BEGIN
  SELECT u.landlord_id INTO l FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=h AND s.expires_at>now() AND u.role IN ('landlord','manager','leasing');
  SELECT lower(email) INTO e FROM tenants WHERE id=tid AND landlord_id=l AND status='approved' AND user_id IS NULL;
  IF e IS NULL OR e='' THEN RAISE 'not allowed'; END IF;
  INSERT INTO users(landlord_id,email,password_hash,role) VALUES(l,e,pw,'tenant') RETURNING id INTO n;
  UPDATE tenants SET user_id=n WHERE id=tid;
END $$;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tenant_leases(text), tenant_sign(text,uuid,text), invite_tenant(text,uuid,text) TO tenanest_app;
UPDATE pages SET body='Tenants can sign in, read their lease and sign it online. Coming soon: rent balances, receipts, repair requests and notices.' WHERE page='home' AND body LIKE 'Coming soon: tenant portal%';
