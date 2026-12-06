# NOOR SCHOOL KILLER

قالب اولیه پیام‌رسان وب با ظاهر دارک بنفش و نشان الهام‌گرفته از لوگوی نور.

## اجرای محلی
فایل‌ها را در یک پوشه قرار بده و با یک وب‌سرور محلی (مثلاً افزونه Live Server در VS Code) فایل `index.html` را باز کن. برای ورود و چت واقعی، مراحل زیر لازم است.

## فعال‌سازی چت واقعی با Supabase
1. در https://supabase.com یک پروژه بساز.
2. از بخش SQL Editor، تمام محتوای `supabase.sql` را اجرا کن.
3. از Project Settings > API، مقدار Project URL و کلید `anon` یا `publishable` را کپی کن.
4. آن‌ها را در `config.js` جایگزین `YOUR_SUPABASE_URL` و `YOUR_SUPABASE_ANON_KEY` کن.
5. در Authentication > Providers، ورود با ایمیل را فعال نگه دار. برای تست می‌توانی تأیید ایمیل را تنظیم کنی.
6. از Database > Replication، جدول `messages` را به Realtime اضافه کن (اگر SQL آن را اضافه نکرد).
7. در Authentication > URL Configuration، آدرس سایت GitHub Pages را به Site URL و Redirect URLs اضافه کن.

## انتشار روی GitHub Pages
1. یک repository جدید بساز و فایل‌های این پوشه را در ریشه آن آپلود کن.
2. وارد Settings > Pages شو.
3. در Build and deployment، گزینه Deploy from a branch را انتخاب کن.
4. شاخه `main` و پوشه `/ (root)` را انتخاب و Save کن.
5. پس از انتشار، لینک سایت در همان صفحه Pages نمایش داده می‌شود.

## نکته امنیتی
کلید `anon`/`publishable` برای استفاده در مرورگر طراحی شده، اما کلیدهای `service_role` یا secret را هرگز در `config.js` قرار نده. امنیت داده‌ها باید با RLS policyها کنترل شود. این نسخه یک نمونه اولیه است؛ پیش از استفاده عمومی، محدودسازی نرخ ارسال، گزارش/مسدودسازی کاربران و بازبینی سیاست‌های دسترسی را اضافه کن.
