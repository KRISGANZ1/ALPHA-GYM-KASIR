export const PERMISSIONS = {
  DASHBOARD_VIEW: 'DASHBOARD_VIEW',
  POS_VIEW: 'POS_VIEW',
  MEMBER_VIEW: 'MEMBER_VIEW',
  LAPORAN_VIEW: 'LAPORAN_VIEW',
  SETTING_VIEW: 'SETTING_VIEW',
  ADMIN_USERS_VIEW: 'ADMIN_USERS_VIEW'
};

const ROLE_PERMISSIONS = {
  ADMIN: new Set(Object.values(PERMISSIONS)),
  // KASIR tidak punya akses ke halaman admin akun kasir
  KASIR: new Set([
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.POS_VIEW,
    PERMISSIONS.MEMBER_VIEW,
    PERMISSIONS.LAPORAN_VIEW
  ])
};


export function can(role, permission) {
  const r = String(role || '');
  if (!r) return false;
  const perms = ROLE_PERMISSIONS[r];
  if (!perms) return false;
  return perms.has(permission);
}

export function requireRoleGuard({ role, allowedRoles }) {
  return allowedRoles.includes(String(role || ''));
}

export function routePermission(path) {
  switch (path) {
    case '/dashboard':
      return PERMISSIONS.DASHBOARD_VIEW;
    case '/kasir':
      return PERMISSIONS.POS_VIEW;
    case '/member':
      return PERMISSIONS.MEMBER_VIEW;
    case '/laporan':
      return PERMISSIONS.LAPORAN_VIEW;
    case '/setting':
      return PERMISSIONS.SETTING_VIEW;
    case '/admin/users':
      return PERMISSIONS.ADMIN_USERS_VIEW;
    default:
      return null;
  }
}



