export const PERMISSIONS = [
  { key: 'dashboard.overview', label: 'Dashboard — orders and activity', group: 'Dashboard' },
  { key: 'dashboard.finance', label: 'Dashboard — revenue and profit', group: 'Dashboard' },
  { key: 'orders.view', label: 'View orders', group: 'Orders' },
  { key: 'orders.manage', label: 'Update order status', group: 'Orders' },
  { key: 'products.view', label: 'View products', group: 'Catalog' },
  { key: 'products.manage', label: 'Add and edit products', group: 'Catalog' },
  { key: 'categories.manage', label: 'Manage categories', group: 'Catalog' },
  { key: 'promotions.manage', label: 'Manage promotions and combos', group: 'Promotions' },
  { key: 'customers.view', label: 'View customers', group: 'Customers' },
  { key: 'customers.manage', label: 'Enable or disable customers', group: 'Customers' },
  { key: 'finance.view', label: 'View finance', group: 'Finance' },
  { key: 'finance.manage', label: 'Record expenses', group: 'Finance' },
  { key: 'shops.manage', label: 'Manage shop branches', group: 'Shops' },
  { key: 'settings.manage', label: 'Change store settings', group: 'Settings' },
  { key: 'staff.manage', label: 'Create staff and set what they can do', group: 'Staff' },
  { key: 'support.inbox', label: 'View live chat and tickets', group: 'Support' },
  { key: 'support.manage', label: 'Assign tickets and change status', group: 'Support' },
];

const ALL = PERMISSIONS.map((p) => p.key);

export const ROLES = {
  admin: {
    label: 'Owner',
    description: 'Sees and changes everything, including staff and settings.',
    permissions: ALL,
  },
  manager: {
    label: 'Manager',
    description: 'Runs the store day to day. Cannot change staff or store settings.',
    permissions: ALL.filter((key) => key !== 'staff.manage' && key !== 'settings.manage'),
  },
  orders: {
    label: 'Orders',
    description: 'Works the order queue and sees order counts on the dashboard.',
    permissions: ['dashboard.overview', 'orders.view', 'orders.manage', 'support.inbox'],
  },
  catalog: {
    label: 'Catalog',
    description: 'Adds products and categories. Does not see orders or money.',
    permissions: ['products.view', 'products.manage', 'categories.manage'],
  },
  promotions: {
    label: 'Promotions',
    description: 'Builds combos and campaigns, and can look at products.',
    permissions: ['dashboard.overview', 'promotions.manage', 'products.view'],
  },
  support: {
    label: 'Support',
    description: 'Looks up customers and orders, and keeps shop details current.',
    permissions: ['orders.view', 'customers.view', 'shops.manage', 'support.inbox', 'support.manage'],
  },
};

export const STAFF_ROLES = Object.keys(ROLES);

export function isStaff(user) {
  return STAFF_ROLES.includes(user?.role);
}

export function permissionsFor(user) {
  if (!isStaff(user)) return [];
  if (user.role === 'admin') return ALL;
  const custom = Array.isArray(user.permissions) ? user.permissions.filter((key) => ALL.includes(key)) : [];
  if (custom.length) return custom;
  return ROLES[user.role]?.permissions || [];
}

export function can(user, permission) {
  return permissionsFor(user).includes(permission);
}

export function presentUser(user) {
  const json = typeof user.toJSON === 'function' ? user.toJSON() : { ...user };
  if (isStaff(user)) json.permissions = permissionsFor(user);
  return json;
}
