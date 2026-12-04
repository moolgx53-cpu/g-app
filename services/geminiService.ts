import { Student } from '../types';

const AI_PROXY_URL = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_AI_PROXY_URL;

export const generateProgressReport = async (student: Student): Promise<string> => {
  if (!AI_PROXY_URL) {
    return 'ميزة التقرير الذكي تتطلب ربط خادم وسيط آمن (Backend Proxy) لحماية مفتاح الخدمة.';
  }

  try {
    const response = await fetch(AI_PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'progressReport', student }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return data?.text || 'عذراً، لم أتمكن من إنشاء التقرير حالياً.';
  } catch (error) {
    console.error('AI Proxy Error:', error);
    return 'حدث خطأ أثناء الاتصال بالمدرب الذكي.';
  }
};

export const askAiCoach = async (question: string): Promise<string> => {
  if (!AI_PROXY_URL) {
    return 'ميزة المدرب الذكي غير مفعّلة حالياً (يجب ربطها عبر خادم وسيط آمن).';
  }

  try {
    const response = await fetch(AI_PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'askCoach', question }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return data?.text || 'عذراً، لا أستطيع الإجابة الآن.';
  } catch (error) {
    console.error('AI Proxy Error:', error);
    return 'حدث خطأ في الاتصال.';
  }
};
