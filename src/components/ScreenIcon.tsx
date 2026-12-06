import {
  BarChart3,
  BookOpen,
  Calculator,
  Dna,
  FlaskConical,
  Globe,
  Leaf,
  Scale,
  Store,
  Zap,
} from 'lucide-react';
import { SubjectItem } from '../types';

export function SubjectGlyph({
  icon,
  className = 'w-5 h-5',
}: {
  icon: SubjectItem['icon'];
  className?: string;
}) {
  switch (icon) {
    case 'calculate':
      return <Calculator className={className} aria-hidden="true" />;
    case 'menu_book':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'biotech':
      return <Dna className={className} aria-hidden="true" />;
    case 'science':
      return <FlaskConical className={className} aria-hidden="true" />;
    case 'bolt':
      return <Zap className={className} aria-hidden="true" />;
    case 'analytics':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'public':
      return <Globe className={className} aria-hidden="true" />;
    case 'storefront':
      return <Store className={className} aria-hidden="true" />;
    case 'gavel':
      return <Scale className={className} aria-hidden="true" />;
    case 'eco':
      return <Leaf className={className} aria-hidden="true" />;
  }
}
