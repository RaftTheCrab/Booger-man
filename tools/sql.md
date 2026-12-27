# SQL / Databases

**Pick when:** sql, postgres, postgresql, mysql, mariadb, sqlite, query, schema, migration, join, index, psql, "database", "slow query", "add column", "upsert".

## Pick the engine
- `psql`, `libpq`, `pg` / `pgx` in code, `SERIAL` / `BIGSERIAL` / `jsonb` -> **PostgreSQL**.
- `mysql`, `mysql2`, `mysqli`, `pdo_mysql`, `AUTO_INCREMENT`, `ENGINE=InnoDB` -> **MySQL / MariaDB**.
- `sqlite3`, `.db` / `.sqlite` file, `PRAGMA`, `AUTOINCREMENT` (exact keyword) -> **SQLite**.
- ORM in the stack (Prisma, Django ORM, ActiveRecord, Eloquent, SQLAlchemy, GORM, EF Core)? Write raw SQL only for migrations, reports and fixes; follow the ORM for app code. Ask before destructive data changes.

## Check tools
`psql --version` · `mysql --version` · `sqlite3 --version` · `sqlfluff --version` (lint)
Connect: `psql "$DATABASE_URL"` · `sqlite3 app.db` · `mysql -h host -u user -p db` (password from prompt or `~/.my.cnf`, never from a command line in shared history).

## Workflow
1. Read the schema first: `\d+ table` (psql), `.schema table` (sqlite), `SHOW CREATE TABLE table;` (mysql).
2. Inspect real data shape: `select * from t order by id desc limit 5;` and `select count(*) from t;`.
3. Write the query. Run it read-only first. For writes: wrap in `begin; ...` and check row counts before `commit;` (psql: `\set ON_ERROR_STOP on`).
4. For anything touching a large table: `explain analyze <query>` (pg), `explain query plan` (sqlite), `explain` (mysql). Read the plan: seq scan on a big table = missing index.
5. Migrations: one forward migration + its rollback. Never edit a migration that already ran anywhere shared; add a new one.

## Rules that prevent bugs
- Parameters always: `$1` (pg), `?` (sqlite/mysql), `:name` (SQLAlchemy). Never concatenate or interpolate user values into SQL — that is SQL injection.
- Schema enforces truth: `NOT NULL`, `UNIQUE`, `FOREIGN KEY ... ON DELETE ...`, `CHECK` constraints. Add indexes on every FK column (Postgres does not auto-index them) and on columns used in `WHERE` / `ORDER BY` / `JOIN`.
- Composite index order matters: equality columns first, range/sort column last.
- Money: `numeric(12,2)` / `DECIMAL`, never float. Timestamps: `timestamptz` in Postgres, stored UTC everywhere; SQLite text ISO-8601 UTC.
- Multi-statement writes in a transaction (`BEGIN ... COMMIT`, with rollback on error).
- App code never does `SELECT *` — name columns so schema changes do not break parsing.
- Pagination: keyset (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 50`), not huge `OFFSET`.
- NULL: `col <> 'x'` is NULL (not true) when `col` is NULL; use `col IS DISTINCT FROM 'x'` (pg) or `(col IS NULL OR col <> 'x')`. `= NULL` never works.
- `LEFT JOIN` + a `WHERE` condition on the right table silently becomes an `INNER JOIN`; put that condition in the `ON` clause.
- Prefer `EXISTS (select 1 ...)` over `IN (select ...)` for large subqueries.
- Cascading deletes only where ownership is real; otherwise `ON DELETE RESTRICT` and clean up in code.
- Migrations: expand -> migrate -> contract. Add nullable column or default first, backfill in batches, add NOT NULL later. Renaming/dropping a column in one deploy breaks running old code.
- SQLite: `PRAGMA foreign_keys = ON;` on every connection; WAL mode for concurrent readers (`PRAGMA journal_mode=WAL;`).

## Patterns
```sql
-- filtered + sorted join with a composite index
create index if not exists orders_user_created_idx on orders (user_id, created_at desc);

select o.id, o.total, o.created_at
from orders o
join users u on u.id = o.user_id
where o.user_id = $1
  and o.created_at >= $2
order by o.created_at desc
limit 50;
```
```sql
-- upsert (PostgreSQL / SQLite 3.24+)
insert into settings (user_id, key, value)
values ($1, $2, $3)
on conflict (user_id, key) do update set value = excluded.value;
```
```sql
-- top N per group
select * from (
  select o.*, row_number() over (partition by user_id order by created_at desc) as rn
  from orders o
) t where rn <= 3;
```
```sql
-- safe backfill in batches (repeat until 0 rows)
update events set status = 'unknown' where id in (
  select id from events where status is null order by id limit 1000
);
```

## Gotchas
- `count(*)` vs `count(col)` (the latter skips NULLs); `avg` ignores NULLs too.
- `GROUP BY` + selecting non-grouped columns is an error in Postgres/MySQL `ONLY_FULL_GROUP_BY`; use an aggregate or a window function.
- Integer division: `5 / 2 = 2` in Postgres/MySQL/SQLite ints; cast: `5::numeric / 2`.
- String comparison and `LIKE` are case-sensitive in Postgres (`ILIKE` for insensitive); MySQL collation is usually case-insensitive; SQLite `LIKE` is insensitive for ASCII only.
- `LIMIT` without `ORDER BY` gives arbitrary rows.
- Timestamp without time zone (`timestamp`) in Postgres silently drops the offset: use `timestamptz`.
- MySQL: `utf8` is 3-byte; use `utf8mb4`. Default isolation REPEATABLE READ behaves differently from Postgres.
- SQLite has dynamic typing unless `STRICT` tables (3.37+); booleans are 0/1; no `RIGHT JOIN` before 3.39.
- Transactions in ORMs: watch for lazy loading inside loops (N+1) and for implicit autocommit per statement.
- `DELETE` / `UPDATE` without `WHERE` changes every row: run the `SELECT` with the same `WHERE` and count first. Ask the user before destructive statements on real data.
- Long locks: `ALTER TABLE ... ADD COLUMN` with default rewrites older Postgres versions; `CREATE INDEX CONCURRENTLY` (pg) outside a transaction for live tables.

## Tests
- Write a query test on a scratch DB or transaction rolled back at the end; never against production data.
- Test migrations up + down on a scratch copy (`createdb test_migrate`), not on the real DB.
- Assert row counts + key values at boundaries: zero rows, one row, duplicates, NULLs.

## Done means
- query ran and returned the expected rows/row count on real or seeded data
- writes were verified with a follow-up `SELECT` (and committed deliberately)
- for large tables: `EXPLAIN` plan read, seq scans justified or indexed
- migration is reversible (rollback command named) or the gap is stated
