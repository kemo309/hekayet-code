// الـ service worker الوحيد لموقع حكاية كود (على scope /hekayet-code/).
//
// شغلين في نفس الملف:
// 1) يخلي الموقع قابل للتسطيب على الموبايل (لازم fetch handler).
// 2) يستقبل رسايل FCM ويعرض الإشعار، ولما المستخدم يدوس عليه يفتح الموقع.
//
// مكتوب بإيدنا من غير مكتبة فايربيز، عشان الموقع مش على جذر الدومين وإحنا اللي
// بنسجّله بالـ scope الصح من index.html.

// pass-through: مفيش كاش ومفيش تعديل على أي طلب، الهدف إن المتصفح يشوف
// fetch handler (شرط التسطيب) من غير ما يغيّر أي حاجة في تحميل الموقع.
self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') {
    return;
  }
  event.respondWith(fetch(request));
});

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

// بيقرا الحقول من رسالة FCM مهما كان شكلها (notification أو data).
function readPayload(event) {
  var payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (error) {
    payload = {};
  }
  var note = payload.notification || {};
  var data = payload.data || {};
  var title = note.title || data.title || 'حكاية كود';
  var body = note.body || data.body || '';
  var image = note.image || data.image || '';
  return { title: title, body: body, image: image };
}

self.addEventListener('push', function (event) {
  var info = readPayload(event);
  var options = {
    body: info.body,
    icon: 'icons/Icon-192.png',
    badge: 'icons/Icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: 'hekayet-code',
    data: { url: './' }
  };
  if (info.image) {
    options.image = info.image;
  }
  event.waitUntil(self.registration.showNotification(info.title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (list) {
        for (var i = 0; i < list.length; i++) {
          var client = list[i];
          if (client.url.indexOf('/hekayet-code/') >= 0) {
            return client.focus();
          }
        }
        return self.clients.openWindow('./');
      })
  );
});
