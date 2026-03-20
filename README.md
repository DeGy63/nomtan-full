-# НомТан — Full Stack Setup Guide

## Архитектур

```
Browser
  │
  ▼
Cloudflare Worker  (worker/)
  ├── /          → frontend/public/ (static HTML/CSS/JS)
  └── /api/*     → Node.js API (backend/) [proxy]
                      │
                      ▼
                  Supabase PostgreSQL
```

---

## 1. Supabase тохиргоо

1. [supabase.com](https://supabase.com) → **New project** үүсгэ
2. **SQL Editor** → `backend/supabase/schema.sql` агуулгыг paste хийж **Run** дар
3. **Settings → API** хуудаснаас дараах утгуудыг хадгал:
   - `Project URL`  → `SUPABASE_URL`
   - `service_role secret` → `SUPABASE_SERVICE_KEY` (backend-д)

---

## 2. Backend (Node.js) ажиллуулах

```bash
cd backend

# Dependency суулгах
npm install

# .env файл үүсгэх
cp .env.example .env
# .env-д SUPABASE_URL болон SUPABASE_SERVICE_KEY оруул

# Development
npm run dev

# Production
npm start
```

API эхэлснийг шалгах:
```bash
curl http://localhost:3001/health
curl http://localhost:3001/api/books
```

---

## 3. Backend-ийг Cloud-д deploy хийх (Railway)

1. [railway.app](https://railway.app) → **New Project → GitHub**-аас `backend/` folder-ийг сонго
2. **Variables** хэсэгт дараахыг нэм:
   ```
   SUPABASE_URL=https://xxxx.supabase.co
   SUPABASE_SERVICE_KEY=eyJhbGci...
   NODE_ENV=production
   ALLOWED_ORIGIN=https://nomtan.workers.dev
   ```
3. Deploy хийгдсэний дараа URL-ийг хадгал: `https://nomtan-api.up.railway.app`

---

## 4. Cloudflare Worker deploy хийх

```bash
cd worker

# Dependency суулгах
npm install

# Cloudflare нэвтрэх
npx wrangler login

# wrangler.toml-д BACKEND_URL-ийг Railway URL-ээр солих
# [vars]
# BACKEND_URL = "https://nomtan-api.up.railway.app"

# Deploy
npm run deploy
```

Амжилттай бол:
```
✅  https://nomtan.your-subdomain.workers.dev
```

---

## 5. API Endpoints

| Method | Endpoint        | Тайлбар                              |
|--------|-----------------|--------------------------------------|
| GET    | /api/books      | Номнуудын жагсаалт (filter + sort)   |
| GET    | /api/books/:id  | Нэг номын дэлгэрэнгүй               |
| POST   | /api/orders     | Захиалга үүсгэх                      |
| GET    | /health         | Server status                        |

### GET /api/books параметрүүд:
```
?genre=Санхүү       — Ангиллаар шүүх
&search=habits      — Хайлт (title + author)
&sort=price-asc     — Эрэмбэ (price-asc, price-desc, rating, title)
&limit=20           — Хуудасны хэмжээ (max 100)
&offset=0           — Pagination
```

### POST /api/orders body:
```json
{
  "name":    "Баяр",
  "email":   "bayar@example.com",
  "phone":   "99999999",
  "payment": "QPay",
  "items":   [{ "id": 1, "title": "Rich Dad Poor Dad", "price": 9900 }]
}
```

---

## 6. Local development (бүгдийг хамт ажиллуулах)

Terminal 1 — Backend:
```bash
cd backend && npm run dev
# → http://localhost:3001
```

Terminal 2 — Frontend (VS Code Live Server эсвэл):
```bash
cd frontend/public
npx serve .
# → http://localhost:3000
```

Terminal 3 — Worker (local test):
```bash
cd worker && npm run dev
# → http://localhost:8787
```

---

## Файл бүтэц

```
nomtan-full/
├── backend/
│   ├── src/
│   │   ├── server.js        ← Express app + middleware
│   │   ├── db.js            ← Supabase client
│   │   ├── schemas.js       ← Zod validation
│   │   └── routes/
│   │       ├── books.js     ← GET /api/books, GET /api/books/:id
│   │       └── orders.js    ← POST /api/orders
│   ├── supabase/
│   │   └── schema.sql       ← DB schema + seed data
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   └── public/
│       ├── index.html       ← Semantic HTML5
│       ├── style.css        ← BEM + CSS Variables
│       └── script.js        ← API-connected vanilla JS
│
└── worker/
    ├── index.js             ← Cloudflare Worker (proxy + static)
    ├── wrangler.toml        ← CF config
    └── package.json
```
