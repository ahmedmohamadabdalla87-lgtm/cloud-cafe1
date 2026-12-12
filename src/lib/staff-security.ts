/** Shared guards run before any privileged account mutation. */
export function staffTargetError(action: "edit" | "delete", actorId: string, targetId: string, isStaff: boolean, isAdmin: boolean): string | null {
  if (actorId === targetId) return "لا يمكنك تعديل صلاحيات حسابك أو حذفه من إدارة الموظفين";
  if (action === "delete" && !isStaff) return "الحساب ليس موظفاً مسجلاً";
  if (action === "delete" && isAdmin) return "لا يمكن حذف حساب مدير من إدارة الموظفين";
  return null;
}

export function inviteCodeMatches(configured: string | null | undefined, supplied: string): boolean {
  return !!configured && configured.toUpperCase() === supplied.trim().toUpperCase();
}