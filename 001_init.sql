DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='tenanest_app') THEN CREATE ROLE tenanest_app NOLOGIN; END IF;
END $$;

CREATE TABLE landlords(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
  country text NOT NULL DEFAULT 'UG', currency text NOT NULL DEFAULT 'UGX', status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE users(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), landlord_id uuid REFERENCES landlords,
  email text NOT NULL UNIQUE, password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('super_admin','landlord','manager','caretaker','accountant','security','technician','leasing','tenant')),
  CHECK ((role='super_admin') = (landlord_id IS NULL)));
CREATE TABLE sessions(token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, expires_at timestamptz NOT NULL);
CREATE TABLE login_attempts(email text NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX ON login_attempts(email, at);

-- core relationships; composite keys stop cross-landlord links
CREATE TABLE properties(id uuid DEFAULT gen_random_uuid() PRIMARY KEY, landlord_id uuid NOT NULL REFERENCES landlords, name text NOT NULL, UNIQUE(id,landlord_id));
CREATE TABLE buildings(id uuid DEFAULT gen_random_uuid() PRIMARY KEY, landlord_id uuid NOT NULL REFERENCES landlords, property_id uuid NOT NULL, name text NOT NULL,
  UNIQUE(id,landlord_id), FOREIGN KEY(property_id,landlord_id) REFERENCES properties(id,landlord_id));
CREATE TABLE units(id uuid DEFAULT gen_random_uuid() PRIMARY KEY, landlord_id uuid NOT NULL REFERENCES landlords, building_id uuid NOT NULL, number text NOT NULL,
  rent numeric(14,2) NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'vacant' CHECK(status IN ('vacant','occupied','reserved','maintenance','unavailable')),
  UNIQUE(id,landlord_id), FOREIGN KEY(building_id,landlord_id) REFERENCES buildings(id,landlord_id));
CREATE TABLE tenants(id uuid DEFAULT gen_random_uuid() PRIMARY KEY, landlord_id uuid NOT NULL REFERENCES landlords, name text NOT NULL, UNIQUE(id,landlord_id));
CREATE TABLE leases(id uuid DEFAULT gen_random_uuid() PRIMARY KEY, landlord_id uuid NOT NULL REFERENCES landlords, unit_id uuid NOT NULL, tenant_id uuid NOT NULL,
  starts date NOT NULL, ends date, UNIQUE(id,landlord_id),
  FOREIGN KEY(unit_id,landlord_id) REFERENCES units(id,landlord_id), FOREIGN KEY(tenant_id,landlord_id) REFERENCES tenants(id,landlord_id));
CREATE TABLE invoices(id uuid DEFAULT gen_random_uuid() PRIMARY KEY, landlord_id uuid NOT NULL REFERENCES landlords, lease_id uuid NOT NULL,
  amount numeric(14,2) NOT NULL, currency text NOT NULL, due date NOT NULL, UNIQUE(id,landlord_id), FOREIGN KEY(lease_id,landlord_id) REFERENCES leases(id,landlord_id));
CREATE TABLE payments(id uuid DEFAULT gen_random_uuid() PRIMARY KEY, landlord_id uuid NOT NULL REFERENCES landlords, invoice_id uuid NOT NULL,
  amount numeric(14,2) NOT NULL, reference text, FOREIGN KEY(invoice_id,landlord_id) REFERENCES invoices(id,landlord_id), UNIQUE(landlord_id,reference));
CREATE TABLE maintenance(id uuid DEFAULT gen_random_uuid() PRIMARY KEY, landlord_id uuid NOT NULL REFERENCES landlords, unit_id uuid NOT NULL,
  title text NOT NULL, FOREIGN KEY(unit_id,landlord_id) REFERENCES units(id,landlord_id));
CREATE TABLE audit_log(id bigserial PRIMARY KEY, landlord_id uuid, user_id uuid, action text NOT NULL, at timestamptz NOT NULL DEFAULT now());

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['properties','buildings','units','tenants','leases','invoices','payments','maintenance'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY own ON %I TO tenanest_app USING (landlord_id = nullif(current_setting('app.landlord_id',true),'')::uuid)$p$, t);
  END LOOP;
END $$;
GRANT USAGE ON SCHEMA public TO tenanest_app;
GRANT SELECT,INSERT,UPDATE ON properties,buildings,units,tenants,leases,maintenance TO tenanest_app;
GRANT SELECT,INSERT ON invoices,payments TO tenanest_app;

-- the app never reads users or sessions directly
CREATE FUNCTION auth_attempt(e text) RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path=public AS
$$ INSERT INTO login_attempts(email) VALUES(e); SELECT count(*) FROM login_attempts WHERE email=e AND at > now()-interval '15 minutes' $$;
CREATE FUNCTION auth_user(e text) RETURNS TABLE(id uuid, password_hash text) LANGUAGE sql SECURITY DEFINER SET search_path=public AS
$$ SELECT id, password_hash FROM users WHERE email=e $$;
CREATE FUNCTION auth_start(u uuid, h text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS
$$ INSERT INTO sessions VALUES(h,u,now()+interval '7 days');
   INSERT INTO audit_log(landlord_id,user_id,action) SELECT landlord_id,id,'login' FROM users WHERE id=u $$;
CREATE FUNCTION auth_session(h text) RETURNS TABLE(user_id uuid, landlord_id uuid, role text, email text) LANGUAGE sql SECURITY DEFINER SET search_path=public AS
$$ SELECT u.id,u.landlord_id,u.role,u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=h AND s.expires_at>now() $$;
CREATE FUNCTION auth_end(h text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS
$$ DELETE FROM sessions WHERE token_hash=h $$;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_attempt(text),auth_user(text),auth_start(uuid,text),auth_session(text),auth_end(text) TO tenanest_app;
