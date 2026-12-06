import { Camera, Gamepad2, Headphones, Laptop, Package, Smartphone, Tv, Watch, Home, Plug } from 'lucide-react';

const ICONS = {
  smartphone: Smartphone,
  laptop: Laptop,
  tv: Tv,
  watch: Watch,
  gamepad: Gamepad2,
  headphones: Headphones,
  camera: Camera,
  home: Home,
  plug: Plug,
};

export default function CategoryIcon({ name, size = 20, ...rest }) {
  const Icon = ICONS[name] || Package;
  return <Icon size={size} strokeWidth={1.8} {...rest} />;
}
