const crypto = require("crypto");
const { db, collectionName, json, method } = require("../_lib/auth");

module.exports = async function handler(req, res) {
  if (!method(req,res,"GET")) return;
  try {
    const token = String(req.headers.cookie || "").split(";").map(x=>x.trim()).find(x=>x.startsWith("ali_student_session="))?.slice("ali_student_session=".length);
    if (!token) return json(res,401,{ok:false});
    const database = await db();
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const session = await database.collection("auth_sessions").findOne({tokenHash,expiresAt:{$gt:new Date()}});
    if (!session || session.sessionType !== "student" || session.authCollection !== (process.env.USERS_COLLECTION || "users")) return json(res,401,{ok:false});
    const refreshedExpiry = new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000);
    const refreshedMaxAge = Math.floor((refreshedExpiry.getTime() - Date.now()) / 1000);
    await database.collection("auth_sessions").updateOne({_id:session._id},{$set:{expiresAt:refreshedExpiry,lastSeenAt:new Date()}});
    res.setHeader("Set-Cookie",`ali_student_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Expires=${refreshedExpiry.toUTCString()}; Max-Age=${refreshedMaxAge}`);
    const source = session.authCollection || collectionName();
    const user = await database.collection(source).findOne({_id:session.userId},{projection:{email:1,name:1,fullName:1,firstName:1,lastName:1,role:1,accountType:1}});
    if (!user) return json(res,401,{ok:false});
    return json(res,200,{ok:true,user:{email:user.email||"",name:user.fullName||user.name||[user.firstName,user.lastName].filter(Boolean).join(" "),role:user.role||user.accountType||session.role||"student"}});
  } catch(error) {
    console.error("session check failed:",error.message);
    return json(res,500,{ok:false});
  }
};
