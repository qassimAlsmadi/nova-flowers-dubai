# مرجع API

الخادم HTTP افتراضي على `127.0.0.1:3001`. كل الاستجابات JSON مع `Cache-Control: no-store`
ورؤوس أمان (`nosniff`, `DENY`, CSP مقيّد). الحجم الأقصى للجسم 32KB و`Content-Type` يجب أن
يكون `application/json` للكتابة.

## الصحة والكتالوج (عام)

| المسار | الطريقة | الوصف |
| --- | --- | --- |
| `/api/v1/health` | GET/HEAD | يتحقق من اتصال PostgreSQL ويعيد `status`, `service`, `database` |
| `/api/v1/catalog` | GET/HEAD | منتجات نشطة فقط: `mode: 'live'` مع `products[]` |
| `/api/v1/orders` | POST | طلب أولي مع حساب السعر على الخادم |
| `/api/v1/inquiries` | POST | استفسار عميل مع موافقة خصوصية |

### POST /api/v1/orders

```json
{
  "customerName": "اسم العميل",
  "phone": "+971501234567",
  "privacyConsent": true,
  "items": [{ "productId": "uuid", "quantity": 1 }]
}
```

- الحد الأقصى 20 سطراً و99 لكل منتج.
- يعيد `201` مع `order` و`notice` يوضح أن الدفع والتوصيل غير متصلين.
- أخطاء شائعة: `422 validation_failed`، `409 product_unavailable`.

### POST /api/v1/inquiries

```json
{
  "customerName": "اسم العميل",
  "phone": "+971501234567",
  "topic": "باقة لمناسبة",
  "message": "تفاصيل الطلب",
  "privacyConsent": true
}
```

## الإدارة

كل مسارات `/api/v1/admin/*` (عدا `login`) تتطلب جلسة صالحة، والكتابة تتطلب ترويسة
`X-CSRF-Token`.

| المسار | الطريقة | الوصف |
| --- | --- | --- |
| `/api/v1/admin/login` | POST | `{ email, password, totpCode }`؛ يضبط كوكي الجلسة ويعيد `csrfToken` |
| `/api/v1/admin/logout` | POST | يحذف الجلسة (يتطلب CSRF) |
| `/api/v1/admin/session` | GET/HEAD | يعيد البريد و`csrfToken` جديداً (تدوير) |
| `/api/v1/admin/dashboard` | GET | مؤشرات اليوم وآخر 7 أيام وأحدث الطلبات |
| `/api/v1/admin/orders` | GET | `?status=&q=`، حد 100 نتيجة |
| `/api/v1/admin/orders/:id` | PATCH | `{ status }` وفق آلة الحالات |
| `/api/v1/admin/products` | GET/POST | قراءة الكتالوج / إنشاء منتج |
| `/api/v1/admin/products/:id` | PATCH | تعديل جزئي؛ تغيير الكمية ممنوع هنا |
| `/api/v1/admin/inventory` | GET | المنتجات مرتبة بالكمية |
| `/api/v1/admin/inventory/:id/adjust` | POST | `{ delta, reason }` مع سجل حركة |
| `/api/v1/admin/customers` | GET | آخر 100 عميل مع عدد الطلبات |
| `/api/v1/admin/inquiries` | GET | آخر 100 استفسار |
| `/api/v1/admin/inquiries/:id` | PATCH | `{ status }` |
| `/api/v1/admin/reports` | GET | ملخص 7 أيام + يومي + حالات + أعلى منتجات |
| `/api/v1/admin/settings` | GET/PATCH | إعدادات `store, payments, delivery, accounting, notifications, privacy` |

### حالات الطلب

```text
new → preparing → ready → out_for_delivery → delivered
  ↘ cancelled (من new/preparing/ready)
```

`delivered` و`cancelled` نهائيتان. حجز المخزون يحدث عند `preparing`، ويُعاد عند
`cancelled` إن كان محجوزاً.

### رموز الأخطاء

`validation_failed`, `unauthorized`, `csrf_invalid`, `origin_forbidden`,
`login_rate_limited`, `totp_replayed`, `duplicate_value`, `product_unavailable`,
`insufficient_stock`, `invalid_transition`, `not_found`, `internal_error`.

## متغيرات بيئة الخادم

| المتغير | إلزامي | ملاحظات |
| --- | --- | --- |
| `DATABASE_URL` | نعم | اتصال PostgreSQL |
| `ADMIN_EMAIL` | نعم | مدير واحد حالياً |
| `ADMIN_PASSWORD` | نعم | 14–256 حرفاً |
| `ADMIN_TOTP_SECRET` | نعم | Base32 بطول 32–64 حرفاً |
| `WEB_ORIGIN` | في الإنتاج | أصل كامل بلا `/` |
| `PORT`, `HOST` | لا | افتراضي `3001` و`127.0.0.1` |
| `NODE_ENV` | لا | `production` يفعّل TLS وكوكيز Secure |

راجع [الأمان](SECURITY.md) و[النشر](DEPLOYMENT.md) قبل التشغيل الحقيقي.
