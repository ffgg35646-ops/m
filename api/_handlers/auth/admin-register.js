"use strict";

const { db, collectionName, json, method, hashPassword } = require("../_lib/auth");

const EMAIL_RE = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
function text(value, max = 180) { return String(value ?? "").trim().slice(0, max); }

module.exports = async function handler(req, res) {
  try {
    const database = await db();
    const admins = database.collection(collectionName());

    if (req.method === "GET") {
      const firstAdmin = await admins.findOne({}, { projection: { _id: 1 } });
      res.setHeader("Cache-Control", "no-store");
      return json(res, 200, { ok: true, available: !firstAdmin });
    }
    if (!method(req, res, "POST")) return;

    const name = text(req.body?.name, 120);
    const email = text(req.body?.email, 254).toLowerCase();
    const phone = text(req.body?.phone, 40);
    const password = String(req.body?.password || "");

    if (name.length < 2) return json(res, 400, { ok: false, message: "أدخل الاسم بالكامل." });
    if (!EMAIL_RE.test(email)) return json(res, 400, { ok: false, message: "أدخل بريداً إلكترونياً صحيحاً." });
    if (password.length < 8 || password.length > 200) {
      return json(res, 400, { ok: false, message: "كلمة المرور يجب ألا تقل عن 8 أحرف." });
    }

    // Public registration is only a one-time bootstrap for the first administrator.
    // The fixed _id makes concurrent first-registration requests mutually exclusive.
    const firstAdmin = await admins.findOne({}, { projection: { _id: 1 } });
    if (firstAdmin) {
      return json(res, 409, { ok: false, message: "تم إنشاء حساب الإدارة الأول بالفعل. التسجيل العام مغلق." });
    }

    const credentials = await hashPassword(password);
    const now = new Date();
    await admins.insertOne({
      _id: "initial-admin",
      name,
      fullName: name,
      email,
      ...(phone ? { phone, mobile: phone } : {}),
      ...credentials,
      role: "admin",
      status: "active",
      isActive: true,
      createdAt: now,
      updatedAt: now
    });

    return json(res, 201, { ok: true, message: "تم إنشاء حساب الإدارة الأول بنجاح." });
  } catch (error) {
    if (error?.code === 11000) {
      return json(res, 409, { ok: false, message: "تم إنشاء حساب الإدارة الأول بالفعل أو البريد الإلكتروني مستخدم." });
    }
    console.error("admin registration failed:", error.message);
    return json(res, 500, { ok: false, message: "تعذر إنشاء حساب الإدارة حالياً. راجع إعدادات الخادم." });
  }
};
