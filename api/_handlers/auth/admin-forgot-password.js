const crypto = require("crypto");
const { db, collectionName, json, method, isAdminRole, normalizeRole } = require("../_lib/auth");
const { sendCodeEmail } = require("../_lib/email");

const RESET_CODES = process.env.ADMIN_PASSWORD_RESET_CODES_COLLECTION || "admin_password_reset_codes";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function text(value, max = 254) { return String(value ?? "").trim().slice(0, max); }
function activeAccount(admin) {
  return admin && admin.isActive !== false && admin.active !== false &&
    !["blocked", "disabled", "inactive", "deleted", "محظور", "محذوف", "غير نشط", "غير فعال"]
      .includes(String(admin.status || "").trim().toLowerCase());
}
async function hasAdminAccess(database, role) {
  if (isAdminRole(role)) return true;
  const rows = await database.collection(process.env.PLATFORM_ROLES_COLLECTION || "platform_roles")
    .find({ isActive: { $ne: false } }, { projection: { roleName: 1 } }).toArray();
  return rows.some(item => normalizeRole(item.roleName) === normalizeRole(role));
}

module.exports = async function handler(req, res) {
  if (!method(req, res, "POST")) return;
  try {
    const email = text(req.body?.email, 254).toLowerCase();
    if (!EMAIL_RE.test(email)) return json(res, 400, { ok: false, message: "أدخل البريد الإلكتروني المسجل لحساب الإدارة." });

    const database = await db();
    const resets = database.collection(RESET_CODES);
    await resets.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await resets.createIndex({ email: 1, createdAt: -1 });
    const recent = await resets.findOne({ email, createdAt: { $gt: new Date(Date.now() - 60_000) } });
    if (recent) return json(res, 429, { ok: false, message: "انتظر دقيقة قبل طلب كود جديد." });

    const admins = database.collection(collectionName());
    const admin = await admins.findOne({ email });
    // The recovery process is limited to the dedicated administrators collection.
    if (activeAccount(admin) && await hasAdminAccess(database, admin.role || "admin")) {
      const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
      await resets.deleteMany({ email });
      await resets.insertOne({
        email, userId: admin._id, authCollection: collectionName(),
        codeHash: require("../_lib/auth").hashCode(code), attempts: 0,
        createdAt: new Date(), expiresAt: new Date(Date.now() + 10 * 60_000)
      });
      try {
        await sendCodeEmail({
          to: email,
          name: admin.fullName || admin.name || admin.firstName || "مدير النظام",
          code,
          purpose: "admin-password"
        });
      } catch (error) {
        await resets.deleteMany({ email });
        throw error;
      }
    }
    return json(res, 200, {
      ok: true,
      message: "إذا كان البريد مرتبطاً بحساب إداري مفعّل، فسيصلك كود استعادة كلمة مرور الإدارة."
    });
  } catch (error) {
    console.error("admin forgot-password failed:", error.message);
    return json(res, 500, { ok: false, message: "تعذر إرسال كود الإدارة حالياً. راجع إعدادات البريد والخادم." });
  }
};
