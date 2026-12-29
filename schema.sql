CREATE TABLE IF NOT EXISTS users(name text primary key,salt text not null,hash text not null,blocked boolean not null default false);
CREATE TABLE IF NOT EXISTS sessions(token text primary key,owner text not null references users(name),expires timestamptz not null);
CREATE INDEX IF NOT EXISTS sessions_exp ON sessions(expires);
CREATE TABLE IF NOT EXISTS trips(id text primary key,data jsonb not null);
CREATE UNIQUE INDEX IF NOT EXISTS sailing ON trips(lower(data->>'boat'),(data->>'start')) WHERE NOT (data ? 'removed');
CREATE TABLE IF NOT EXISTS bookings(
 id text primary key,trip text not null references trips(id),owner text not null references users(name),data jsonb not null,
 CHECK(data->>'method'='Transfer' AND data->>'id'=id AND data->>'key'=trip AND data->>'owner'=owner),
 CHECK(jsonb_array_length(data->'names') between 1 and 6));
CREATE INDEX IF NOT EXISTS passengers ON bookings(owner);
CREATE INDEX IF NOT EXISTS sailing_orders ON bookings(trip);
CREATE UNIQUE INDEX IF NOT EXISTS one_active ON bookings(trip,owner) WHERE data->>'status' NOT IN ('Kedaluwarsa','Dibatalkan','Tidak dibayar','Dana dikembalikan');
CREATE UNIQUE INDEX IF NOT EXISTS reference_no ON bookings(upper(data->>'ref'));
CREATE UNIQUE INDEX IF NOT EXISTS ticket_id ON bookings((data->>'ticket'));
CREATE TABLE IF NOT EXISTS images(id text references bookings(id),rev int,content bytea not null,primary key(id,rev));
CREATE TABLE IF NOT EXISTS audit(seq bigserial primary key,at bigint not null,actor text not null,action text not null,target text not null);
CREATE TABLE IF NOT EXISTS fleet(id text PRIMARY KEY,data jsonb NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS vessel_name ON fleet(lower(data->>'name'));
INSERT INTO fleet(id,data)
SELECT 'legacy-'||lower(data->>'boat'),jsonb_build_object('id','legacy-'||lower(data->>'boat'),'name',min(data->>'boat'),'capacity',max((data->>'capacity')::int),'enabled',true)
FROM trips WHERE NOT (data ? 'removed') AND NOT (data ? 'boatId')
GROUP BY lower(data->>'boat') ON CONFLICT DO NOTHING;
UPDATE trips t SET data=t.data || jsonb_build_object('boatId',f.id,'off',NOT (f.data->>'enabled')::boolean)
FROM fleet f WHERE lower(t.data->>'boat')=lower(f.data->>'name') AND NOT (t.data ? 'boatId') AND NOT (t.data ? 'removed');
