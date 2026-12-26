import { UserRole } from '@/types/domain';

export interface RoleDefinition {
  id: UserRole;
  label: string;
  shortLabel: string;
  demoName: string;
  department: string;
  description: string;
  permissions: {
    canCreateStyle: boolean;
    canEditStyle: boolean;
    canApproveSample: boolean;
    canCreateOrder: boolean;
    canManageMaterials: boolean;
    canLogProduction: boolean;
    canApproveException: boolean;
    canReviewQC: boolean;
    canPackAndShip: boolean;
    canExport: boolean;
    canArchive: boolean;
    canConfigureSettings: boolean;
    canResetData: boolean;
  };
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  factory_owner: {
    id: 'factory_owner',
    label: 'Factory Owner',
    shortLabel: 'Owner',
    demoName: 'Senthil Murugan',
    department: 'Executive Management',
    description: 'Full demonstration access across styles, approvals, orders, production, packing, reports, and settings.',
    permissions: {
      canCreateStyle: true,
      canEditStyle: true,
      canApproveSample: true,
      canCreateOrder: true,
      canManageMaterials: true,
      canLogProduction: true,
      canApproveException: true,
      canReviewQC: true,
      canPackAndShip: true,
      canExport: true,
      canArchive: true,
      canConfigureSettings: true,
      canResetData: true,
    },
  },
  merchandiser: {
    id: 'merchandiser',
    label: 'Merchandiser',
    shortLabel: 'Merch',
    demoName: 'Kavitha Subramanian',
    department: 'Buyer Merchandising',
    description: 'Manages buyer styles, size matrices, order matrices, material reservations, and dispatch coordination.',
    permissions: {
      canCreateStyle: true,
      canEditStyle: true,
      canApproveSample: false,
      canCreateOrder: true,
      canManageMaterials: true,
      canLogProduction: false,
      canApproveException: false,
      canReviewQC: false,
      canPackAndShip: true,
      canExport: true,
      canArchive: false,
      canConfigureSettings: false,
      canResetData: false,
    },
  },
  sample_coordinator: {
    id: 'sample_coordinator',
    label: 'Sample Coordinator',
    shortLabel: 'Samples',
    demoName: 'Pradeep Natarajan',
    department: 'Sample Room',
    description: 'Coordinates proto, fit, salesman, and PP samples, style revisions, and buyer review records.',
    permissions: {
      canCreateStyle: true,
      canEditStyle: true,
      canApproveSample: true,
      canCreateOrder: false,
      canManageMaterials: false,
      canLogProduction: false,
      canApproveException: false,
      canReviewQC: false,
      canPackAndShip: false,
      canExport: true,
      canArchive: false,
      canConfigureSettings: false,
      canResetData: false,
    },
  },
  production_supervisor: {
    id: 'production_supervisor',
    label: 'Production Supervisor',
    shortLabel: 'Prod',
    demoName: 'Aravindhan Raj',
    department: 'Line Operations',
    description: 'Logs line-level stage output, monitors material availability, and prepares cartons for dispatch.',
    permissions: {
      canCreateStyle: false,
      canEditStyle: false,
      canApproveSample: false,
      canCreateOrder: false,
      canManageMaterials: true,
      canLogProduction: true,
      canApproveException: false,
      canReviewQC: false,
      canPackAndShip: true,
      canExport: true,
      canArchive: false,
      canConfigureSettings: false,
      canResetData: false,
    },
  },
  qc_reviewer: {
    id: 'qc_reviewer',
    label: 'QC Reviewer',
    shortLabel: 'QC',
    demoName: 'Deepika Balasubramanian',
    department: 'Quality Review',
    description: 'Records sample reviews, rejects/rework counts, stage overflow exceptions, and packing acceptance.',
    permissions: {
      canCreateStyle: false,
      canEditStyle: false,
      canApproveSample: true,
      canCreateOrder: false,
      canManageMaterials: false,
      canLogProduction: true,
      canApproveException: true,
      canReviewQC: true,
      canPackAndShip: true,
      canExport: true,
      canArchive: false,
      canConfigureSettings: false,
      canResetData: false,
    },
  },
};

export const ROLE_LIST: RoleDefinition[] = Object.values(ROLE_DEFINITIONS);
