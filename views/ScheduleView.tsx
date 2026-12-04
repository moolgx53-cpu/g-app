
import React from 'react';
import { Clock, MapPin, User as UserIcon, ChevronLeft, CheckCircle2 } from 'lucide-react';
import { ClassSession, User } from '../types';
import { SCHEDULE as MOCK_SCHEDULE } from '../constants';

interface ScheduleViewProps {
    schedule?: ClassSession[];
    user?: User; // Pass user to filter schedule
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({ schedule, user }) => {
  // Fallback to mock
  const fullSchedule = schedule || MOCK_SCHEDULE;
  
  // Filter Logic:
  // 1. If user has a branch, show ONLY that branch's classes.
  // 2. Highlight classes where the user is actually enrolled (in attendees).
  const myBranchSchedule = user?.branch 
      ? fullSchedule.filter(s => s.branch === user.branch) 
      : fullSchedule;

  const uniqueDates = Array.from(new Set(myBranchSchedule.map(s => s.date)));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">جدول التمارين 📅</h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm">{user?.branch ? `جدول ${user.branch}` : 'الجدول العام للأكاديمية'}</p>
      </div>

      <div className="space-y-4">
        {uniqueDates.length > 0 ? uniqueDates.map((day) => (
          <div key={day}>
            <h3 className="font-bold text-gray-400 dark:text-gray-500 text-sm mb-3 sticky top-0 bg-gray-50 dark:bg-dark-900 py-1 z-10">{day}</h3>
            <div className="space-y-3">
              {myBranchSchedule.filter(s => s.date === day).map((session) => {
                // Check if user is enrolled
                const isEnrolled = session.attendees?.some(a => a.id === user?.id) || false;

                return (
                  <div key={session.id} className={`bg-white dark:bg-dark-800 rounded-2xl p-4 shadow-sm border flex gap-4 relative overflow-hidden ${isEnrolled ? 'border-violet-200 dark:border-violet-900/50 ring-1 ring-violet-100 dark:ring-violet-900/30' : 'border-gray-100 dark:border-dark-700'}`}>
                    <div className={`absolute left-0 top-0 bottom-0 w-1 ${isEnrolled ? 'bg-violet-600' : 'bg-gray-300 dark:bg-dark-600'}`}></div>
                    
                    {/* Time Box */}
                    <div className={`flex flex-col items-center justify-center rounded-xl px-3 min-w-[70px] ${isEnrolled ? 'bg-violet-50 dark:bg-violet-900/20' : 'bg-gray-50 dark:bg-dark-700'}`}>
                      <Clock size={16} className={`${isEnrolled ? 'text-violet-600 dark:text-violet-400' : 'text-gray-400 dark:text-gray-500'} mb-1`} />
                      <span className={`text-xs font-bold text-center text-[10px] ${isEnrolled ? 'text-violet-700 dark:text-violet-300' : 'text-gray-500 dark:text-gray-400'}`}>{session.time.split(' - ')[0]}</span>
                    </div>

                    {/* Details */}
                    <div className="flex-1">
                      <h4 className="font-bold text-gray-800 dark:text-white mb-1 text-sm">{session.title}</h4>
                      <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                        <div className="flex items-center gap-1">
                          <UserIcon size={12} />
                          <span>{session.coach}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <MapPin size={12} />
                          <span>{session.branch || 'القاعة الرئيسية'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Status Badge */}
                    {isEnrolled && (
                        <div className="absolute top-2 left-2 text-violet-600 dark:text-violet-400">
                            <CheckCircle2 size={16} />
                        </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )) : (
             <div className="text-center py-12">
                <p className="text-gray-400 dark:text-gray-500">لا يوجد جدول متاح حالياً لهذا الفرع</p>
             </div>
        )}
      </div>
    </div>
  );
};
