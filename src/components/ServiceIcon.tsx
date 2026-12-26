import React from 'react';
import {
  Ambulance,
  Bike,
  Building2,
  Car,
  Compass,
  Home,
  KeyRound,
  Plane,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Wrench,
} from 'lucide-react';

export const ICON_OPTIONS = [
  { key: 'bike', label: 'Boda / Bike' },
  { key: 'car', label: 'Car Ride' },
  { key: 'plane', label: 'Airport' },
  { key: 'building', label: 'Hotel' },
  { key: 'basket', label: 'Market (Mu Katale)' },
  { key: 'home', label: 'Airbnb / Home' },
  { key: 'compass', label: 'Sightseeing' },
  { key: 'wrench', label: 'Mechanic' },
  { key: 'ambulance', label: 'Medical' },
  { key: 'shirt', label: 'Boutique' },
  { key: 'shopping-bag', label: 'Shopping' },
  { key: 'key', label: 'Rentals' },
] as const;

interface ServiceIconProps {
  iconKey: string;
  className?: string;
}

export const ServiceIcon: React.FC<ServiceIconProps> = ({ iconKey, className = 'w-5 h-5' }) => {
  switch (iconKey) {
    case 'bike':
      return <Bike className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'plane':
      return <Plane className={className} />;
    case 'building':
      return <Building2 className={className} />;
    case 'basket':
      return <ShoppingBasket className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'ambulance':
      return <Ambulance className={className} />;
    case 'shirt':
      return <Shirt className={className} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} />;
    case 'key':
      return <KeyRound className={className} />;
    default:
      return <Sparkles className={className} />;
  }
};
