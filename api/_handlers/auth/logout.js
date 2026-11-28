const crypto = require("crypto");
const { db, json, method } = require("../_lib/auth");

module.exports = async function handler(req, res) {
  if (!method(req, res, "POST")) return;
  try {
    const cookies = String(req.headers.cookie || "").split(";").map(x => x.trim());
    const adminToken = cookies.find(x => x.startsWith("ali_admin_session="))?.slice("ali_admin_session=".length) || "";
    const studentToken = cookies.find(x => x.startsWith("ali_student_session="))?.slice("ali_student_session=".length) || "";
    const scope = String(req.body?.scope || "all").trim().toLowerCase();
    const tokens = scope === "admin" ? [adminToken] : scope === "student" ? [studentToken] : [adminToken, studentToken];
    if (tokens.some(Boolean)) {
      const database = await db();
      await Promise.all(tokens.filter(Boolean).map(token => {
        const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
        return database.collection("auth_sessions").deleteOne({ tokenHash });
      }));
    }
    const expired = [
      "ali_admin_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0",
      "ali_student_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0"
    ];
    res.setHeader("Set-Cookie", scope === "admin" ? [expired[0]] : scope === "student" ? [expired[1]] : expired);
    return json(res, 200, { ok: true });
  } catch (error) {
    console.error("logout failed:", error.message);
    return json(res, 500, { ok: false });
  }
};
