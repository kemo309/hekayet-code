// جسر إشعارات الويب: بيطلب الإذن، بيسجّل الـ service worker على مسار الموقع،
// وبيرجّع توكن FCM بتاع المتصفح. بيتنادى من Dart عن طريق window.hcPush.
(function () {
  var FIREBASE_VERSION = '10.14.1';

  function supported() {
    return (
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    );
  }

  function permission() {
    if (!('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  }

  async function registerWorker(scope, swUrl) {
    var existing = await navigator.serviceWorker.getRegistration(scope);
    if (existing) {
      return existing;
    }
    return navigator.serviceWorker.register(swUrl, { scope: scope });
  }

  // بترجّع التوكن، أو نص فاضي لو الإذن مرفوض.
  async function enable(configJson) {
    var cfg = JSON.parse(configJson);
    if (!supported()) {
      return '';
    }
    var result = await Notification.requestPermission();
    if (result !== 'granted') {
      return '';
    }
    var registration = await registerWorker(cfg.scope, cfg.swUrl);
    var appMod = await import(
      'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/firebase-app.js'
    );
    var msgMod = await import(
      'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/firebase-messaging.js'
    );
    var app = appMod.getApps().length
      ? appMod.getApps()[0]
      : appMod.initializeApp({
          apiKey: cfg.apiKey,
          appId: cfg.appId,
          projectId: cfg.projectId,
          messagingSenderId: cfg.messagingSenderId,
          authDomain: cfg.authDomain || undefined
        });
    var messaging = msgMod.getMessaging(app);
    window.hcMessaging = messaging;
    return await msgMod.getToken(messaging, {
      vapidKey: cfg.vapidKey,
      serviceWorkerRegistration: registration
    });
  }

  async function disable() {
    try {
      if (!window.hcMessaging) {
        return;
      }
      var msgMod = await import(
        'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/firebase-messaging.js'
      );
      await msgMod.deleteToken(window.hcMessaging);
    } catch (error) {
      // مفيش حاجة نعملها: التوكن هيتشال من السحابة على أي حال.
    }
  }

  window.hcPush = {
    supported: supported,
    permission: permission,
    enable: enable,
    disable: disable
  };
})();
