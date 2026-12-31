import { useState } from 'react';
import {
  Apple,
  BatteryCharging,
  Box,
  Coffee,
  Droplets,
  Flame,
  Flower2,
  GlassWater,
  Headphones,
  HeartPulse,
  Milk,
  Package,
  Pill,
  Pizza,
  Sandwich,
  Sparkles,
  Sun,
  UtensilsCrossed,
  Wheat,
  Wine,
} from 'lucide-react';
import { ArtMotif } from '../types';

interface ProductVisualProps {
  image?: string;
  alt: string;
  motif: ArtMotif;
  tone: string;
  ink: string;
  label?: string;
  compact?: boolean;
  className?: string;
}

function renderMotifIcon(motif: ArtMotif, className: string) {
  switch (motif) {
    case 'apple':
      return <Apple className={className} strokeWidth={1.5} />;
    case 'milk':
      return <Milk className={className} strokeWidth={1.5} />;
    case 'bread':
    case 'rice':
      return <Wheat className={className} strokeWidth={1.5} />;
    case 'coffee':
      return <Coffee className={className} strokeWidth={1.5} />;
    case 'water':
      return <GlassWater className={className} strokeWidth={1.5} />;
    case 'juice':
      return <Droplets className={className} strokeWidth={1.5} />;
    case 'soda':
    case 'wine':
      return <Wine className={className} strokeWidth={1.5} />;
    case 'burger':
      return <Sandwich className={className} strokeWidth={1.5} />;
    case 'pizza':
      return <Pizza className={className} strokeWidth={1.5} />;
    case 'fish':
    case 'salad':
      return <UtensilsCrossed className={className} strokeWidth={1.5} />;
    case 'pill':
      return <Pill className={className} strokeWidth={1.5} />;
    case 'heart':
      return <HeartPulse className={className} strokeWidth={1.5} />;
    case 'sun':
      return <Sun className={className} strokeWidth={1.5} />;
    case 'headphones':
      return <Headphones className={className} strokeWidth={1.5} />;
    case 'battery':
      return <BatteryCharging className={className} strokeWidth={1.5} />;
    case 'flower':
      return <Flower2 className={className} strokeWidth={1.5} />;
    case 'oil':
      return <Flame className={className} strokeWidth={1.5} />;
    case 'soap':
      return <Sparkles className={className} strokeWidth={1.5} />;
    case 'box':
      return <Box className={className} strokeWidth={1.5} />;
    default:
      return <Package className={className} strokeWidth={1.5} />;
  }
}

export default function ProductVisual({
  image,
  alt,
  motif,
  tone,
  ink,
  label,
  compact = false,
  className = '',
}: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (image && !imgFailed) {
    return (
      <img
        src={image}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center relative select-none overflow-hidden ${className}`}
      style={{ backgroundColor: tone }}
    >
      <div
        className="rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-105"
        style={{
          width: compact ? '40px' : '84px',
          height: compact ? '40px' : '84px',
          backgroundColor: 'rgba(255,255,255,0.72)',
          color: ink,
        }}
      >
        {renderMotifIcon(motif, compact ? 'w-5 h-5' : 'w-10 h-10')}
      </div>
      {!compact && label && (
        <span
          className="mt-4 text-xs font-medium tracking-wide"
          style={{ color: ink, opacity: 0.82 }}
        >
          {label}
        </span>
      )}
    </div>
  );
}
