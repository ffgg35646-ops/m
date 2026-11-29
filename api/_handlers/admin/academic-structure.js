const { json } = require("../_lib/auth");
const { requireAdmin } = require("../_lib/admin");

const COLLECTION = process.env.ACADEMIC_STRUCTURE_COLLECTION || "academic_structure";
const IMAGE_LIMIT = 380000;


function textValue(value, label, max = 160, required = true) {
  const valueText = String(value ?? "").trim().slice(0, max);
  if (required && !valueText) throw new Error("أدخل " + label + ".");
  return valueText;
}

function cleanImage(value) {
  const image = String(value || "");
  if (!image) return "";
  if (image.length > IMAGE_LIMIT) throw new Error("حجم صورة السنة بعد الضغط كبير. اختر صورة أصغر.");
  if (!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) {
    throw new Error("صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WEBP.");
  }
  return image;
}

function cleanId(value, used) {
  const id = String(value || "").trim();
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new Error("معرف أحد العناصر غير صحيح.");
  if (used.has(id)) throw new Error("يوجد عنصر مكرر في البيانات.");
  used.add(id);
  return id;
}

function cleanCreatedAt(value, previous) {
  const candidate = value || previous || new Date().toISOString();
  const date = new Date(candidate);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function normalizeStructure(input, previous) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("بيانات الهيكل الأكاديمي غير صحيحة.");
  }

  const old = previous || { categories: [], years: [], subjects: [] };
  const oldByType = {
    categories: new Map((old.categories || []).map(item => [String(item.id), item])),
    years: new Map((old.years || []).map(item => [String(item.id), item])),
    subjects: new Map((old.subjects || []).map(item => [String(item.id), item]))
  };

  const categoriesInput = Array.isArray(input.categories) ? input.categories : [];
  const yearsInput = Array.isArray(input.years) ? input.years : [];
  const subjectsInput = Array.isArray(input.subjects) ? input.subjects : [];
  if (categoriesInput.length > 100) throw new Error("الحد الأقصى لفئات السنوات هو 100 فئة.");
  if (yearsInput.length > 500) throw new Error("الحد الأقصى للسنوات الدراسية هو 500 سنة.");
  if (subjectsInput.length > 300) throw new Error("الحد الأقصى للمواد هو 300 مادة.");

  const categoryIds = new Set();
  const categoryNames = new Set();
  const categories = categoriesInput.map(item => {
    const id = cleanId(item?.id, categoryIds);
    const name = textValue(item?.name, "اسم الفئة", 140);
    const normalizedName = name.toLocaleLowerCase("ar");
    if (categoryNames.has(normalizedName)) throw new Error("اسم الفئة مستخدم بالفعل.");
    categoryNames.add(normalizedName);
    return {
      id,
      name,
      createdAt: cleanCreatedAt(item.createdAt, oldByType.categories.get(id)?.createdAt)
    };
  });

  const categoryNamesSet = new Set(categories.map(item => item.name));
  const removedCategoryStillUsed = (old.categories || []).find(category =>
    !categoryNamesSet.has(category.name) && yearsInput.some(year => String(year?.category || "") === category.name)
  );
  if (removedCategoryStillUsed) {
    throw new Error("لا يمكن حذف فئة مرتبطة بسنوات دراسية. انقل سنواتها أو احذفها أولاً.");
  }
  const yearIds = new Set();
  const years = yearsInput.map(item => {
    const id = cleanId(item?.id, yearIds);
    const name = textValue(item?.name, "اسم السنة الدراسية", 140);
    const category = textValue(item?.category, "فئة السنة الدراسية", 140);
    if (!categoryNamesSet.has(category)) {
      throw new Error("فئة السنة «" + category + "» غير موجودة. اختر فئة صحيحة أو انقل السنة إلى فئة أخرى.");
    }
    const color = String(item?.color || "#3b82f6").trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new Error("لون السنة الدراسية غير صحيح.");
    const oldItem = oldByType.years.get(id);
    return {
      id,
      name,
      category,
      color: color.toLowerCase(),
      imageText: textValue(item?.imageText || name.slice(0, 4), "اختصار الصورة", 12, false),
      imageData: cleanImage(item?.imageData),
      createdAt: cleanCreatedAt(item.createdAt, oldItem?.createdAt)
    };
  });

  const subjectIds = new Set();
  const subjects = subjectsInput.map(item => {
    const id = cleanId(item?.id, subjectIds);
    const name = textValue(item?.name, "اسم المادة", 140);
    const description = textValue(item?.description, "وصف المادة", 1500, false);
    return {
      id,
      name,
      description,
      createdAt: cleanCreatedAt(item.createdAt, oldByType.subjects.get(id)?.createdAt)
    };
  });

  return { categories, years, subjects };
}

async function readCurrent(collection) {
  const saved = await collection.findOne({ _id: "main" });
  return {
    categories: Array.isArray(saved?.categories) ? saved.categories : [],
    years: Array.isArray(saved?.years) ? saved.years : [],
    subjects: Array.isArray(saved?.subjects) ? saved.subjects : [],
    updatedAt: saved?.updatedAt || null
  };
}

module.exports = async function handler(req, res) {
  if (!["GET", "PUT"].includes(req.method)) {
    res.setHeader("Allow", "GET, PUT");
    return json(res, 405, { ok: false, message: "طريقة الطلب غير مدعومة." });
  }

  try {
    const academicPermission = req.method === "GET"
      ? { section: "الهيكل الأكاديمي", modules: ["فئات السنوات الدراسية", "السنوات الدراسية", "المواد"], action: "عرض" }
      : { section: "الهيكل الأكاديمي", modules: ["فئات السنوات الدراسية", "السنوات الدراسية", "المواد"], action: "تعديل" };
    const auth = await requireAdmin(req, academicPermission);
    if (!auth.ok) return json(res, auth.status, { ok: false, message: auth.message });

    const collection = auth.database.collection(COLLECTION);
    const current = await readCurrent(collection);

    if (req.method === "GET") {
      return json(res, 200, {
        ok: true,
        structure: {
          categories: current.categories,
          years: current.years,
          subjects: current.subjects
        },
        updatedAt: current.updatedAt
      });
    }

    let structure;
    try {
      structure = normalizeStructure(req.body?.structure, current);
    } catch (error) {
      return json(res, 400, { ok: false, message: error.message });
    }

    const updatedAt = new Date();
    await collection.updateOne(
      { _id: "main" },
      {
        $set: {
          ...structure,
          updatedAt,
          updatedBy: auth.admin._id
        },
        $setOnInsert: { createdAt: updatedAt }
      },
      { upsert: true }
    );

    return json(res, 200, {
      ok: true,
      message: "تم حفظ الهيكل الأكاديمي في قاعدة البيانات بنجاح.",
      structure,
      updatedAt
    });
  } catch (error) {
    console.error("admin academic structure failed:", error.message);
    return json(res, 500, {
      ok: false,
      message: "تعذر تحميل أو حفظ الهيكل الأكاديمي. تحقق من اتصال قاعدة البيانات."
    });
  }
};
