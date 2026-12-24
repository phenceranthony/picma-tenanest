CREATE TABLE pages(id serial PRIMARY KEY, page text NOT NULL, position int NOT NULL DEFAULT 1, heading text NOT NULL, body text NOT NULL DEFAULT '');
CREATE TABLE themes(id serial PRIMARY KEY, name text NOT NULL UNIQUE, sidebar text NOT NULL, accent text NOT NULL, gold text NOT NULL, green text NOT NULL,
  from_day text NOT NULL DEFAULT '', to_day text NOT NULL DEFAULT '', active text NOT NULL DEFAULT 'no');
CREATE TABLE media(id serial PRIMARY KEY, slot text NOT NULL UNIQUE, path text NOT NULL, mime text NOT NULL);
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['pages','themes','media'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY admin ON %I TO tenanest_app USING (current_setting('app.admin',true)='on')$p$, t);
    EXECUTE format('CREATE POLICY public_read ON %I FOR SELECT TO tenanest_app USING (true)', t);
    EXECUTE format('GRANT SELECT,INSERT,UPDATE ON %I TO tenanest_app', t);
  END LOOP;
END $$;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO tenanest_app;
INSERT INTO themes(name,sidebar,accent,gold,green,active) VALUES
('Default','#0f1f38','#12305a','#c9a24b','#19574c','yes'),('Festive','#3a0f14','#8c1c24','#d4a94a','#1f5b3a','no'),
('Dry season','#3a2410','#8a4b14','#d9a441','#5b6b2a','no'),('Rainy season','#0c2a2e','#135e63','#b9c36a','#2d6a4f','no');
INSERT INTO pages(page,position,heading,body) VALUES
('home',1,'Your property. Your rules. One nest.','Take control of your entire property business. Manage buildings, tenants, payments, maintenance and everything in between from one intelligent platform.'),
('home',2,'What is TenaNest?','One place for landlords and property managers to run their portfolio. Register, get approved, then add your properties, buildings and units.'),
('home',3,'Property and portfolio management','Available now: properties, buildings, units, photos, documents, team roles and live occupancy totals.'),
('home',4,'The tenant experience','Coming soon: tenant portal, rent balances, receipts, repair requests and notices.'),
('home',5,'Financial management','Coming soon: invoicing, utility charges, payments, receipts and accounts.'),
('home',6,'Maintenance','Coming soon: repair requests, work orders and contractors.'),
('home',7,'Interactive floor plans','Coming soon: upload plans and click a unit to see it.'),
('home',8,'Configurable and country-adaptive','Uganda comes first, with UGX and manual meter readings and payment checks. Other countries are configured as they open.'),
('home',9,'Why landlords choose it','Your records stay separate from other landlords, sign-in is protected, and two-factor login is yours to choose.'),
('home',10,'Questions','Is it free? See the plans below. Do I need smart meters? No. Can my staff use it? Yes, with their own roles.'),
('about',1,'About TenaNest','PICMA TenaNest is a property operating system built by PICMA.'),
('features',1,'Available now','Properties, buildings, units, documents, team roles, dashboard.'),
('features',2,'Coming soon','Tenants, leases, billing, payments, accounting, maintenance, floor plans, marketplace.'),
('pricing',1,'Pricing','Plans are listed below.'),
('countries',1,'Countries and availability','What is available depends on the country.'),
('contact',1,'Contact and support','Replace this with your email address and phone number in Super Admin, under Pages.'),
('privacy',1,'Privacy policy (draft)','We keep the account and property details you enter in order to run the service. Landlords control their tenant records. Ask us to correct or delete your data. This draft needs legal review.'),
('terms',1,'Terms of service (draft)','Use the service lawfully, keep your password safe and enter accurate records. This draft needs legal review.');
