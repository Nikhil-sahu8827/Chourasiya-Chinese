import React from 'react';
import { Link } from 'react-router-dom';
import { useRestaurantStatus } from '../context/RestaurantStatusContext';
import { FiMapPin, FiClock } from 'react-icons/fi';

export const Footer = () => {
  const { status } = useRestaurantStatus();

  return (
    <footer className="bg-gray-900 text-gray-300 pt-12 sm:pt-16 pb-10 sm:pb-12 border-t border-gray-800">
      <div className="page-container !py-0">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          
          {/* Brand Info */}
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <img
                src="/images/restaurant-logo.jpg"
                alt={status?.restaurantName || 'Chourasiya Chinese'}
                className="w-12 h-12 rounded-full object-cover border-2 border-amber-500/50 shadow-md shrink-0"
              />
              <span className="card-heading !text-white break-words">
                {status?.restaurantName || 'Chourasiya Chinese 🍜'}
              </span>
            </div>
            <p className="body-text !text-sm !text-gray-400">
              Serving royal culinary recipes crafted with hand-picked ground spices, authentic clay tandoor cooking, and slow dum preparations.
            </p>
            <div className="inline-block bg-gray-800 border border-gray-700 px-3 py-1.5 rounded-lg label-text text-amber-400">
              💵 Payment: Cash on Delivery (COD) Only
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white text-sm font-bold uppercase tracking-wider mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="hover:text-brand-400 transition">Home</Link>
              </li>
              <li>
                <Link to="/menu" className="hover:text-brand-400 transition">Full Menu</Link>
              </li>
              <li>
                <Link to="/my-orders" className="hover:text-brand-400 transition">Track Orders</Link>
              </li>
            </ul>
          </div>

          {/* Hours & Location */}
          <div className="space-y-3">
            <h4 className="text-white text-sm font-bold uppercase tracking-wider mb-4">Location & Hours</h4>
            <div className="flex items-start space-x-2 text-sm text-gray-400">
              <FiMapPin className="text-brand-500 text-lg mt-0.5 shrink-0" />
              <span>{status?.restaurantAddress || '88 Gourmet Boulevard, Indiranagar, Bengaluru'}</span>
            </div>
            <div className="flex items-start space-x-2 text-sm text-gray-400">
              <FiClock className="text-brand-500 text-lg mt-0.5 shrink-0" />
              <div>
                <span className="block font-medium text-gray-300">Daily Operations:</span>
                <span className="text-xs text-gray-400">11:00 AM – 11:30 PM (Asia/Kolkata)</span>
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="space-y-4">
            <h4 className="text-white text-sm font-bold uppercase tracking-wider mb-4">Direct Contact</h4>
            <p className="text-xs text-gray-400">
              Have queries or special dietary requests? Reach out to our kitchen team during operating hours.
            </p>
          </div>

        </div>

        <div className="mt-10 sm:mt-12 pt-6 sm:pt-8 border-t border-gray-800 flex flex-col sm:flex-row items-center justify-between label-text text-gray-500 text-center sm:text-left gap-3">
          <p>© {new Date().getFullYear()} {status?.restaurantName || 'Chourasiya Chinese 🍜'}. All rights reserved.</p>
          <div className="flex items-center space-x-3 sm:space-x-4">
            <span>Powered by Spring Boot & React</span>
            <span>•</span>
            <span>Neon PostgreSQL</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
