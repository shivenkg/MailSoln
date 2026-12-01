import { useEffect, useState } from 'react';
import { UserGender } from '../types';
import { buildMailboxAvatar, inferGenderFromName } from '../utils/userAvatar';

interface AvatarProps {
  name: string;
  src?: string;
  gender?: UserGender;
  titleText?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
};

export function Avatar({
  name,
  src,
  gender,
  titleText,
  size = 'md',
  className = '',
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src, name, gender]);

  const effectiveGender = inferGenderFromName(name, gender);
  const isCustomUploadedRaster =
    Boolean(src) &&
    !imgError &&
    (src!.startsWith('data:image/png') ||
      src!.startsWith('data:image/jpeg') ||
      src!.startsWith('data:image/webp'));

  // Always generate avatar according to mailbox name & gender unless a custom raster image was uploaded
  const resolvedSrc = isCustomUploadedRaster
    ? src!
    : buildMailboxAvatar(name, effectiveGender);

  const resolvedTooltip = [name, titleText, effectiveGender].filter(Boolean).join(' · ');

  return (
    <img
      src={resolvedSrc}
      alt={resolvedTooltip}
      title={resolvedTooltip}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${SIZE_CLASSES[size]} rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 ${className}`}
    />
  );
}
