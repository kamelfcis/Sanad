'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function TechnicianPhoto({ src, name, size = 'small' }: {
  src?: string | null;
  name?: string | null;
  size?: 'small' | 'large';
}) {
  const label = name || 'الصنايعي';
  const initials = label.split(' ').map(part => part[0]).join('').slice(0, 2);
  const avatar = <Avatar className={size === 'large' ? 'h-24 w-24' : 'h-14 w-14'}>
    <AvatarImage src={src ?? undefined} alt={label} className="object-cover" />
    <AvatarFallback className="bg-primary/10 text-primary">{initials}</AvatarFallback>
  </Avatar>;
  if (!src) return avatar;
  return <Dialog>
    <DialogTrigger asChild>
      <button type="button" className="rounded-full focus-visible:outline-2 focus-visible:outline-primary" aria-label={'عرض صورة ' + label}>
        {avatar}
      </button>
    </DialogTrigger>
    <DialogContent dir="rtl" className="max-w-xl">
      <DialogTitle>صورة {label}</DialogTitle>
      <DialogDescription className="sr-only">عرض صورة الملف الشخصي بحجم أكبر</DialogDescription>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={'صورة ' + label} className="max-h-[70vh] w-full rounded-lg object-contain" />
    </DialogContent>
  </Dialog>;
}
