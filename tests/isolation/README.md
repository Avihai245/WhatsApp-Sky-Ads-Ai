# Tenant isolation

Creates two businesses and has the first one try to read, change, delete and
plant data in the second, in every table, every route that takes an id, and
the file store.

    npm run test:isolation

Needs Docker. It only ever talks to a local Supabase.

Adding a table or a route with an id fails the `coverage` tests until it is
added here: seed a row in `business.ts`, or add the route to `http.test.ts`.
Tables with no customer data go in `tables.ts`.
