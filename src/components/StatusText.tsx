import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  FileWarning,
  HelpCircle,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { InvestigationStatus } from '../types';

export function getStatusMeta(status: InvestigationStatus): {
  colorClass: string;
  label: string;
  Icon: React.FC<{ className?: string }>;
} {
  switch (status) {
    case 'Previously unidentified, now scientifically recognized':
      return { colorClass: 'text-[#63C77B]', label: status, Icon: CheckCircle2 };
    case 'Confirmed hoax':
      return { colorClass: 'text-[#C86464]', label: status, Icon: ShieldAlert };
    case 'Likely misidentification':
      return { colorClass: 'text-[#C6B89C]', label: status, Icon: AlertTriangle };
    case 'Disputed evidence':
      return { colorClass: 'text-[#C6B89C]', label: status, Icon: FileWarning };
    case 'Historically documented reports':
      return { colorClass: 'text-[#9BC7A6]', label: status, Icon: BookOpen };
    case 'Eyewitness reports':
      return { colorClass: 'text-[#E1E4DF]', label: status, Icon: Eye };
    case 'Folklore and mythology':
      return { colorClass: 'text-[#C6B89C]', label: status, Icon: Sparkles };
    case 'Extinct species survival claims':
      return { colorClass: 'text-[#D4A373]', label: status, Icon: Clock };
    case 'Under review':
      return { colorClass: 'text-[#63C77B]', label: status, Icon: Search };
    case 'Unexplained reports':
      return { colorClass: 'text-[#E1E4DF]', label: status, Icon: HelpCircle };
    case 'Insufficient documentation':
    default:
      return { colorClass: 'text-[#9BA39D]', label: status, Icon: HelpCircle };
  }
}

export const StatusText: React.FC<{ status: InvestigationStatus; compact?: boolean }> = ({
  status,
  compact = false,
}) => {
  const { colorClass, Icon } = getStatusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono-archive text-[11px] leading-tight ${colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className={compact ? 'truncate max-w-[200px]' : ''}>{status}</span>
    </span>
  );
};
