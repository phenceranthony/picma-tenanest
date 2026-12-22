ALTER TABLE landlords ADD plan text NOT NULL DEFAULT 'free';
ALTER TABLE users ADD totp_secret text;
CREATE TABLE plans(id serial PRIMARY KEY, name text NOT NULL UNIQUE, price numeric(14,2) NOT NULL DEFAULT 0, currency text NOT NULL DEFAULT 'UGX', max_units int NOT NULL DEFAULT 10);
CREATE TABLE countries(id serial PRIMARY KEY, code text NOT NULL UNIQUE, name text NOT NULL, currency text NOT NULL, language text NOT NULL DEFAULT 'en', timezone text NOT NULL, date_format text NOT NULL DEFAULT 'DD/MM/YYYY', capabilities text NOT NULL DEFAULT '');
CREATE TABLE features(id serial PRIMARY KEY, key text NOT NULL UNIQUE, label text NOT NULL, state text NOT NULL DEFAULT 'Coming soon', position int NOT NULL DEFAULT 0, plans text NOT NULL DEFAULT 'all', countries text NOT NULL DEFAULT 'all');
CREATE TABLE custom_fields(id serial PRIMARY KEY, entity text NOT NULL, label text NOT NULL, field_type text NOT NULL DEFAULT 'text');
CREATE TABLE announcements(id serial PRIMARY KEY, message text NOT NULL, active text NOT NULL DEFAULT 'yes');
CREATE TABLE settings(id serial PRIMARY KEY, name text NOT NULL UNIQUE, value text NOT NULL DEFAULT '');
INSERT INTO plans(name) VALUES('free');
INSERT INTO countries(code,name,currency,timezone,capabilities) VALUES('UG','Uganda','UGX','Africa/Kampala','Meter readings: Manual; Payments: Manual; MTN MoMo: Coming soon; Airtel Money: Coming soon; Bank: Manual; Cash: Available');
INSERT INTO features(key,label,position) VALUES('properties','Properties',1),('tenants','Tenants',2),('billing','Billing',3),('maintenance','Maintenance',4),('cctv','CCTV',5);
INSERT INTO settings(name,value) VALUES('platform_name','PICMA TenaNest'),('support_email',''),('registration_approval','yes');

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['landlords','plans','countries','features','custom_fields','announcements','settings','audit_log','users'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY admin ON %I TO tenanest_app USING (current_setting('app.admin',true)='on')$p$, t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['properties','buildings','units'] LOOP
    EXECUTE format($p$CREATE POLICY admin_read ON %I FOR SELECT TO tenanest_app USING (current_setting('app.admin',true)='on')$p$, t);
  END LOOP;
END $$;
CREATE POLICY read ON announcements FOR SELECT TO tenanest_app USING (active='yes');
GRANT SELECT,INSERT,UPDATE ON landlords,plans,countries,features,custom_fields,announcements,settings TO tenanest_app;
GRANT SELECT,INSERT ON audit_log TO tenanest_app;
GRANT SELECT(id,landlord_id,role) ON users TO tenanest_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO tenanest_app;

DROP FUNCTION auth_user(text);
CREATE FUNCTION auth_user(e text) RETURNS TABLE(id uuid, password_hash text, totp_secret text) LANGUAGE sql SECURITY DEFINER SET search_path=public AS
$$ SELECT u.id,u.password_hash,u.totp_secret FROM users u LEFT JOIN landlords l ON l.id=u.landlord_id WHERE u.email=e AND (u.landlord_id IS NULL OR l.status='active') $$;
CREATE OR REPLACE FUNCTION auth_session(h text) RETURNS TABLE(user_id uuid, landlord_id uuid, role text, email text) LANGUAGE sql SECURITY DEFINER SET search_path=public AS
$$ SELECT u.id,u.landlord_id,u.role,u.email FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN landlords l ON l.id=u.landlord_id
   WHERE s.token_hash=h AND s.expires_at>now() AND (u.landlord_id IS NULL OR l.status='active') $$;
CREATE FUNCTION account_get(h text) RETURNS TABLE(password_hash text, totp_secret text) LANGUAGE sql SECURITY DEFINER SET search_path=public AS
$$ SELECT u.password_hash,u.totp_secret FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=h AND s.expires_at>now() $$;
CREATE FUNCTION account_password(h text, p text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS
$$ UPDATE users SET password_hash=p WHERE id=(SELECT user_id FROM sessions WHERE token_hash=h AND expires_at>now());
   DELETE FROM sessions WHERE token_hash<>h AND user_id=(SELECT user_id FROM sessions WHERE token_hash=h) $$;
CREATE FUNCTION account_totp(h text, s text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS
$$ UPDATE users SET totp_secret=s WHERE id=(SELECT user_id FROM sessions WHERE token_hash=h AND expires_at>now()) $$;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_user(text),account_get(text),account_password(text,text),account_totp(text,text) TO tenanest_app;
