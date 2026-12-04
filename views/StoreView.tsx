import React from 'react';
import { PRODUCTS } from '../constants';
import { ShoppingCart, Heart } from 'lucide-react';

export const StoreView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900">متجر الأكاديمية 🛍️</h2>
        <div className="bg-indigo-100 text-indigo-600 px-3 py-1 rounded-full text-xs font-bold">
          رصيدك: 1450 نقطة
        </div>
      </div>

      {/* Categories */}
      <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
        {['الكل', 'ملابس', 'أدوات', 'اكسسوارات'].map((cat, idx) => (
          <button 
            key={idx}
            className={`px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              idx === 0 ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200' : 'bg-white text-gray-500 border border-gray-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 gap-4">
        {PRODUCTS.map((product) => (
          <div key={product.id} className="bg-white p-3 rounded-2xl shadow-sm border border-gray-100 group">
            <div className="relative mb-3 aspect-square overflow-hidden rounded-xl bg-gray-100">
              <img 
                src={product.image} 
                alt={product.name} 
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
              <button className="absolute top-2 right-2 bg-white/80 p-1.5 rounded-full text-gray-400 hover:text-red-500 transition-colors backdrop-blur-sm">
                <Heart size={14} />
              </button>
            </div>
            <div>
              <h3 className="font-bold text-gray-800 text-sm line-clamp-1 mb-1">{product.name}</h3>
              <p className="text-xs text-gray-400 mb-3">{product.category}</p>
              <div className="flex items-center justify-between">
                <span className="font-bold text-indigo-600 text-lg">{product.price} <span className="text-xs font-normal">ج.م</span></span>
                <button className="bg-indigo-600 text-white p-2 rounded-lg hover:bg-indigo-700 transition shadow-sm shadow-indigo-200">
                  <ShoppingCart size={16} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};