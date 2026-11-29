import type { ColorValue } from "react-native";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  CircleCheck,
  CircleHelp,
  ClipboardList,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  HeartPulse,
  Home,
  Info,
  LogOut,
  Menu,
  Minus,
  MoreHorizontal,
  Package,
  Pill,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  UserRound,
  Users,
  X,
} from "lucide-react-native";

const icons = {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  CircleCheck,
  CircleHelp,
  ClipboardList,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  HeartPulse,
  Home,
  Info,
  LogOut,
  Menu,
  Minus,
  MoreHorizontal,
  Package,
  Pill,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  UserRound,
  Users,
  X,
};

export type AppIconName = keyof typeof icons;

type AppIconProps = {
  name: AppIconName;
  size?: number;
  color?: ColorValue;
  strokeWidth?: number;
  fill?: ColorValue;
};

export function AppIcon({
  name,
  size = 18,
  color = "#668179",
  strokeWidth = 2,
  fill = "none",
}: AppIconProps) {
  const Icon = icons[name];
  return <Icon size={size} color={color} strokeWidth={strokeWidth} fill={fill} />;
}
