// ============================================================
// CORE ENTITY TYPES
// ============================================================

export type UserRole = 'ADMIN' | 'IT_MANAGER' | 'TECHNICIAN' | 'EMPLOYEE' | 'CLIENT';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_VALIDATION';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  avatar?: string;
  photo_profil?: string;
  role: UserRole;
  status: UserStatus;
  department?: string;
  company?: string;
  createdAt: string;
  updatedAt: string;
  score?: number;
  twoFactorEnabled?: boolean;
  client_score?: {
    score: number;
    level: string;
    totalRentals: number;
    onTimeReturns: number;
  };
}

export interface Permission {
  id: string;
  name: string;
  description: string;
  module: string;
}

// ============================================================
// EQUIPMENT TYPES
// ============================================================


export type EquipmentStatus = 'DISPONIBLE' | 'RESERVE' | 'EN_LOCATION' | 'MAINTENANCE' | 'HORS_SERVICE';

export interface Category {
  id: number;
  nom: string;
  description?: string;
  
}

export interface EquipmentPhoto {
  id: string;
  image: string;
  date_upload: string;

}

export interface Equipment {
  id: number;

  nom: string;
  description: string;
  marque: string;
  modele: string;
  qrCode?: string;
  prix: number;
  statut: EquipmentStatus;
  visibilite: 'CLIENT' | 'EMPLOYEE' | 'BOTH';
  valeurRemplacement: number;
  valeur_achat :number;

  dateAchat?: string;
  derniereMaintenance?: string;
  compteurUtilisation: number;
  total_rental_days?: number;
  categorie: Category;
  ficheTechnique?: string;
   ficheTechniqueFile?: string; 

  photos: EquipmentPhoto[];
  createdAt: string;
  updatedAt: string;

}

// ============================================================
// RENTAL TYPES
// ============================================================

export type RentalStatus = 'PENDING' | 'APPROVED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'OVERDUE' | 'REJECTED';
export type RentalType = 'INTERNAL' | 'EXTERNAL';

export interface InternalRental {
  id: string;
  type: 'INTERNAL';
  equipmentId: string;
  equipment?: Equipment;
  requesterId: string;
  requester?: User;
  approverId?: string;
  approver?: User;
  status: RentalStatus;
  startDate: string;
  endDate: string;
  returnedAt?: string;
  purpose: string;
  notes?: string;
  prolongationRequested?: boolean;
  prolongationUntil?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExternalRental {
  id: string;
  type: 'EXTERNAL';
  equipmentId: string;
  equipment?: Equipment;
  clientId: string;
  client?: User;
  status: RentalStatus;
  startDate: string;
  endDate: string;
  returnedAt?: string;
  totalAmount: number;
  depositAmount?: number;
  penalty?: number;
  notes?: string;
  contractId?: string;
  invoiceId?: string;
  createdAt: string;
  updatedAt: string;
}

export type Rental = InternalRental | ExternalRental;

// ============================================================
// MAINTENANCE & INCIDENTS
// ============================================================

export type MaintenanceType = 'PREVENTIVE' | 'CORRECTIVE' | 'INSPECTION';
export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface MaintenanceReport {
  id: string;
  equipmentId: string;
  equipment?: Equipment;
  technicianId: string;
  technician?: User;
  type: MaintenanceType;
  status: MaintenanceStatus;
  scheduledDate: string;
  completedDate?: string;
  diagnosis?: string;
  actions?: string;
  parts?: string[];
  cost?: number;
  nextMaintenanceDate?: string;
  photos?: string[];
  checklist?: ChecklistItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  notes?: string;
}

export type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type IncidentStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export interface Incident {
  id: string;
  title: string;
  description: string;
  equipmentId?: string;
  equipment?: Equipment;
  reporterId: string;
  reporter?: User;
  assignedToId?: string;
  assignedTo?: User;
  severity: IncidentSeverity;
  status: IncidentStatus;
  resolution?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// FINANCIAL TYPES
// ============================================================

export type QuoteStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
export type ContractStatus = 'DRAFT' | 'PENDING_SIGNATURE' | 'SIGNED' | 'ACTIVE' | 'TERMINATED' | 'EXPIRED';
export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE' | 'CANCELLED';
export type PaymentMethod = 'CARD' | 'BANK_TRANSFER' | 'CASH' | 'CHECK';

export interface Quote {
  id: string;
  number: string;
  clientId: string;
  client?: User;
  status: QuoteStatus;
  items: QuoteItem[];
  subtotal: number;
  taxes: number;
  total: number;
  validUntil: string;
  notes?: string;
  createdAt: string;
}

export interface QuoteItem {
  equipmentId: string;
  equipment?: Equipment;
  quantity: number;
  days: number;
  dailyRate: number;
  total: number;
}

export interface Contract {
  id: string;
  number: string;
  rentalId: string;
  clientId: string;
  client?: User;
  status: ContractStatus;
  startDate: string;
  endDate: string;
  totalAmount: number;
  depositAmount: number;
  signedAt?: string;
  signatureUrl?: string;
  documentUrl?: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  number: string;
  rentalId?: string;
  clientId: string;
  client?: User;
  contractId?: string;
  status: InvoiceStatus;
  items: InvoiceItem[];
  subtotal: number;
  taxes: number;
  total: number;
  dueDate: string;
  paidAt?: string;
  paymentMethod?: PaymentMethod;
  createdAt: string;
}

export interface InvoiceItem {
  label: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Penalty {
  id: string;
  rentalId: string;
  clientId: string;
  client?: User;
  reason: string;
  amount: number;
  status: 'PENDING' | 'PAID' | 'CONTESTED' | 'WAIVED';
  contestDescription?: string;
  createdAt: string;
}

// ============================================================
// NOTIFICATIONS
// ============================================================

export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'RENTAL' | 'MAINTENANCE' | 'INCIDENT' | 'PAYMENT';

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  link?: string;
  createdAt: string;
}

// ============================================================
// SCORING
// ============================================================

export interface UserScore {
  userId: string;
  user?: User;
  score: number;
  level: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
  totalRentals: number;
  onTimeReturns: number;
  lateReturns: number;
  incidents: number;
  lastUpdated: string;
  history: ScoreHistory[];
}

export interface ScoreHistory {
  date: string;
  delta: number;
  reason: string;
  score: number;
}

// ============================================================
// DASHBOARD & ANALYTICS
// ============================================================

export interface DashboardStats {
  totalEquipments: number;
  availableEquipments: number;
  rentedEquipments: number;
  maintenanceEquipments: number;
  monthlyRevenue: number;
  revenueGrowth: number;
  utilizationRate: number;
  openIncidents: number;
  activeUsers: number;
  pendingRequests: number;
  overdueRentals: number;
  upcomingReturns: number;
}

export interface RevenueData {
  month: string;
  internal: number;
  external: number;
  total: number;
}

export interface CategoryUtilization {
  category: string;
  available: number;
  rented: number;
  maintenance: number;
  rate: number;
}

// ============================================================
// AUDIT
// ============================================================

export interface AuditLog {
  id: string;
  userId: string;
  user?: User;
  action: string;
  module: string;
  entityId?: string;
  entityType?: string;
  changes?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

// ============================================================
// AUTH
// ============================================================

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}


export interface RegisterData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
  company?: string;
}

