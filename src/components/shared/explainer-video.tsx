'use client';

import { useExplainerVideo } from '@/hooks/use-site-settings';
import { youTubeWatchUrl } from '@/lib/youtube';

export function ExplainerVideo({ audience }: { audience: 'customer' | 'provider' }) {
  const { data: videoId } = useExplainerVideo();
  if (!videoId) return null;

  const title = audience === 'provider' ? 'كيف تسجّل وتشترك في سند' : 'فيديو شرح تطبيق سند';

  return (
    <section
      className={`overflow-hidden rounded-2xl border border-border bg-card shadow-sm ${audience === 'customer' ? 'mx-4 my-10 sm:mx-auto sm:max-w-xl' : ''}`}
      dir="rtl"
    >
      <h2 className="px-5 py-4 text-base font-bold text-text-primary">{title}</h2>
      <iframe
        className="block aspect-video min-h-[200px] w-full bg-black"
        src={`https://www.youtube-nocookie.com/embed/${videoId}?playsinline=1`}
        title={title}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="encrypted-media; picture-in-picture"
        allowFullScreen
      />
      <div className="px-5 py-3">
        <a
          className="text-sm font-semibold text-primary underline underline-offset-4"
          href={youTubeWatchUrl(videoId)}
          target="_blank"
          rel="noopener noreferrer"
        >
          مشاهدة على يوتيوب
        </a>
      </div>
    </section>
  );
}
