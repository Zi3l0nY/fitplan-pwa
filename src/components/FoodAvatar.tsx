import React, { useState } from 'react';
import { RecipeGroup } from '../types';

interface FoodAvatarProps {
  src?: string;
  alt: string;
  group?: RecipeGroup;
  sizeClass?: string;
}

const GROUP_PALETTE: Record<RecipeGroup, { bg: string; emoji: string }> = {
  jajeczne: { bg: 'from-amber-100 to-orange-100', emoji: '🍳' },
  miesne: { bg: 'from-orange-100 to-rose-100', emoji: '🍗' },
  makarony_ryz: { bg: 'from-yellow-100 to-amber-100', emoji: '🍝' },
  kanapki_tortille: { bg: 'from-emerald-100 to-lime-100', emoji: '🌯' },
  slodkie: { bg: 'from-pink-100 to-rose-100', emoji: '🍓' },
  salatki: { bg: 'from-green-100 to-emerald-100', emoji: '🥗' },
  gotowce: { bg: 'from-sky-100 to-indigo-100', emoji: '🥤' },
  niespodzianki: { bg: 'from-purple-100 to-amber-100', emoji: '🍫' },
  inne: { bg: 'from-stone-100 to-amber-50', emoji: '🍽️' }
};

export const FoodAvatar: React.FC<FoodAvatarProps> = ({
  src,
  alt,
  group = 'inne',
  sizeClass = 'w-[76px] h-[76px]'
}) => {
  const [failed, setFailed] = useState(false);
  const style = GROUP_PALETTE[group] ?? GROUP_PALETTE.inne;

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-2xl bg-gradient-to-br ${style.bg} border border-[#E7E2D6] flex items-center justify-center text-3xl select-none`}
        aria-label={alt}
      >
        {style.emoji}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 rounded-2xl object-cover bg-[#EAE6DC] border border-[#EAE6DC]`}
    />
  );
};
