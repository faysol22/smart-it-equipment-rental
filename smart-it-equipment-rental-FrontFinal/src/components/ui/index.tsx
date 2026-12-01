import React from 'react';
import { cn } from '@/lib/utils';

// ===== BUTTON =====
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary', size = 'md', loading, icon, children, className, disabled, ...props
}) => {
  const base = 'inline-flex items-center gap-2 font-medium rounded-lg transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed';
  const variants = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-700 focus:ring-indigo-500',
    secondary: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 focus:ring-indigo-300',
    ghost: 'text-slate-600 hover:bg-slate-100 focus:ring-indigo-300',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 focus:ring-rose-500',
    success: 'bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-500',
  };
  const sizes = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2 text-sm', lg: 'px-6 py-3 text-base' };
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} disabled={disabled || loading} {...props}>
      {loading ? <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> : icon}
      {children}
    </button>
  );
};

// ===== BADGE =====
type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'indigo' | 'slate';
interface BadgeProps { variant?: BadgeVariant; children: React.ReactNode; className?: string; dot?: boolean; }

export const Badge: React.FC<BadgeProps> = ({ variant = 'default', children, className, dot }) => {
  const variants: Record<BadgeVariant, string> = {
    default: 'bg-slate-100 text-slate-600',
    success: 'bg-emerald-100 text-emerald-700',
    warning: 'bg-amber-100 text-amber-700',
    danger:  'bg-rose-100 text-rose-700',
    info:    'bg-cyan-100 text-cyan-700',
    indigo:  'bg-indigo-100 text-indigo-700',
    slate:   'bg-slate-100 text-slate-500',
  };
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium', variants[variant], className)}>

      {!!dot && <span className={cn('w-1.5 h-1.5 rounded-full', {

        'bg-emerald-500': variant === 'success',
        'bg-amber-500':   variant === 'warning',
        'bg-rose-500':    variant === 'danger',
        'bg-cyan-500':    variant === 'info',
        'bg-indigo-500':  variant === 'indigo',
        'bg-slate-400':   variant === 'slate' || variant === 'default',
      })} />}
      {children}
    </span>
  );
};

// ===== STATUS BADGE =====
import type { EquipmentStatus, RentalStatus, IncidentSeverity, IncidentStatus as IncStatusType } from '@/types';

type StatusValue = EquipmentStatus | RentalStatus | IncidentSeverity | IncStatusType | string;

const statusConfig: Record<string, { label: string; variant: BadgeVariant; dot?: boolean }> = {

  AVAILABLE:      { label: 'Disponible',    variant: 'success', dot: true },
  RENTED:         { label: 'En location',   variant: 'indigo', dot: true },
  MAINTENANCE:    { label: 'Maintenance',   variant: 'warning', dot: true },
  RETIRED:        { label: 'Retiré',        variant: 'slate' },
  RESERVED:       { label: 'Réservé',       variant: 'info', dot: true },
  PENDING:        { label: 'En attente',    variant: 'warning', dot: true },
  APPROVED:       { label: 'Approuvé',      variant: 'success' },
  AUTO_APPROVED:  { label: 'Auto-approuvé', variant: 'success', dot: true },
  ACTIVE:         { label: 'Actif',         variant: 'success', dot: true },
  COMPLETED:      { label: 'Terminé',       variant: 'slate' },
  CANCELLED:      { label: 'Annulé',        variant: 'slate' },
  OVERDUE:        { label: 'En retard',     variant: 'danger', dot: true },
  REJECTED:       { label: 'Refusé',        variant: 'danger' },
  RETURNED:       { label: 'Retourné',      variant: 'slate' },
  OPEN:           { label: 'Ouvert',        variant: 'danger', dot: true },
  IN_PROGRESS:    { label: 'En cours',      variant: 'warning', dot: true },
  RESOLVED:       { label: 'Résolu',        variant: 'success' },
  CLOSED:         { label: 'Clôturé',       variant: 'slate' },
  LOW:            { label: 'Faible',        variant: 'info' },
  MEDIUM:         { label: 'Moyen',         variant: 'warning' },
  HIGH:           { label: 'Élevé',         variant: 'danger' },
  CRITICAL:       { label: 'Critique',      variant: 'danger' },
  DISPONIBLE:     { label: 'Disponible',    variant: 'success', dot: true },
  EN_LOCATION:    { label: 'En location',   variant: 'indigo', dot: true },
  EN_MAINTENANCE: { label: 'Maintenance',   variant: 'warning', dot: true },
};
export const StatusBadge: React.FC<{ status: StatusValue; className?: string }> = ({ status, className }) => {
  const cfg = statusConfig[status?.toString().toUpperCase()] ?? { label: status, variant: 'default' as BadgeVariant };

  return <Badge variant={cfg.variant} dot={cfg.dot} className={className}>{cfg.label}</Badge>;
};



interface CardProps { children: React.ReactNode; className?: string; hover?: boolean; onClick?: () => void; }

export const Card: React.FC<CardProps> = ({ children, className, hover, onClick }) => (
  <div 
    onClick={onClick}
    className={cn(
      'bg-white rounded-xl border border-slate-100 shadow-sm p-5 transition-all duration-200', 
      hover && 'card-hover cursor-pointer hover:shadow-md hover:border-indigo-100 active:scale-[0.98]', 
      className
    )}
  >


    {children}
  </div>
);

// ===== STAT CARD =====
interface StatCardProps {
  title: string;
  value: string | number;
  delta?: string;
  deltaPositive?: boolean;
  icon: React.ReactNode;
  iconBg?: string;
  subtitle?: string;


  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({ title, value, delta, deltaPositive, icon, iconBg = 'bg-indigo-50', subtitle, onClick }) => (
  <Card hover onClick={onClick} className="flex flex-col gap-3 group">
    <div className="flex items-center justify-between">
      <p className="text-sm font-medium text-slate-500 group-hover:text-indigo-600 transition-colors">{title}</p>
      <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110', iconBg)}>


        <span className="text-indigo-600">{icon}</span>
      </div>
    </div>
    <div>
      <p className="text-2xl font-bold text-slate-900">{typeof value === 'number' ? value.toLocaleString('fr-DZ') : value}</p>


      {subtitle && (
        <div className="flex items-center justify-between mt-0.5">
          <p className="text-xs text-slate-400">{subtitle}</p>
          {onClick && <span className="text-[10px] font-bold text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity">Voir plus →</span>}
        </div>
      )}


    </div>
    {delta && (
      <p className={cn('text-xs font-medium', deltaPositive ? 'text-emerald-600' : 'text-rose-600')}>
        {deltaPositive ? '↑' : '↓'} {delta}
      </p>
    )}
  </Card>
);

// ===== INPUT =====
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string; error?: string; icon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, icon, className, ...props }, ref) => (
    <div className="flex flex-col gap-1">
      {label && <label className="text-sm font-medium text-slate-700">{label}</label>}
      <div className="relative">
        {icon && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span>}
        <input
          ref={ref}
          className={cn(
            'w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400',
            'transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500',
            error ? 'border-rose-400' : 'border-slate-200',
            icon && 'pl-9',
            className
          )}
          {...props}
        />
      </div>
      {error && <p className="text-xs text-rose-500">{error}</p>}
    </div>
  )
);
Input.displayName = 'Input';

// ===== EMPTY STATE =====
interface EmptyStateProps { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode; }

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
    {icon && <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-300">{icon}</div>}
    <div>
      <p className="text-base font-semibold text-slate-700">{title}</p>
      {description && <p className="text-sm text-slate-400 mt-1">{description}</p>}
    </div>
    {action}
  </div>
);

// ===== PAGE HEADER =====
interface PageHeaderProps { title: React.ReactNode; subtitle?: string; actions?: React.ReactNode; breadcrumb?: string[]; }

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, actions, breadcrumb }) => (
  <div className="flex items-start justify-between gap-4 mb-6">
    <div>
      {breadcrumb && (
        <p className="text-xs text-slate-400 mb-1">{breadcrumb.join(' / ')}</p>
      )}
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>}
  </div>
);

// ===== SECTION CARD =====
interface SectionCardProps { title?: React.ReactNode; subtitle?: string; children: React.ReactNode; className?: string; action?: React.ReactNode; }

export const SectionCard: React.FC<SectionCardProps> = ({ title, subtitle, children, className, action }) => (
  <div className={cn('bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden', className)}>
    {(title || action) && (
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div>
          {title && <h3 className="text-sm font-semibold text-slate-800">{title}</h3>}
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
    )}
    <div>{children}</div>
  </div>
);

// ===== SKELETON LOADER =====
export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('bg-slate-100 rounded animate-pulse-soft', className)} />
);

export const SkeletonCard: React.FC = () => (
  <Card>
    <Skeleton className="h-4 w-1/3 mb-3" />
    <Skeleton className="h-8 w-1/2 mb-2" />
    <Skeleton className="h-3 w-full" />
  </Card>
);


// ===== MODAL =====
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen, onClose, title, children, footer, size = 'md'
}) => {
  if (!isOpen) return null;

  const sizes = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-2xl'
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
      />
      
      {/* Content */}
      <div className={cn(
        'relative bg-white w-full rounded-2xl shadow-2xl overflow-hidden animate-slide-in',
        sizes[size]
      )}>
        {title && (
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <h3 className="font-bold text-slate-800">{title}</h3>
            <button 
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-slate-200 text-slate-400 transition-colors"
            >
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
        
        <div className="p-6">
          {children}
        </div>

        {footer && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

// ===== CONFIRM DIALOG =====
interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'primary';
  loading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen, onClose, onConfirm, title, message, 
  confirmText = 'Confirmer', cancelText = 'Annuler',
  variant = 'danger', loading
}) => (
  <Modal 
    isOpen={isOpen} 
    onClose={onClose} 
    size="sm"
  >
    <div className="flex flex-col items-center text-center gap-4">
      <div className={cn(
        'w-16 h-16 rounded-2xl flex items-center justify-center mb-2',
        variant === 'danger' ? 'bg-rose-50 text-rose-600' : 
        variant === 'warning' ? 'bg-amber-50 text-amber-600' : 'bg-indigo-50 text-indigo-600'
      )}>
        {variant === 'danger' ? (
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-8 h-8">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        ) : (
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-8 h-8">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        )}
      </div>
      <div>
        <h3 className="text-xl font-bold text-slate-800">{title}</h3>
        <p className="text-sm text-slate-500 mt-2">{message}</p>
      </div>
      <div className="flex w-full gap-3 mt-4">
        <Button 
          variant="secondary" 
          className="flex-1" 
          onClick={onClose}
          disabled={loading}
        >
          {cancelText}
        </Button>
        <Button 
          variant={variant === 'warning' ? 'primary' : (variant as any)} 
          className="flex-1" 
          onClick={onConfirm}
          loading={loading}
        >
          {confirmText}
        </Button>
      </div>
    </div>
  </Modal>
);


