import { Phone, MessageSquare, ShieldCheck, Calendar, IndianRupee, ArrowRight } from 'lucide-react';
import { TranslationDict } from '../i18n';
import { UserRole } from '../types';
import { formatLocalYyyyMmDd, formatReadableDate, formatWage } from '../utils/dates';

interface LandingViewProps {
  t: TranslationDict;
  onOpenAuth: (role: UserRole) => void;
}

export function LandingView({ t, onOpenAuth }: LandingViewProps) {
  const sampleJobs = [
    {
      id: 'sample-1',
      title: 'Kirana Store Loading & Shelf Helper',
      shopName: 'Mahalaxmi Provision Store',
      category: t.categories.shop_helper,
      wage: 750,
      wageType: t.wageTypes.daily,
      schedule: t.schedules.today,
      date: formatReadableDate(formatLocalYyyyMmDd(0)),
      shift: '9:00 AM – 6:30 PM',
      location: 'Lajpat Nagar, New Delhi',
      workersNeeded: 2,
      showPhone: true,
    },
    {
      id: 'sample-2',
      title: 'Festival Gift Box Packing Staff (1-Day)',
      shopName: 'Anand Sweets & Dryfruits',
      category: t.categories.festival_staff,
      wage: 1100,
      wageType: t.wageTypes.festival,
      schedule: t.schedules.day_after,
      date: formatReadableDate(formatLocalYyyyMmDd(2)),
      shift: '8:00 AM – 8:00 PM',
      location: 'Johari Bazaar, Jaipur',
      workersNeeded: 4,
      showPhone: true,
    },
    {
      id: 'sample-3',
      title: 'Evening Parcel Delivery & Sorting',
      shopName: 'Metro Stationery Hub',
      category: t.categories.delivery,
      wage: 140,
      wageType: t.wageTypes.hourly,
      schedule: t.schedules.tomorrow,
      date: formatReadableDate(formatLocalYyyyMmDd(1)),
      shift: '4:00 PM – 9:00 PM (5 hrs)',
      location: 'Andheri West, Mumbai',
      workersNeeded: 1,
      showPhone: false,
    },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-16">
      {/* Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-2xl p-6 sm:p-10">
          <div>
            <p className="text-xs font-medium text-teal-800 mb-3">
              {t.brand} · {t.schedules.today} · {t.schedules.tomorrow} · {t.schedules.specific_date}
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance]">
              {t.heroTitle}
            </h1>
            <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
              {t.heroSubtitle}
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('worker')}
              className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t.iNeedWorkBtn}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('shopper')}
              className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t.iOfferWorkBtn}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px] sm:min-h-[360px]">
          <img
            src="/src/assets/images/hero_local_market_1796883762618.jpg"
            alt="Local market shopkeeper and helper working together"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
        </div>
      </section>

      {/* Two-Way Roles Section */}
      <section id="roles" className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
            <img
              src="/src/assets/images/role_daily_worker_1796883762897.jpg"
              alt="Daily city worker ready for local jobs"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{t.roleWorkerLabel}</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.roleWorkerDesc}</p>
            </div>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => onOpenAuth('worker')}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>{t.iNeedWorkBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
            <img
              src="/src/assets/images/role_shopper_owner_1796883764310.jpg"
              alt="Local shopkeeper managing daily store operations"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{t.roleShopperLabel}</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.roleShopperDesc}</p>
            </div>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => onOpenAuth('shopper')}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>{t.iOfferWorkBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Sample Live-Style Preview */}
      <section id="sample-board" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{t.navWorkBoard}</h2>
            <p className="text-sm text-slate-600 mt-1">{t.samplePreviewNote}</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenAuth('worker')}
            className="min-h-[44px] self-start sm:self-auto px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {t.signInToConnect}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {sampleJobs.map((job) => (
            <article
              key={job.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{job.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{job.schedule}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{job.date}</span>
                </div>

                <h3 className="mt-2.5 text-lg font-bold text-slate-900 leading-snug">
                  {job.title}
                </h3>
                <p className="mt-1 text-sm font-medium text-slate-700">{job.shopName}</p>
                <p className="mt-1 text-xs text-slate-500">{job.location}</p>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-1.5">
                    <IndianRupee className="w-4 h-4 text-teal-700 self-center" />
                    <span className="text-2xl font-bold text-slate-900 font-mono-num">
                      {formatWage(job.wage).replace('₹', '')}
                    </span>
                    <span className="text-xs font-medium text-slate-600">
                      / {job.wageType}
                    </span>
                  </div>
                  <span className="text-xs text-slate-600 font-mono-num">
                    {job.workersNeeded} {t.workersNeededLabel}
                  </span>
                </div>

                <div className="mt-2 text-xs text-slate-600 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{job.shift}</span>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                {job.showPhone ? (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('worker')}
                    className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{t.callShopper}</span>
                  </button>
                ) : (
                  <span className="text-xs text-slate-500 flex-1">{t.phoneHiddenNote}</span>
                )}
                <button
                  type="button"
                  onClick={() => onOpenAuth('worker')}
                  className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{t.chatNow}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* How It Works & Safety */}
      <section id="how-it-works" className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <h2 className="text-2xl font-bold text-slate-900">{t.howItWorksTitle}</h2>
          <div className="mt-6 divide-y divide-slate-100">
            <div className="py-4 first:pt-0">
              <h3 className="text-base font-semibold text-slate-900">{t.step1Title}</h3>
              <p className="mt-1 text-sm text-slate-600">{t.step1Desc}</p>
            </div>
            <div className="py-4">
              <h3 className="text-base font-semibold text-slate-900">{t.step2Title}</h3>
              <p className="mt-1 text-sm text-slate-600">{t.step2Desc}</p>
            </div>
            <div className="py-4 last:pb-0">
              <h3 className="text-base font-semibold text-slate-900">{t.step3Title}</h3>
              <p className="mt-1 text-sm text-slate-600">{t.step3Desc}</p>
            </div>
          </div>
        </div>

        <div id="safety" className="lg:col-span-5 bg-slate-900 text-slate-100 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 text-teal-400 mb-3">
              <ShieldCheck className="w-5 h-5 shrink-0" />
              <span className="text-xs font-semibold tracking-wide">{t.brand}</span>
            </div>
            <h2 className="text-2xl font-bold text-white">{t.safetyTitle}</h2>
            <ul className="mt-5 space-y-3 text-sm text-slate-300">
              {t.safetyPoints.map((pt, idx) => (
                <li key={idx} className="leading-relaxed">
                  {idx + 1}. {pt}
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            onClick={() => onOpenAuth('worker')}
            className="mt-6 min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-xl transition-colors"
          >
            <span>{t.signIn}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </main>
  );
}
