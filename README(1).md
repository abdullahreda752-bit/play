# THE LAST NIGHT — الليلة الأخيرة

## التشغيل محليًا
    cd the-last-night
    npx serve .        # أو: python3 -m http.server 8080
ثم افتح http://localhost:8080 (على الهاتف: استخدم IP الجهاز على نفس الشبكة؛ الـ PWA يتطلب HTTPS إلا على localhost).

## النشر على Vercel
1. `npm i -g vercel` ثم داخل المجلد: `vercel --prod`  (اختر: No build command, output directory = `.`)
2. أو ارفع المجلد إلى GitHub واستورده من vercel.com/new (Framework: Other).

## التثبيت على Android
افتح رابط Vercel في Chrome، انتظر التحميل الكامل، ثم ⋮ ← «تثبيت التطبيق» / «إضافة إلى الشاشة الرئيسية». بعدها تعمل اللعبة دون إنترنت.

## التحكم
عصا يسار الشاشة للحركة، السحب على اليمين للنظر، «تفاعل» للأبواب والملاحظات والمفتاح، «جري» بالضغط المستمر، II للإيقاف. (لوحة المفاتيح: WASD، E، Shift، Esc).
