ALTER TABLE landlords ADD contact_name text NOT NULL DEFAULT '', ADD phone text NOT NULL DEFAULT '', ADD address text NOT NULL DEFAULT '';
ALTER TABLE properties ADD description text NOT NULL DEFAULT '', ADD type text NOT NULL DEFAULT 'Apartments', ADD country text NOT NULL DEFAULT 'UG', ADD address text NOT NULL DEFAULT '', ADD location text NOT NULL DEFAULT '', ADD ownership text NOT NULL DEFAULT '', ADD archived boolean NOT NULL DEFAULT false;
ALTER TABLE buildings ADD reference text NOT NULL DEFAULT '', ADD floors int NOT NULL DEFAULT 1, ADD description text NOT NULL DEFAULT '', ADD archived boolean NOT NULL DEFAULT false;
ALTER TABLE units ADD floor int NOT NULL DEFAULT 0, ADD type text NOT NULL DEFAULT '', ADD size numeric(10,2) NOT NULL DEFAULT 0, ADD currency text NOT NULL DEFAULT 'UGX', ADD description text NOT NULL DEFAULT '', ADD available text NOT NULL DEFAULT 'yes', ADD archived boolean NOT NULL DEFAULT false;
CREATE TABLE documents(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), landlord_id uuid NOT NULL REFERENCES landlords, entity text NOT NULL, entity_id uuid NOT NULL,
  name text NOT NULL, path text NOT NULL, mime text NOT NULL, at timestamptz NOT NULL DEFAULT now());
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON documents TO tenanest_app USING (landlord_id = nullif(current_setting('app.landlord_id',true),'')::uuid);
CREATE POLICY own ON audit_log TO tenanest_app USING (landlord_id = nullif(current_setting('app.landlord_id',true),'')::uuid);
CREATE POLICY own ON landlords TO tenanest_app USING (id = nullif(current_setting('app.landlord_id',true),'')::uuid);
CREATE POLICY own_read ON users FOR SELECT TO tenanest_app USING (landlord_id = nullif(current_setting('app.landlord_id',true),'')::uuid);
GRANT SELECT,INSERT ON documents TO tenanest_app;
GRANT SELECT(email) ON users TO tenanest_app;

CREATE FUNCTION register_landlord(n text, c text, e text, ph text, co text, cur text, addr text, pw text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE l uuid; BEGIN
  INSERT INTO landlords(name,contact_name,phone,country,currency,address,status) VALUES(n,c,ph,co,cur,addr,
    CASE WHEN (SELECT value FROM settings WHERE name='registration_approval')='no' THEN 'active' ELSE 'pending' END) RETURNING id INTO l;
  INSERT INTO users(landlord_id,email,password_hash,role) VALUES(l,e,pw,'landlord');
  INSERT INTO audit_log(landlord_id,action) VALUES(l,'registered: '||n);
END $$;
CREATE FUNCTION add_staff(h text, e text, pw text, r text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE l uuid; BEGIN
  SELECT u.landlord_id INTO l FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=h AND s.expires_at>now() AND u.role='landlord';
  IF l IS NULL OR r NOT IN ('manager','caretaker','accountant','security','technician','leasing') THEN RAISE 'not allowed'; END IF;
  INSERT INTO users(landlord_id,email,password_hash,role) VALUES(l,e,pw,r);
END $$;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
GRANT EXECUTE ON FUNCTION register_landlord(text,text,text,text,text,text,text,text), add_staff(text,text,text,text) TO tenanest_app;
