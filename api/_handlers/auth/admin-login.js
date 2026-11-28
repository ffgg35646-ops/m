const { db, collectionName, json, method, safeEqual, isAdminRole, normalizeRole } = require("../_lib/auth");
const crypto = require("crypto");
const { promisify } = require("util");
const scrypt = promisify(crypto.scrypt);

module.exports = async function handler(req, res) {
  if (!method(req, res, "POST")) return;
  try {
    const identityRaw = String(req.body?.identity || "").trim();
    const identity = identityRaw.toLowerCase();
    const password = String(req.body?.password || "");
    if (!identity || !password || password.length > 200) {
      return json(res, 400, { ok: false, message: "أدخل البريد الإلكتروني أو رقم الهاتف وكلمة المرور." });
    }

    const database = await db();
    const adminCollection = collectionName();
    const admin = await database.collection(adminCollection).findOne({
      $or: [{ email: identity }, { phone: identityRaw }, { mobile: identityRaw }]
    });
    if (!admin || !admin.passwordHash || !admin.passwordSalt) {
      return json(res, 401, { ok: false, message: "بيانات دخول الإدارة غير صحيحة." });
    }

    const role = String(admin.role || "admin");
    const builtInAdmin = isAdminRole(role);
    let roleRecord = null;
    if (!builtInAdmin) {
      const rolesCollection = process.env.PLATFORM_ROLES_COLLECTION || "platform_roles";
      const savedRoles = await database.collection(rolesCollection).find({
        isActive: { $ne: false }
      }, { projection: { roleName: 1 } }).toArray();
      roleRecord = savedRoles.find(item => normalizeRole(item.roleName) === normalizeRole(role));
      if (!roleRecord) {
        return json(res, 403, { ok: false, message: "هذا الحساب ليس له دور إداري مفعّل." });
      }
    }

    const derived = await scrypt(password, admin.passwordSalt, 64);
    if (!safeEqual(derived.toString("hex"), admin.passwordHash)) {
      return json(res, 401, { ok: false, message: "بيانات دخول الإدارة غير صحيحة." });
    }
    if (admin.isActive === false || admin.active === false ||
        ["blocked", "disabled", "inactive", "deleted", "محظور", "محذوف", "غير نشط", "غير فعال"].includes(String(admin.status || "").trim().toLowerCase())) {
      return json(res, 403, { ok: false, message: "حساب الإدارة غير نشط. تواصل مع مالك المنصة." });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const sessionExpiresAt = new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000);
    const sessionMaxAge = Math.floor((sessionExpiresAt.getTime() - Date.now()) / 1000);
    await database.collection("auth_sessions").insertOne({
      userId: admin._id, authCollection: adminCollection, tokenHash,
      role, sessionType: "admin", createdAt: new Date(), expiresAt: sessionExpiresAt
    });
    res.setHeader("Set-Cookie", [
      `ali_admin_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Expires=${sessionExpiresAt.toUTCString()}; Max-Age=${sessionMaxAge}`,
      "ali_student_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0"
    ]);
    const redirect = builtInAdmin ? "admin.html" : "admin-users.html";
    return json(res, 200, { ok: true, redirect });
  } catch (error) {
    console.error("admin login failed:", error.message);
    return json(res, 500, { ok: false, message: "تعذر تسجيل دخول الإدارة حالياً. راجع إعدادات الخادم." });
  }
};
