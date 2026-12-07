بريبا — نسخة الأبلكيشن
=======================

الملفات دي هي اللعبة كأبلكيشن ويب يتسطّب على الموبايل.
اللعب ضد الكمبيوتر و٤ على موبايل واحد شغالين على طول، حتى من غير نت.
الأونلاين مع صحابك محتاج سيرفر Firebase (مجاني) — الخطوات تحت.


أولاً: تجهيز Firebase (مرة واحدة بس)
------------------------------------
1) ادخل console.firebase.google.com واعمل مشروع جديد (مثلاً اسمه biriba).
2) من Build ← Authentication ← Get started ← Sign-in method:
   فعّل Anonymous.
3) من Build ← Realtime Database ← Create database:
   اختار مكان قريب (مثلاً Belgium europe-west1)، وابدأ بـ locked mode.
   بعدها افتح تبويب Rules، امسح اللي فيه، والزق محتوى ملف database.rules.json، ودوس Publish.
4) من الترس ⚙ ← Project settings ← Your apps ← أيقونة الويب </>:
   سجّل أبلكيشن باسم biriba (مش محتاج Hosting).
   هيطلعلك كود firebaseConfig — لازم يكون فيه databaseURL.
5) خلاص: ملف config.js فيه إعدادات مشروعك (biriba-22314) جاهزة.
   (الـ apiKey ده مش سر — معمول عشان يتحط في الأبلكيشن، والحماية من القواعد اللي في الخطوة ٣.)


تانياً: رفع اللعبة على لينك
--------------------------
- من كمبيوتر: افتح app.netlify.com/drop واسحب فولدر biriba-app (أو الملف المضغوط) جوه المربع.
  هيديك لينك آخره netlify.app. اعمل حساب مجاني واعمل Claim للموقع عشان ميتمسحش.
- لو غيرت config.js بعدين، اسحب الفولدر تاني على نفس الموقع من صفحته في Netlify.
- في Firebase: Authentication ← Settings ← Authorized domains ← ضيف دومين الـ netlify.app بتاعك.


تالتاً: التسطيب على الموبايل
----------------------------
- آيفون: افتح اللينك من Safari ← زرار المشاركة ← Add to Home Screen (إضافة إلى الشاشة الرئيسية).
- أندرويد: افتح اللينك من Chrome ← القايمة ⋮ ← Install app (تثبيت التطبيق).
- عايز ملف APK؟ حط اللينك في pwabuilder.com واختار Android — بيديك ملف مضغوط فيه APK للتجربة.
- ملف IPA للآيفون محتاج جهاز ماك وحساب Apple Developer، فالأسهل على الآيفون هو Add to Home Screen.
