# Risk Register API

## Quick start (MySQL)

1. Create a MySQL database named `risk_register`.
2. Ensure the MySQL user you use for `DATABASE_URL` authenticates with `mysql_native_password` (Prisma v6 does not support `sha256_password`).
3. Set environment variables in `.env`:

```bash
PORT=4000
DATABASE_URL="mysql://risk:risk@localhost:3306/risk_register"
JWT_SECRET="replace-me-in-production"
```

4. Install and migrate:

```bash
npm install
npm run prisma:generate
npm run prisma:migrate -- --name init
npx prisma db seed
```

5. Run:

```bash
npm run dev
```

## Fixing `Unknown authentication plugin 'sha256_password'`

If you see:

> Unknown authentication plugin `sha256_password`

Update your MySQL user to use `mysql_native_password`, for example (run as a MySQL admin):

```sql
ALTER USER 'risk'@'localhost' IDENTIFIED WITH mysql_native_password BY 'risk';
FLUSH PRIVILEGES;
```

Then retry `npm run prisma:migrate`.

