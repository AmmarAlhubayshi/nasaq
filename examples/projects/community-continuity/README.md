# استمرار خدمة مركز مجتمعي

مثال محلي صغير لنقل معرفة التشغيل بين شخصين، دون الاعتماد على اتصال سحابي. أدخل حالات المهام التي راجعها الفريق بنفسه. الناتج يعدّ المكتمل والمتبقي؛ لا يثبت الجاهزية الفعلية ولا يقرر توزيع موارد أو يتواصل مع أشخاص.

من جذر نسق:

```powershell
npm run nasaq -- project-check examples/projects/community-continuity
npm run nasaq -- check examples/projects/community-continuity/main.nasq --input examples/projects/community-continuity/input.json
npm run nasaq -- run examples/projects/community-continuity/main.nasq --input examples/projects/community-continuity/input.json
```

الناتج التجريبي: total=4، completed=2، remaining=2. يحتاج Python محليًا. يحتفظ المستخدم بملف الإدخال؛ لا يدخل في قفل كود المشروع ولا يرسل خارجيًا.

للتسليم: اشرح معنى كل مهمة لشخص آخر، اطلب منه إعادة التشغيل وفحص الناتج، وسجّل الملاحظات بموافقته. عند تغيير الكود أو إصدار المكوّن يفشل فحص القفل حتى تُراجع التغييرات ويُنشأ قفل جديد صراحة. القفل يكشف اختلاف النسخة، ولا يعوض النسخ الاحتياطي أو مراجعة الثقة بمصدر المكوّن.
