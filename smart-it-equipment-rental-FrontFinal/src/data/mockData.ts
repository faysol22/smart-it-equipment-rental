import type {
  User, Equipment, Category, InternalRental, ExternalRental,
  MaintenanceReport, Incident, Notification, UserScore, Quote,
  Contract, Invoice, Penalty, DashboardStats, RevenueData, CategoryUtilization, AuditLog
} from '@/types';

// ============================================================
// USERS
// ============================================================


export const mockUsers: User[] = [];

// Temporarily set to null or dummy if needed, but [] makes them undefined
export const mockCurrentAdmin = null as unknown as User;
export const mockCurrentITManager = null as unknown as User;
export const mockCurrentTechnician = null as unknown as User;
export const mockCurrentEmployee = null as unknown as User;
export const mockCurrentClient = null as unknown as User;


// ============================================================
// CATEGORIES
// ============================================================


export const mockCategories: Category[] = [];


// ============================================================
// EQUIPMENTS
// ============================================================


export const mockEquipments: Equipment[] = [];

// ============================================================
// RENTALS — INTERNAL
// ============================================================


export const mockInternalRentals: InternalRental[] = [];


// ============================================================
// RENTALS — EXTERNAL
// ============================================================


export const mockExternalRentals: ExternalRental[] = [];


// ============================================================
// MAINTENANCE REPORTS
// ============================================================


export const mockMaintenanceReports: MaintenanceReport[] = [];


// ============================================================
// INCIDENTS
// ============================================================

export const mockIncidents: Incident[] = [];


// ============================================================
// NOTIFICATIONS
// ============================================================


export const mockNotifications: Notification[] = [];


// ============================================================
// SCORING
// ============================================================


export const mockScores: UserScore[] = [];


// ============================================================
// QUOTES & CONTRACTS & INVOICES
// ============================================================


export const mockQuotes: Quote[] = [];
export const mockContracts: Contract[] = [];
export const mockInvoices: Invoice[] = [];
export const mockPenalties: Penalty[] = [];

// ============================================================
// DASHBOARD STATS
// ============================================================

export const mockDashboardStats: DashboardStats = {

  totalEquipments: 0,
  availableEquipments: 0,
  rentedEquipments: 0,
  maintenanceEquipments: 0,
  monthlyRevenue: 0,
  revenueGrowth: 0,
  utilizationRate: 0,
  openIncidents: 0,
  activeUsers: 0,
  pendingRequests: 0,
  overdueRentals: 0,
  upcomingReturns: 0,

};

// ============================================================
// CHARTS DATA
// ============================================================


export const mockRevenueData: RevenueData[] = [];
export const mockCategoryUtilization: CategoryUtilization[] = [];


// ============================================================
// AUDIT LOGS
// ============================================================


export const mockAuditLogs: AuditLog[] = [];

