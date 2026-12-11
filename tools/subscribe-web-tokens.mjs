// بيقرا توكنات إشعارات الويب من وثايق الطلبة (الحقل web_push) ويشتركها في
// توبيك students وتوبيك المرحلة، زي الموبايل بالظبط.
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

const raw = process.env.FIREBASE_SERVICE_ACCOUNT || '';
if (!raw.trim()) {
  console.log('FIREBASE_SERVICE_ACCOUNT مش موجود في الأسرار — مفيش حاجة نعملها.');
  process.exit(0);
}

const serviceAccount = JSON.parse(raw);
initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();
const messaging = getMessaging();

const GENERAL_TOPIC = 'students';
const STAGE_PREFIX = 'stage_';

// توكن المتصفح = نص عادي؛ لو الحقل مش موجود أو فاضي بنعديه.
function tokenOf(data) {
  const value = data && data.web_push;
  return typeof value === 'string' ? value.trim() : '';
}

const snapshot = await db.collection('students').get();
const byTopic = new Map();
let withToken = 0;

snapshot.forEach((doc) => {
  const data = doc.data() || {};
  const token = tokenOf(data);
  if (!token) return;
  withToken += 1;
  const topics = [GENERAL_TOPIC];
  const stage = (data.stage || '').toString().trim();
  if (stage) topics.push(STAGE_PREFIX + stage);
  for (const topic of topics) {
    if (!byTopic.has(topic)) byTopic.set(topic, []);
    byTopic.get(topic).push({ token, docId: doc.id });
  }
});

console.log('طلبة عندهم توكن ويب: ' + withToken);

const dead = [];

for (const [topic, entries] of byTopic) {
  for (let i = 0; i < entries.length; i += 900) {
    const chunk = entries.slice(i, i + 900);
    const tokens = chunk.map((entry) => entry.token);
    try {
      const result = await messaging.subscribeToTopic(tokens, topic);
      const failures = result.failureCount || 0;
      console.log(topic + ': نجح ' + (tokens.length - failures) + ' / ' + tokens.length);
      const errors = result.errors || [];
      for (const item of errors) {
        const index = item.index;
        if (index === undefined || !chunk[index]) continue;
        const code = item.error && item.error.code ? item.error.code : '';
        console.log('فشل توكن (' + code + ') للطالب ' + chunk[index].docId);
        if (/not-found|invalid-argument|registration-token-not-registered/i.test(code)) {
          dead.push(chunk[index].docId);
        }
      }
    } catch (error) {
      console.log('فشل الاشتراك في ' + topic + ': ' + error.message);
    }
  }
}

// التوكنات الميتة بتتشال من وثيقة الطالب عشان ماتفضلش تتبعت على الفاضي.
for (const docId of new Set(dead)) {
  try {
    await db.collection('students').doc(docId).update({ web_push: '' });
    console.log('اتمسح توكن ميت من الطالب ' + docId);
  } catch (error) {
    console.log('مقدرناش نمسح توكن الطالب ' + docId + ': ' + error.message);
  }
}
