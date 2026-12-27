import { SupplierAccountForm } from '@/components/supplies/supplier-account-form';
import { RegisterTopBar } from '@/components/auth/register-role-chrome';

export default function RegisterSupplierPage() {
  return <div dir="rtl" className="min-h-screen bg-background">
    <RegisterTopBar />
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <h1 className="text-3xl font-bold">التسجيل كمورد</h1>
      <SupplierAccountForm />
    </main>
  </div>;
}
