'use client';

import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils/cn';
import { useAuthStore } from '@/store/auth-store';
import { NavLink } from '@/components/layout/nav-link';
import { MegaMenu } from '@/components/layout/mega-menu';
import { MobileMenu } from '@/components/layout/mobile-menu';
import { useDashboardLocale } from '@/lib/i18n/dashboard-locale';
import { LanguageControl } from '@/components/layout/language-control';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { UserNav } from '@/components/shared/user-nav';
import { Button } from '@/components/ui/button';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { Wrench, Star, Menu } from 'lucide-react';

const navItems = [
  { label: 'الرئيسية', en: 'Home', href: '/', hasMega: false },
  { label: 'الخدمات', en: 'Services', href: '/services', hasMega: true },
  { label: 'كيف يعمل', en: 'How it works', href: '#how-it-works', hasMega: false },
  { label: 'الفنيين', en: 'Providers', href: '/technician', hasMega: false },
  { label: 'التقييمات', en: 'Reviews', href: '#reviews', hasMega: false },
  { label: 'الأسئلة الشائعة', en: 'FAQ', href: '#faq', hasMega: false },
  { label: 'تواصل معنا', en: 'Contact us', href: '#contact', hasMega: false },
];

function subscribeToHash(onStoreChange: () => void) {
  window.addEventListener('hashchange', onStoreChange);
  return () => window.removeEventListener('hashchange', onStoreChange);
}

function getHashSnapshot() {
  return window.location.hash;
}

function getServerHashSnapshot() {
  return '';
}

export function Navbar({ overHero = false }: { overHero?: boolean }) {
  const { locale, setLocale, dir } = useDashboardLocale();
  const en = locale === 'en';
  const pathname = usePathname();
  const { profile } = useAuthStore();
  const [scrolled, setScrolled] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hash = useSyncExternalStore(subscribeToHash, getHashSnapshot, getServerHashSnapshot);
  const megaTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleMegaEnter = () => {
    if (megaTimeoutRef.current) clearTimeout(megaTimeoutRef.current);
    setMegaMenuOpen(true);
  };

  const handleMegaLeave = () => {
    megaTimeoutRef.current = setTimeout(() => setMegaMenuOpen(false), 120);
  };

  const isActive = (href: string) => {
    if (href.startsWith('#')) return hash === href;
    if (href === '/services') {
      return pathname === '/services' || pathname.startsWith('/services/');
    }
    return pathname === href;
  };

  const bookHref = pathname === '/' ? '/auth/role-selection' : profile ? '/customer/bookings/new' : '/auth/register';
  const lightOnHero = overHero && !scrolled;

  return (
    <>
      <header
        lang={locale} dir={dir}
        ref={headerRef}
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-all duration-300',
          scrolled
            ? 'border-b border-border bg-background/80 shadow-sm backdrop-blur-xl'
            : 'bg-transparent',
        )}
      >
        <div
          className={cn(
            'mx-auto grid w-full max-w-[1400px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 px-4 transition-all duration-300 sm:gap-x-4 md:px-6 lg:px-8',
            'h-16 md:h-[72px] lg:h-20',
          )}
        >
          {/* Logo — start column (right in RTL) */}
          <Link
            href="/"
            aria-label="سند — الصفحة الرئيسية"
            className="group flex shrink-0 items-center gap-2 transition-transform duration-200 hover:scale-[1.03] sm:gap-2.5"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent shadow-sm transition-shadow duration-200 group-hover:shadow-md group-hover:shadow-primary/20 lg:h-10 lg:w-10">
              <Wrench className="h-[18px] w-[18px] text-primary-foreground lg:h-5 lg:w-5" />
            </div>
            <div className="hidden min-w-0 flex-col leading-tight xs:flex">
              <span
                className={cn(
                  'truncate text-lg font-bold -mb-0.5 lg:text-xl',
                  lightOnHero ? 'text-white' : 'text-text-primary',
                )}
              >
                سند
              </span>
              <span
                className={cn(
                  'text-[9px] font-bold tracking-[0.25em] lg:text-[10px]',
                  lightOnHero ? 'text-white/70' : 'text-text-muted',
                )}
              >
                SANAD
              </span>
            </div>
          </Link>

          {/* Desktop navigation — center column, xl+ only */}
          <nav
            aria-label={en ? 'Main navigation' : 'التنقل الرئيسي'}
            className="hidden min-w-0 items-center justify-center px-1 xl:flex xl:px-3"
          >
            <div className="flex max-w-full items-center justify-center gap-x-2 2xl:gap-x-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {navItems.map((item) => (
                <div
                  key={item.href}
                  className={cn('shrink-0', item.hasMega && 'relative')}
                  onMouseEnter={item.hasMega ? handleMegaEnter : undefined}
                  onMouseLeave={item.hasMega ? handleMegaLeave : undefined}
                >
                  <NavLink
                    href={item.href}
                    isActive={isActive(item.href)}
                    className={lightOnHero && !isActive(item.href) ? 'text-white/85 hover:text-white' : undefined}
                  >
                    {en ? item.en : item.label}
                  </NavLink>
                  {item.hasMega && (
                    <div onMouseEnter={handleMegaEnter} onMouseLeave={handleMegaLeave}>
                      <MegaMenu isOpen={megaMenuOpen} onClose={() => setMegaMenuOpen(false)} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </nav>

          {/* Actions — end column (left in RTL) */}
          <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-1.5 md:gap-2">
            <LanguageControl locale={locale} onChange={setLocale} />

            <div className="hidden sm:block">
              <ThemeToggle locale={locale} />
            </div>

            {profile && (
              <div className="hidden md:block">
                <NotificationBell variant="light" />
              </div>
            )}

            {profile ? (
              <div className="hidden lg:block">
                <UserNav />
              </div>
            ) : (
              <div className="hidden items-center gap-1 lg:flex xl:gap-2">
                <Link href="/auth/login">
                  <Button
                    variant="ghost"
                    className={cn(
                      'shrink-0 px-2 font-semibold xl:px-4',
                      lightOnHero
                        ? 'text-white hover:bg-white/10 hover:text-white'
                        : 'text-text-secondary hover:bg-muted hover:text-primary',
                    )}
                  >
                    <span className="hidden xl:inline">{en ? 'Sign in' : 'تسجيل الدخول'}</span>
                    <span className="xl:hidden">{en ? 'Sign in' : 'دخول'}</span>
                  </Button>
                </Link>
                <Link href="/auth/register" className="hidden xl:block">
                  <Button
                    variant="outline"
                    className={cn(
                      'shrink-0 whitespace-nowrap font-semibold',
                      lightOnHero
                        ? 'border-white/50 bg-transparent text-white hover:bg-white/10'
                        : 'border-border text-text-primary hover:bg-muted',
                    )}
                  >
                    {en ? 'Create account' : 'إنشاء حساب'}
                  </Button>
                </Link>
              </div>
            )}

            <Link href={bookHref}>
              <Button className="relative h-9 shrink-0 overflow-hidden bg-gradient-to-br from-primary to-accent px-3 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-primary/20 active:scale-[0.97] sm:px-4 md:h-10 md:px-5">
                <span className="whitespace-nowrap">{pathname === '/' ? (en ? 'Join Sanad' : 'انضم لسند') : (en ? 'Book a service' : 'احجز خدمة')}</span>
              </Button>
            </Link>

            <div className="hidden shrink-0 items-center gap-1.5 rounded-lg bg-muted px-3 py-1.5 2xl:flex">
              <Star className="h-3.5 w-3.5 shrink-0 fill-warning text-warning" />
              <span className="whitespace-nowrap text-xs font-bold text-text-secondary">
                4.9
                <span className="font-medium text-text-muted"> (2k+)</span>
              </span>
            </div>

            <button
              type="button"
              aria-label={en ? 'Open menu' : 'فتح القائمة'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-all duration-200 xl:hidden',
                lightOnHero
                  ? 'text-white hover:bg-white/10'
                  : 'text-text-secondary hover:bg-muted hover:text-text-primary',
              )}
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      </header>

      <MobileMenu isOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
    </>
  );
}
