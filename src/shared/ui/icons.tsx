/**
 * Single icon entry point: Lucide React with individual named imports (tree-shaken).
 * Aliases keep call sites stable across Lucide renames. Icons are decorative by default
 * (aria-hidden); icon-only controls must provide an aria-label.
 */
import type { LucideProps } from "lucide-react";

export type IconProps = LucideProps;

export {
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  Keyboard,
  ArrowUpRight,
  Bus,
  CalendarClock,
  CalendarDays,
  CircleCheck as CheckCircle,
  CircleAlert,
  CircleHelp,
  Check,
  ChartArea,
  ChartColumn,
  ChartLine,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Info,
  Inbox,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Copy,
  Clock,
  Eye,
  EyeOff,
  Hotel,
  House as Home,
  Luggage,
  Ellipsis,
  Eraser,
  LogOut,
  Monitor,
  Moon,
  Plane,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sun,
  Tag,
  TriangleAlert as AlertTriangle,
  UserRound,
  UserRoundX,
  Users,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
