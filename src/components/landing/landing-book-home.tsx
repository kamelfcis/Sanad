import Link from 'next/link';
import { LandingSupplies } from '@/components/landing/landing-supplies';
import { ExplainerVideo } from '@/components/shared/explainer-video';
import { LandingHeroServer } from '@/components/landing/landing-hero-server';
import { HowItWorksSection } from '@/components/landing/how-it-works';
import { LandingTestimonialsSection } from '@/components/landing/landing-testimonials';
import { FAQSection } from '@/components/landing/faq';
import { ContactSection } from '@/components/landing/contact-section';
import { CTASection } from '@/components/landing/cta';

function LandingBrowseServicesStrip() {
  return (
    <section
      className="border-y border-border/50 bg-muted/30 px-4 py-7 md:px-6 lg:px-8"
      dir="rtl"
      aria-label="تصفح الخدمات"
    >
      <div className="mx-auto max-w-6xl text-center">
        <Link
          href="/services"
          className="text-sm font-semibold text-text-muted transition-colors hover:text-primary"
        >
          تصفّح الحِرف والخدمات
        </Link>
      </div>
    </section>
  );
}

export function LandingBookHome() {
  return (
    <>
      <LandingHeroServer />
      <LandingSupplies />
      <HowItWorksSection />
      <ExplainerVideo audience="customer" />
      <LandingBrowseServicesStrip />
      <section id="providers" dir="rtl" className="scroll-mt-24 px-4 py-12 text-center">
        <h2 className="text-2xl font-bold">الفنيون والمقاولون والموردون</h2>
        <p className="mt-2 text-text-secondary">تصفح مقدمي الخدمة واختار الأقرب ليك.</p>
        <Link href="/nearby" className="mt-4 inline-block rounded-xl bg-primary px-5 py-3 text-white">تصفح مقدمي الخدمة</Link>
      </section>
      <CTASection />
      <LandingTestimonialsSection />
      <FAQSection />
      <ContactSection />
    </>
  );
}
