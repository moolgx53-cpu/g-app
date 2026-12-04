
import React, { useState } from 'react';
import { MOCK_STUDENT, BADGE_DEFINITIONS } from '../constants';
import { Activity, Medal, Lock, Dumbbell, StretchHorizontal, Scale, Grip, Trophy, Crown, X } from 'lucide-react';
import { User, UserRole, Badge } from '../types';
import { getAvatarFallback } from '../utils/helpers';

interface ProgressViewProps {
  user?: User;
  allUsers?: User[];
}

export const ProgressView: React.FC<ProgressViewProps> = ({ user, allUsers = [] }) => {
  // Use real user data or fallback to mock
  const student = user ? { 
      ...MOCK_STUDENT, 
      ...user,
      skills: user.skills || MOCK_STUDENT.skills,
      badges: user.badges || MOCK_STUDENT.badges
  } : MOCK_STUDENT;
  const [selectedBadge, setSelectedBadge] = useState<{def: typeof BADGE_DEFINITIONS[0], count: number} | null>(null);
  
  const today = new Date();
  const monthKey = `${today.getMonth() + 1}-${today.getFullYear()}`;
  const streak = student.monthlyProgress?.[monthKey] || 0;

  // Define the 4 standard skills with their icons and colors
  const standardSkills = [
      { key: 'اللياقة', icon: Dumbbell, color: 'text-rose-500 dark:text-rose-400', bg: 'bg-rose-500 dark:bg-rose-600' },
      { key: 'المرونة', icon: StretchHorizontal, color: 'text-indigo-500 dark:text-indigo-400', bg: 'bg-indigo-500 dark:bg-indigo-600' },
      { key: 'الثبات', icon: Scale, color: 'text-teal-500 dark:text-teal-400', bg: 'bg-teal-500 dark:bg-teal-600' },
      { key: 'التعامل مع الأدوات', icon: Grip, color: 'text-amber-500 dark:text-amber-400', bg: 'bg-amber-500 dark:bg-amber-600' },
  ];

  // Calculate Leaderboard (Top 3 Students)
  const topStudents = allUsers
    .filter(u => u.role === UserRole.PARENT)
    .sort((a, b) => (b.points || 0) - (a.points || 0))
    .slice(0, 3);

  return (
    <div className="space-y-6 relative">
      
      {/* Badge Details Modal */}
      {selectedBadge && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4 backdrop-blur-sm" onClick={() => setSelectedBadge(null)}>
              <div className="bg-white dark:bg-dark-800 rounded-3xl p-6 w-full max-w-sm text-center animate-pop-in relative shadow-2xl" onClick={e => e.stopPropagation()}>
                  <button onClick={() => setSelectedBadge(null)} className="absolute top-4 right-4 text-gray-400 dark:text-gray-500"><X size={20}/></button>
                  <div className="text-6xl mb-4">{selectedBadge.def.icon}</div>
                  <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-2">{selectedBadge.def.name}</h3>
                  <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">{selectedBadge.def.desc}</p>
                  <div className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 px-4 py-2 rounded-xl font-bold inline-block border border-yellow-100 dark:border-yellow-800">
                      مرات الحصول عليه: {selectedBadge.count}
                  </div>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-4">استمري في التميز لتجمعي المزيد!</p>
              </div>
          </div>
      )}

      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">تطور المستوى 📈</h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm">تابع تقدم مهارات البطل وارتباطها بالواجب المنزلي</p>
      </div>

      {/* TOP 3 LEADERBOARD */}
      {topStudents.length > 0 && (
        <div className="bg-gradient-to-br from-violet-900 to-indigo-900 p-6 rounded-[2rem] text-white shadow-xl relative overflow-hidden">
            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-20"></div>
            <div className="text-center mb-6 relative z-10">
                <h3 className="font-bold text-xl flex items-center justify-center gap-2">
                    <Trophy className="text-yellow-400 fill-yellow-400 animate-pulse" size={24}/>
                    أبطال الأكاديمية
                </h3>
                <p className="text-xs text-indigo-200 mt-1">الأكثر اجتهاداً في النقاط والتمارين</p>
            </div>

            <div className="flex justify-center items-end gap-4 relative z-10 pb-2">
                {/* 2nd Place */}
                {topStudents[1] && (
                    <div className="flex flex-col items-center">
                        <div className="relative">
                            <img src={topStudents[1].avatar || getAvatarFallback(topStudents[1].name)} className="w-14 h-14 rounded-full border-2 border-gray-300 shadow-lg object-cover" />
                            <div className="absolute -top-3 -right-1 bg-gray-300 text-gray-800 rounded-full p-1 shadow-md border border-white"><Medal size={14}/></div>
                        </div>
                        <div className="mt-2 text-center">
                            <p className="font-bold text-xs text-gray-200">{topStudents[1].name}</p>
                            <p className="text-[10px] text-gray-400 bg-black/20 px-2 py-0.5 rounded-lg mt-1">{topStudents[1].points} نقطة</p>
                        </div>
                        <div className="h-16 w-12 bg-gray-400/20 mt-2 rounded-t-lg border-t border-gray-400/30 flex items-end justify-center pb-2 text-2xl font-bold text-gray-300">2</div>
                    </div>
                )}

                {/* 1st Place */}
                {topStudents[0] && (
                    <div className="flex flex-col items-center -translate-y-2">
                        <div className="relative">
                             <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-yellow-400 animate-bounce"><Crown size={24} fill="#FACC15"/></div>
                            <img src={topStudents[0].avatar || getAvatarFallback(topStudents[0].name)} className="w-20 h-20 rounded-full border-4 border-yellow-400 shadow-[0_0_20px_rgba(250,204,21,0.4)] object-cover" />
                            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-yellow-400 text-yellow-900 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shadow-lg">المركز الأول</div>
                        </div>
                        <div className="mt-3 text-center">
                            <p className="font-bold text-sm text-white">{topStudents[0].name}</p>
                            <p className="text-xs text-yellow-200 bg-yellow-500/20 px-3 py-0.5 rounded-lg mt-1 border border-yellow-500/30">{topStudents[0].points} نقطة</p>
                        </div>
                        <div className="h-24 w-16 bg-yellow-500/20 mt-2 rounded-t-xl border-t border-yellow-500/30 flex items-end justify-center pb-2 text-3xl font-bold text-yellow-400">1</div>
                    </div>
                )}

                {/* 3rd Place */}
                {topStudents[2] && (
                    <div className="flex flex-col items-center">
                        <div className="relative">
                            <img src={topStudents[2].avatar || getAvatarFallback(topStudents[2].name)} className="w-14 h-14 rounded-full border-2 border-orange-400 shadow-lg object-cover" />
                            <div className="absolute -top-3 -left-1 bg-orange-400 text-white rounded-full p-1 shadow-md border border-white"><Medal size={14}/></div>
                        </div>
                        <div className="mt-2 text-center">
                            <p className="font-bold text-xs text-gray-200">{topStudents[2].name}</p>
                            <p className="text-[10px] text-orange-300 bg-black/20 px-2 py-0.5 rounded-lg mt-1">{topStudents[2].points} نقطة</p>
                        </div>
                        <div className="h-12 w-12 bg-orange-500/20 mt-2 rounded-t-lg border-t border-orange-500/30 flex items-end justify-center pb-2 text-2xl font-bold text-orange-400">3</div>
                    </div>
                )}
            </div>
        </div>
      )}

      {/* Skills Progress Bars */}
      <div className="bg-white dark:bg-dark-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700 space-y-6">
        <h3 className="font-bold text-gray-800 dark:text-white flex items-center gap-2 text-sm">
             <Activity size={18} className="text-violet-600 dark:text-violet-400"/> المهارات الأساسية
        </h3>
        
        {standardSkills.map((cat, idx) => {
            const userSkill = student.skills.find(s => s.name === cat.key || s.category === cat.key);
            const progress = userSkill ? userSkill.progress : 0;
            const Icon = cat.icon;

            return (
              <div key={idx}>
                <div className="flex justify-between mb-2 items-center">
                  <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-lg bg-gray-50 dark:bg-dark-700 ${cat.color}`}>
                          <Icon size={14} />
                      </div>
                      <span className="font-bold text-gray-700 dark:text-gray-300 text-sm">{cat.key}</span>
                  </div>
                  <span className={`text-xs font-bold ${cat.color}`}>{progress}%</span>
                </div>
                <div className="h-2.5 w-full bg-gray-100 dark:bg-dark-700 rounded-full overflow-hidden relative">
                  <div 
                    className={`h-full rounded-full transition-all duration-1000 ease-out ${cat.bg}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            );
        })}
      </div>

      {/* Badges - STACKING LOGIC */}
      <div className="bg-white dark:bg-dark-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-dark-700 relative overflow-hidden">
        <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <Medal className="text-yellow-500" size={20} />
            لوحة الشرف
            </h3>
            <span className="text-xs font-bold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/30 px-2 py-1 rounded-lg">دورة هذا الشهر: {streak}/30</span>
        </div>
        
        <div className="grid grid-cols-3 gap-2">
            {BADGE_DEFINITIONS.map((badgeDef, idx) => {
                // Count how many times this badge name appears in user's badges
                const earnCount = student.badges?.filter(b => b.name === badgeDef.name).length || 0;
                const isEarned = earnCount > 0;
                
                return (
                    <div 
                        key={idx} 
                        onClick={() => isEarned && setSelectedBadge({def: badgeDef, count: earnCount})}
                        className={`flex flex-col items-center text-center p-3 rounded-xl border transition-all relative ${isEarned ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 cursor-pointer hover:scale-105' : 'bg-gray-50 dark:bg-dark-900 border-gray-100 dark:border-dark-700 grayscale opacity-70'}`}
                    >
                        {isEarned && (
                            <div className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-bold w-6 h-6 flex items-center justify-center rounded-full border-2 border-white dark:border-dark-800 shadow-md z-10">
                                x{earnCount}
                            </div>
                        )}
                        
                        <div className="relative mb-2">
                            <div className={`text-4xl ${isEarned ? 'animate-pop-in drop-shadow-md' : ''}`}>{badgeDef.icon}</div>
                            {!isEarned && (
                                <div className="absolute -bottom-1 -right-1 bg-gray-200 dark:bg-dark-600 rounded-full p-1 border border-white dark:border-dark-800">
                                    <Lock size={10} className="text-gray-500 dark:text-gray-400" />
                                </div>
                            )}
                        </div>
                        <h4 className="text-[10px] font-bold text-gray-800 dark:text-gray-200 mb-1 min-h-[30px] flex items-center justify-center">{badgeDef.name}</h4>
                        
                        {!isEarned ? (
                            <div className="w-full">
                                <div className="w-full h-1 bg-gray-200 dark:bg-dark-700 rounded-full overflow-hidden mb-1">
                                    <div className="h-full bg-violet-500" style={{width: `${Math.min(100, (streak / badgeDef.days) * 100)}%`}}></div>
                                </div>
                                <span className="text-[9px] text-gray-400 dark:text-gray-500">{streak}/{badgeDef.days}</span>
                            </div>
                        ) : (
                            <span className="text-[9px] text-green-600 dark:text-green-400 font-bold">اضغط للتفاصيل</span>
                        )}
                    </div>
                );
            })}
        </div>
      </div>

    </div>
  );
};
