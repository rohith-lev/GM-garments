import type { Role } from "@prisma/client";

export const permissions = [
  "dashboard.view",
  "orders.view",
  "orders.manage",
  "refunds.manage",
  "returns.manage",
  "inventory.manage",
  "products.view",
  "products.manage",
  "catalog.manage",
  "offers.view",
  "offers.manage",
  "customers.view",
  "customers.manage",
  "payments.view",
  "reviews.moderate",
  "imports.manage",
  "settings.manage",
  "roles.manage",
  "audit.view",
  "pos.bill",
  "pos.discount.override",
  "sections.manage",
] as const;

export type Permission = (typeof permissions)[number];

const staffPermissions: Permission[] = [
  "dashboard.view",
  "orders.view",
  "orders.manage",
  "returns.manage",
  "inventory.manage",
  "products.view",
  "offers.view",
  "reviews.moderate",
  "pos.bill",
];

const managerPermissions: Permission[] = [
  ...staffPermissions,
  "products.manage",
  "catalog.manage",
  "offers.view",
  "offers.manage",
  "refunds.manage",
  "customers.view",
  "customers.manage",
  "payments.view",
  "imports.manage",
  "pos.discount.override",
  "sections.manage",
];

const ownerPermissions: Permission[] = [
  ...managerPermissions,
  "settings.manage",
  "roles.manage",
  "audit.view",
];

const rolePermissions: Record<Exclude<Role, "CUSTOMER">, ReadonlySet<Permission>> = {
  STAFF: new Set(staffPermissions),
  MANAGER: new Set(managerPermissions),
  OWNER: new Set(ownerPermissions),
};

export function isAdminRole(role: Role): role is Exclude<Role, "CUSTOMER"> {
  return role !== "CUSTOMER";
}

export function hasPermission(role: Role, permission: Permission): boolean {
  if (!isAdminRole(role)) return false;
  return rolePermissions[role].has(permission);
}
