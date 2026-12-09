import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('تسجيل فني أو مقاول', undefined, '/auth/register-technician');

export default function ProviderRegistrationLayout({ children }: { children: React.ReactNode }) {
  return children;
}
