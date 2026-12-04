
import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

interface Option {
  value: string | number;
  label: string;
}

interface CustomSelectProps {
  value: string | number;
  onChange: (value: string) => void; 
  options: Option[];
  placeholder?: string;
  className?: string;
  icon?: any; 
}

export const CustomSelect: React.FC<CustomSelectProps> = ({ 
  value, 
  onChange, 
  options, 
  placeholder = 'اختر...', 
  className = '',
  icon: Icon
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const selectedOption = options.find(opt => opt.value === value);

  const handleSelect = (optionValue: string | number) => {
    onChange(String(optionValue));
    setIsOpen(false);
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full p-2.5 rounded-xl border text-sm flex items-center justify-between transition-all duration-200 
          bg-white dark:bg-dark-800 dark:text-gray-200
          ${isOpen ? 'border-indigo-500 ring-2 ring-indigo-100 dark:ring-indigo-900' : 'border-gray-200 dark:border-dark-600 hover:border-gray-300 dark:hover:border-gray-500'}
        `}
      >
        <div className="flex items-center gap-2 truncate">
          {Icon && <Icon size={16} className="text-indigo-500 dark:text-indigo-400" />}
          <span className={`truncate ${!selectedOption ? 'text-gray-400 dark:text-gray-500' : 'text-gray-700 dark:text-gray-200 font-medium'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>
        <ChevronDown 
          size={16} 
          className={`text-gray-400 dark:text-gray-500 transition-transform duration-200 ${isOpen ? 'rotate-180 text-indigo-500 dark:text-indigo-400' : ''}`} 
        />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-dark-800 border border-gray-100 dark:border-dark-600 rounded-xl shadow-xl z-[9999] max-h-60 overflow-y-auto animate-fade-in">
          <div className="p-1">
            {options.length > 0 ? (
              options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSelect(option.value)}
                  className={`w-full text-right px-3 py-2 rounded-lg text-sm flex items-center justify-between transition-colors
                    ${option.value === value ? 'bg-indigo-50 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-bold' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-700'}
                  `}
                >
                  <span className="truncate">{option.label}</span>
                  {option.value === value && <Check size={14} className="text-indigo-600 dark:text-indigo-400" />}
                </button>
              ))
            ) : (
              <div className="p-3 text-center text-gray-400 dark:text-gray-500 text-xs">لا توجد خيارات</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
