# Backend

## التقنية

- Node.js HTTP API في `apps/api/src/server.mjs`.
- PostgreSQL والمخطط في `apps/api/src/schema.sql`.
- كلمة مرور المدير، جلسات مشفّرة الhash، CSRF وأصل متصفح مسموح.
- عمليات المخزون والطلب داخل معاملات PostgreSQL.

## مسارات الإدارة

- `/api/v1/admin/session`
- `/api/v1/admin/login`
- `/api/v1/admin/logout`
- `/api/v1/admin/dashboard`
- `/api/v1/admin/orders`
- `/api/v1/admin/products`
- `/api/v1/admin/inventory`
- `/api/v1/admin/customers`
- `/api/v1/admin/inquiries`
- `/api/v1/admin/reports`
- `/api/v1/admin/settings`

لا تقبل مسارات الكتابة دون جلسة وصلاحية CSRF.
