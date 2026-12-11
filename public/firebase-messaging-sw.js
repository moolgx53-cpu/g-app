self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyDDPhUVU6owEQKe1J1lfH6r4w_N10yDdQ0",
  authDomain: "clava-academy-c1040.firebaseapp.com",
  projectId: "clava-academy-c1040",
  storageBucket: "clava-academy-c1040.firebasestorage.app",
  messagingSenderId: "912610561088",
  appId: "1:912610561088:web:3f17d777c2b325ac7e63a5"
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

// التعامل مع الإشعارات أثناء عمل التطبيق في الخلفية
messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);

  // Gemini Android Logic: Android requires "data" payload to wake up background apps.
  // We must handle cases where payload.notification is missing but payload.data exists.
  
  const notificationTitle = payload.notification?.title || payload.data?.title;
  const notificationBody = payload.notification?.body || payload.data?.body;
  const notificationIcon = payload.notification?.icon || payload.data?.icon || '/oriana-icon.png';

  // If there is no title or body in either notification or data, stop.
  if (!notificationTitle || !notificationBody) return;

  const notificationOptions = {
    body: notificationBody,
    icon: notificationIcon,
    badge: '/oriana-icon.png', // Android badge icon
    vibrate: [200, 100, 200],
    silent: false,
    renotify: true,
    data: payload.data, // Pass the data object along
    // Add actions or tag if needed
    tag: payload.data?.notifId || payload.data?.tag || ('oriana-' + Date.now())
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  // فتح التطبيق عند الضغط على الإشعار
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      if (clientList.length > 0) {
        // إذا كان التطبيق مفتوحاً، قم بالتركيز عليه
        return clientList[0].focus();
      }
      // إذا لم يكن مفتوحاً، قم بفتحه
      return clients.openWindow('/');
    })
  );
});
