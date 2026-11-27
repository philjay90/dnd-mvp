/**
 * Runs the real migration SQL against an in-memory Postgres (PGlite) with a
 * tiny stand-in for Supabase's auth schema, then checks the party rules.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const db = new PGlite();
const users = {
  a: "00000000-0000-0000-0000-00000000000a",
  b: "00000000-0000-0000-0000-00000000000b",
  c: "00000000-0000-0000-0000-00000000000c",
  d: "00000000-0000-0000-0000-00000000000d",
  e: "00000000-0000-0000-0000-00000000000e",
};

async function as<T = Record<string, unknown>>(uid: string, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('test.uid', $1, true)`, [uid]);
    await tx.query(`set local role authenticated`);
    return (await tx.query<T>(sql, params)).rows;
  });
}

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean);
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema public, auth to authenticated;
  `);
  const dir = path.join(__dirname, "..", "supabase", "migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(path.join(dir, f), "utf8"));
  // Supabase grants table access to "authenticated" by default; mimic that.
  await db.exec(`grant all on all tables in schema public to authenticated;
                 grant execute on all functions in schema public to authenticated;`);
  for (const [k, id] of Object.entries(users)) {
    await db.query(`insert into auth.users values ($1, $2)`, [id, JSON.stringify({ display_name: `Player ${k}` })]);
  }
});

describe("database rules", () => {
  let partyId = "";
  let code = "";

  it("creates profiles on sign-up", async () => {
    const rows = await db.query(`select display_name from profiles order by id`);
    expect(rows.rows).toHaveLength(5);
  });

  it("creates a party with an invite code and its creator as member", async () => {
    const [r] = await as<{ id: string }>(users.a, `select create_party('The Foolish Four') as id`);
    partyId = r.id;
    const [p] = await as<{ invite_code: string }>(users.a, `select invite_code from parties where id = $1`, [partyId]);
    code = p.invite_code;
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });

  it("hides the party from non-members", async () => {
    expect(await as(users.b, `select * from parties`)).toHaveLength(0);
  });

  it("lets up to 4 join, then refuses the 5th", async () => {
    for (const u of [users.b, users.c, users.d]) await as(u, `select join_party($1)`, [code.toLowerCase()]);
    await expect(as(users.e, `select join_party($1)`, [code])).rejects.toThrow(/full/);
    expect(await as(users.b, `select * from party_members where party_id = $1`, [partyId])).toHaveLength(4);
  });

  it("rejects a wrong code", async () => {
    await expect(as(users.e, `select join_party('ZZZZZZ')`)).rejects.toThrow(/invite code/);
  });

  it("shows party-mates' characters but not strangers'", async () => {
    await as(users.a, `insert into characters (owner_id, name, choices) values ($1, 'Brakka', '{}')`, [users.a]);
    await as(users.e, `insert into characters (owner_id, name, choices) values ($1, 'Loner', '{}')`, [users.e]);
    const seenByB = await as<{ name: string }>(users.b, `select name from characters`);
    expect(seenByB.map((r) => r.name)).toEqual(["Brakka"]);
  });

  it("won't let you bring someone else's character", async () => {
    const [c] = await as<{ id: string }>(users.a, `select id from characters where name = 'Brakka'`);
    await expect(as(users.b, `select choose_party_character($1, $2)`, [partyId, c.id])).rejects.toThrow(/not your/);
    await as(users.a, `select choose_party_character($1, $2)`, [partyId, c.id]);
  });

  it("won't let you insert a character for someone else", async () => {
    await expect(as(users.b, `insert into characters (owner_id, name, choices) values ($1, 'Fake', '{}')`, [users.a])).rejects.toThrow();
  });
});

describe("AI companions", () => {
  let pid = "";
  let code = "";
  it("fills empty seats up to 4", async () => {
    const [r] = await as<{ id: string }>(users.e, `select create_party('Solo Run') as id`);
    pid = r.id;
    for (const c of ["gorrim", "sefa", "nimble"]) await as(users.e, `select add_companion($1, $2)`, [pid, c]);
    await expect(as(users.e, `select add_companion($1, 'ashka')`, [pid])).rejects.toThrow(/full/);
    expect(await as(users.e, `select * from party_companions where party_id = $1`, [pid])).toHaveLength(3);
  });
  it("won't let outsiders add companions or see them", async () => {
    await expect(as(users.a, `select add_companion($1, 'rook')`, [pid])).rejects.toThrow(/not in that party/);
    expect(await as(users.a, `select * from party_companions where party_id = $1`, [pid])).toHaveLength(0);
  });
  it("a companion steps aside when a friend joins a full table", async () => {
    const [p] = await as<{ invite_code: string }>(users.e, `select invite_code from parties where id = $1`, [pid]);
    code = p.invite_code;
    await as(users.a, `select join_party($1)`, [code]);
    expect(await as(users.e, `select * from party_companions where party_id = $1`, [pid])).toHaveLength(2);
    expect(await as(users.e, `select * from party_members where party_id = $1`, [pid])).toHaveLength(2);
  });
  it("members can dismiss companions", async () => {
    await as(users.a, `delete from party_companions where party_id = $1 and companion_id = 'gorrim'`, [pid]);
    expect(await as(users.e, `select * from party_companions where party_id = $1`, [pid])).toHaveLength(1);
  });
});

describe("votes", () => {
  let advId = "";
  beforeAll(async () => {
    const [p] = await as<{ id: string }>(users.b, `select create_party('Vote Test') as id`);
    const seats = JSON.stringify([{ id: `u:${users.b}` }, { id: "c:gorrim" }]);
    const r = await db.query<{ id: string }>(
      `insert into adventures (party_id, module_id, module, seats, state, deadline)
       values ($1, 'drowned-bell', '{}', $2, '{}', now() + interval '48 hours') returning id`,
      [p.id, seats],
    );
    advId = r.rows[0].id;
  });
  it("a seated player can vote and change their vote", async () => {
    await as(users.b, `select cast_vote($1, 'ask')`, [advId]);
    await as(users.b, `select cast_vote($1, 'go', true)`, [advId]);
    const rows = await as<{ choice_id: string; use_override: boolean }>(users.b, `select choice_id, use_override from votes where adventure_id = $1`, [advId]);
    expect(rows).toEqual([{ choice_id: "go", use_override: true }]);
  });
  it("someone not seated cannot vote", async () => {
    await expect(as(users.c, `select cast_vote($1, 'go')`, [advId])).rejects.toThrow(/not playing/);
  });
  it("players cannot write adventures or turn results directly", async () => {
    await expect(as(users.b, `update adventures set turn = 9 where id = $1 returning id`, [advId])).resolves.toHaveLength(0);
    await expect(as(users.b, `insert into adventure_turns (adventure_id, turn, log) values ($1, 1, '{}')`, [advId])).rejects.toThrow();
  });
});
