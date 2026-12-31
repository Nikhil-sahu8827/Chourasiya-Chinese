import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { menuApi } from '../api/menuApi';
import { useRestaurantStatus } from '../context/RestaurantStatusContext';
import { MenuCard } from '../components/MenuCard';
import { ActiveOffersSection } from '../components/ActiveOffersSection';
import { FiArrowRight, FiClock, FiMapPin, FiTruck, FiShield, FiHeart, FiPhone } from 'react-icons/fi';

export const Home = () => {
  const { status } = useRestaurantStatus();
  const [categories, setCategories] = useState([]);
  const [featuredItems, setFeaturedItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        const [catsRes, itemsRes] = await Promise.all([
          menuApi.getCategories(),
          menuApi.getMenu(),
        ]);
        setCategories(Array.isArray(catsRes.data) ? catsRes.data : []);
        // Pick first 6 items as featured
        setFeaturedItems(Array.isArray(itemsRes.data) ? itemsRes.data.slice(0, 6) : []);
      } catch (err) {
        console.error('Failed to load home page data:', err);
      } finally {
        setLoading(false);
      }
    };
    loadHomeData();
  }, []);

  return (
    <div className="space-y-12 sm:space-y-16 pb-16 sm:pb-20">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50/70 to-white pt-5 pb-9 sm:pt-10 sm:pb-14 lg:pt-16 lg:pb-20 border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-7 sm:gap-10 lg:gap-12 items-center">
            
            {/* Left Content */}
            <div className="space-y-4 sm:space-y-5 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 bg-brand-100/90 text-brand-900 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold tracking-tight whitespace-nowrap mx-auto lg:mx-0">
                <span>✨ Authentic Kitchen</span>
                <span className="text-brand-400">•</span>
                <span>COD Only</span>
              </div>

              <h1 className="hero-heading mx-auto lg:mx-0 max-w-[15ch] sm:max-w-[19ch] lg:max-w-none">
                Royal Flavors Delivered Fresh to Your Doorstep.
              </h1>

              <p className="body-text mx-auto lg:mx-0 max-w-[36ch] sm:max-w-[52ch] lg:max-w-[56ch]">
                Handcrafted biryanis, slow-simmered curries, and clay tandoor delicacies delivered fresh to your doorstep.
              </p>

              {/* Status & CTA Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-2.5 sm:gap-4 pt-1">
                <Link
                  to="/menu"
                  className="btn-touch w-full sm:w-auto bg-brand-600 hover:bg-brand-700 active:scale-95 text-white font-extrabold px-4 sm:px-7 py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl shadow-lg shadow-brand-500/25 transition gap-1.5 sm:gap-2 text-sm sm:text-base whitespace-nowrap"
                >
                  <span>Order Now</span>
                  <FiArrowRight className="text-base sm:text-lg shrink-0" />
                </Link>
              </div>

              {/* Timing & Payment Micro Chips */}
              <div className="pt-1 flex flex-wrap items-center justify-center lg:justify-start gap-2 text-xs font-semibold text-gray-600">
                <div className="inline-flex items-center gap-1.5 bg-white border border-gray-200/80 px-3 py-1.5 rounded-full whitespace-nowrap shadow-sm">
                  <FiClock className="text-brand-600 text-xs shrink-0" />
                  <span>11:00 AM – 11:30 PM</span>
                </div>
                <div className="inline-flex items-center gap-1.5 bg-white border border-gray-200/80 px-3 py-1.5 rounded-full whitespace-nowrap shadow-sm">
                  <FiShield className="text-emerald-600 text-xs shrink-0" />
                  <span>Cash on Delivery</span>
                </div>
              </div>

              {/* Call Us Contact Card */}
              <div className="pt-1 flex justify-center lg:justify-start">
                <div className="inline-flex items-center gap-3 bg-gray-900 text-white px-4 py-2.5 rounded-2xl border border-amber-500/40 shadow-md">
                  <div className="w-9 h-9 rounded-xl bg-brand-600/20 border border-brand-500/40 text-amber-400 flex items-center justify-center shrink-0">
                    <FiPhone className="text-base" />
                  </div>
                  <div className="text-left">
                    <span className="block text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                      Call Us
                    </span>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs sm:text-sm font-black tracking-wide">
                      <a href="tel:6392496689" className="hover:text-amber-300 transition">
                        6392496689
                      </a>
                      <span className="text-gray-600">•</span>
                      <a href="tel:7307925791" className="hover:text-amber-300 transition">
                        7307925791
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Hero Logo Showcase */}
            <div className="relative">
              <div className="relative mx-auto max-w-md">
                <div className="relative rounded-3xl overflow-hidden shadow-2xl border-4 border-white aspect-square bg-[#111827]">
                  <img
                    src="/images/restaurant-logo.jpg"
                    alt={status?.restaurantName || 'Chourasiya Chinese'}
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Active Offers & Free Delivery */}
      <ActiveOffersSection />

      {/* Categories Bar */}
      <section className="page-container !py-0">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6 sm:mb-8">
          <div>
            <h2 className="section-heading">Explore Our Menu</h2>
            <p className="body-text mt-1">Authentic culinary specialties prepared fresh to order</p>
          </div>
          <Link
            to="/menu"
            className="text-brand-600 hover:text-brand-700 font-bold label-text inline-flex items-center space-x-1 shrink-0 self-start sm:self-auto"
          >
            <span>View Full Menu</span>
            <FiArrowRight />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/menu?category=${cat.id}`}
              className="group p-4 sm:p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:border-brand-500 hover:shadow-md transition text-center space-y-2"
            >
              <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center text-2xl group-hover:scale-110 group-hover:bg-brand-500 group-hover:text-white transition duration-300">
                🍽️
              </div>
              <h3 className="text-sm sm:text-base font-bold text-gray-900 group-hover:text-brand-600 transition break-words leading-snug">
                {cat.categoryName}
              </h3>
              <p className="label-text text-gray-400">
                {cat.itemCount ? `${cat.itemCount} items` : 'Specials'}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Items Grid */}
      <section className="page-container !py-0">
        <div className="flex items-center justify-between mb-6 sm:mb-8">
          <div>
            <h2 className="section-heading">Customer Favorites</h2>
            <p className="body-text mt-1">Most loved dishes ordered daily by our patrons</p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm animate-pulse space-y-4">
                <div className="aspect-[16/10] bg-gray-200 rounded-xl"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {featuredItems.map((item) => (
              <MenuCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* Why Choose Us & Operational Guarantees */}
      <section className="page-container !py-0">
        <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-3xl p-6 sm:p-10 lg:p-12 text-white shadow-xl">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10 space-y-2">
            <span className="label-text text-amber-400 uppercase tracking-widest block">Built For Real Restaurant Ops</span>
            <h2 className="section-heading !text-white">Seamless Dining & Delivery Experience</h2>
            <p className="body-text !text-gray-300 mx-auto">Engineered with robust business rules, cash on delivery convenience, and WhatsApp integration.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
            <div className="bg-gray-800/80 p-5 sm:p-6 rounded-2xl border border-gray-700 space-y-2.5">
              <span className="text-3xl block">💵</span>
              <h3 className="card-heading !text-white">100% Cash on Delivery</h3>
              <p className="body-text !text-gray-300">
                Pay safely in cash when your hot food arrives at your door. No online payment gateway hassles or failed bank charges.
              </p>
            </div>

            <div className="bg-gray-800/80 p-5 sm:p-6 rounded-2xl border border-gray-700 space-y-2.5">
              <span className="text-3xl block">🛵</span>
              <h3 className="card-heading !text-white">Dedicated Delivery Riders</h3>
              <p className="body-text !text-gray-300">
                As soon as the chef accepts your order, a delivery partner is assigned and you get direct call contact details.
              </p>
            </div>

            <div className="bg-gray-800/80 p-5 sm:p-6 rounded-2xl border border-gray-700 space-y-2.5">
              <span className="text-3xl block">⏰</span>
              <h3 className="card-heading !text-white">Live Kitchen Timings</h3>
              <p className="body-text !text-gray-300">
                Automatic opening and closing schedules guarantee orders are only accepted when the kitchen is operating and fresh.
              </p>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
};
