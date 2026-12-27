import { SupplierAccountForm } from '@/components/supplies/supplier-account-form';
import { SupplierSignOut } from '@/components/supplies/supplier-sign-out';

export default function SupplierPage() {
  return <main dir="rtl" className="mx-auto max-w-3xl space-y-6 px-4 py-8">
    <div className="flex items-center justify-between"><h1 className="text-3xl font-bold">حساب المورد</h1>
      <SupplierSignOut />
    </div>
    <SupplierAccountForm editing />
  </main>;
}
