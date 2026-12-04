import React, { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import { askAiCoach } from '../services/geminiService';

export const AiCoachCard: React.FC = () => {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAsk = async () => {
    if (!question.trim()) return;
    setLoading(true);
    setAnswer('');
    const response = await askAiCoach(question);
    setAnswer(response);
    setLoading(false);
  };

  return (
    <div className="bg-gradient-to-br from-indigo-900 to-indigo-700 rounded-2xl p-5 text-white shadow-xl mb-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-32 h-32 bg-white opacity-5 rounded-full -translate-x-10 -translate-y-10"></div>
      
      <div className="flex items-center gap-2 mb-3 relative z-10">
        <div className="p-2 bg-white/20 rounded-lg">
          <Sparkles className="w-5 h-5 text-yellow-300" />
        </div>
        <h3 className="font-bold text-lg">اسأل المدرب الذكي</h3>
      </div>

      <p className="text-indigo-100 text-sm mb-4">
        عندك سؤال عن تمارين ابنك؟ اسألني وسأجيبك فوراً!
      </p>

      <div className="relative">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="مثال: كيف أزيد مرونة الحوض؟"
          className="w-full bg-white/10 border border-white/20 rounded-xl py-3 px-4 pl-12 text-white placeholder-indigo-200 focus:outline-none focus:bg-white/20 transition"
        />
        <button 
          onClick={handleAsk}
          disabled={loading}
          className="absolute left-1 top-1 bottom-1 bg-yellow-500 hover:bg-yellow-400 text-indigo-900 font-bold rounded-lg px-3 flex items-center justify-center transition disabled:opacity-50"
        >
          {loading ? <div className="animate-spin h-4 w-4 border-2 border-indigo-900 border-t-transparent rounded-full"></div> : <Send size={18} />}
        </button>
      </div>

      {answer && (
        <div className="mt-4 bg-white/10 rounded-xl p-3 text-sm animate-fade-in border border-white/10">
          <p className="leading-relaxed">{answer}</p>
        </div>
      )}
    </div>
  );
};