# دليل رفع المشروع على سيرفرات مجانية

نظام إدارة الشاليهات يتكون من 3 أجزاء:

| الجزء | التقنية | أفضل استضافة مجانية |
|-------|---------|---------------------|
| Frontend | Next.js | **Vercel** أو Render |
| Backend | Django | **Render** أو Railway |
| Database | PostgreSQL | **Neon** أو Render PostgreSQL |

---

## الخيار 1 (موصى به): Vercel + Render + Neon

أفضل توازن بين السرعة والاستقرار — Vercel ممتاز لـ Next.js، وNeon يعطي PostgreSQL مجاني دائم.

### الخطوة 1: رفع الكود على GitHub

1. ثبّت [Git](https://git-scm.com/download/win) إن لم يكن مثبتاً
2. أنشئ حساب على [github.com](https://github.com)
3. أنشئ مستودع جديد (مثلاً `chalet-management`)
4. من مجلد المشروع `4aleh-main`:

```powershell
cd "C:\Users\DELL\OneDrive\Desktop\shaleh\shaleh\4aleh-main"
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/chalet-management.git
git push -u origin main
```

> **مهم:** لا ترفع ملفات `.env` أو `.env.local` — موجودة في `.gitignore`

---

### الخطوة 2: قاعدة البيانات — Neon (مجاني)

1. سجّل على [neon.tech](https://neon.tech)
2. أنشئ مشروع جديد → PostgreSQL
3. انسخ **Connection string** (يبدأ بـ `postgresql://...`)
4. احفظه — ستستخدمه في الـ Backend

---

### الخطوة 3: الـ Backend — Render (مجاني)

1. سجّل على [render.com](https://render.com) بحساب GitHub
2. **New → Web Service**
3. اختر المستودع → **Root Directory:** `backend`
4. الإعدادات:
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:**
     ```
     python manage.py migrate --noinput && python manage.py collectstatic --noinput && gunicorn config.wsgi:application --bind 0.0.0.0:$PORT
     ```
5. **Environment Variables:**

| المتغير | القيمة |
|---------|--------|
| `SECRET_KEY` | مفتاح عشوائي طويل (مثلاً من [djecrety.ir](https://djecrety.ir)) |
| `DEBUG` | `False` |
| `DATABASE_URL` | رابط Neon من الخطوة 2 |
| `ALLOWED_HOSTS` | `.onrender.com` |
| `CORS_ALLOWED_ORIGINS` | `https://YOUR-FRONTEND.vercel.app` |
| `CSRF_TRUSTED_ORIGINS` | `https://YOUR-FRONTEND.vercel.app` |

6. اضغط **Create Web Service**
7. بعد النشر، انسخ رابط الـ Backend (مثلاً `https://chalet-backend.onrender.com`)

**إنشاء مستخدم Admin:**
- Render Dashboard → Shell → نفّذ:
  ```bash
  python manage.py createsuperuser
  python manage.py seed
  ```

---

### الخطوة 4: الـ Frontend — Vercel (مجاني)

1. سجّل على [vercel.com](https://vercel.com) بحساب GitHub
2. **Add New Project** → اختر المستودع
3. **Root Directory:** `frontend`
4. **Environment Variables:**

| المتغير | القيمة |
|---------|--------|
| `NEXT_PUBLIC_API_URL` | `/api/v1` |
| `BACKEND_URL` | `https://chalet-backend.onrender.com` |

5. اضغط **Deploy**

6. ارجع لـ Render وحدّث `CORS_ALLOWED_ORIGINS` و `CSRF_TRUSTED_ORIGINS` برابط Vercel الفعلي

---

## الخيار 2: كل شيء على Render (ملف جاهز)

المشروع فيه ملف `render.yaml` جاهز للنشر دفعة واحدة.

1. ارفع الكود على GitHub (الخطوة 1 أعلاه)
2. [render.com](https://render.com) → **New → Blueprint**
3. اختر المستودع — Render يقرأ `render.yaml` تلقائياً
4. بعد النشر، عدّل المتغيرات:
   - **chalet-backend** → `CORS_ALLOWED_ORIGINS` = رابط الـ Frontend
   - **chalet-frontend** → `BACKEND_URL` = رابط الـ Backend

> **ملاحظة:** الخطة المجانية على Render توقف السيرفر بعد 15 دقيقة بدون زيارات (يستغرق ~30 ثانية للإقلاع).

---

## الخيار 3: Railway

المشروع فيه `railway.toml` جاهز في مجلدي `backend` و `frontend`.

1. سجّل على [railway.app](https://railway.app)
2. **New Project → Deploy from GitHub**
3. أضف 3 خدمات:
   - **PostgreSQL** (من Marketplace)
   - **Backend** — Root: `backend` — اربط `DATABASE_URL` من PostgreSQL
   - **Frontend** — Root: `frontend` — أضف `BACKEND_URL` = رابط الـ Backend
4. متغيرات الـ Backend:
   - `DEBUG=False`
   - `SECRET_KEY=...`
   - `CORS_ALLOWED_ORIGINS=https://your-frontend.up.railway.app`

> Railway يعطي $5 رصيد شهري مجاني — قد لا يكفي لتشغيل 3 خدمات طوال الشهر.

---

## روابط بعد النشر

| الخدمة | الرابط |
|--------|--------|
| التطبيق | رابط Vercel / Render Frontend |
| API | `https://your-backend.onrender.com/api/v1/` |
| Swagger | `https://your-backend.onrender.com/api/docs/` |
| Admin | `https://your-backend.onrender.com/admin/` |

---

## تحذيرات مهمة

### 1. الصور والملفات المرفوعة
على الخطط المجانية، الملفات المرفوعة (فواتير، صور شاليهات) **تُحذف عند إعادة النشر**. للإنتاج الحقيقي استخدم [Cloudinary](https://cloudinary.com) أو AWS S3.

### 2. Render Free — بطء الإقلاع
أول زيارة بعد فترة خمول قد تستغرق 30–60 ثانية.

### 3. Git غير مثبت
إذا ظهرت رسالة `git is not recognized`، ثبّت Git من [git-scm.com](https://git-scm.com/download/win) وأعد تشغيل PowerShell.

### 4. CORS
إذا ظهرت أخطاء CORS في المتصفح، تأكد أن `CORS_ALLOWED_ORIGINS` في الـ Backend يطابق **بالضبط** رابط الـ Frontend (مع `https://` بدون `/` في النهاية).

---

## اختبار محلي قبل الرفع

```powershell
# Backend
cd backend
venv\Scripts\activate
python manage.py migrate
python manage.py runserver 6000

# Frontend (نافذة ثانية)
cd frontend
npm install
npm run dev
```

افتح: http://localhost:5178

---

## الدعم

- [Render Docs](https://render.com/docs)
- [Vercel Docs](https://vercel.com/docs)
- [Neon Docs](https://neon.tech/docs)
- [Railway Docs](https://docs.railway.app)
