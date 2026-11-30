// ============================================================================
// Supabase Edge Function: samanera-r-chat
// Powers "สามเณรอาร์ (Samanera R)" across ALL pages of Wat Nongwang Wittaya School
// Uses official @google/genai SDK (Interactions API)
//   - Text & Chat: gemini-4-hydrogen (overrideable via GEMINI_MODEL secret)
//   - Image Generation: gemini-nano-banana-2.1 (when user asks to draw/create image)
//   - Visual Media Retrieval: pulls real photos from Supabase (site_settings, news,
//     achievements, university_admissions) for Chat, Daily News & University Cards!
// ============================================================================

import { GoogleGenAI } from "npm:@google/genai@^3.5.0";
import { createClient } from "npm:@supabase/supabase-js@^2.49.0";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function getThailandDateKey() {
  const now = new Date();
  const th = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return th.toISOString().slice(0, 10);
}

function isHttpUrl(v: unknown): v is string {
  return typeof v === "string" && /^https?:\/\//i.test(v.trim());
}

const DAILY_NEWS_SCHEMA = {
  type: "object",
  properties: {
    cat_th: { type: "string" },
    cat_en: { type: "string" },
    angle_th: { type: "string" },
    angle_en: { type: "string" },
    title_th: { type: "string" },
    title_en: { type: "string" },
    summary_th: { type: "string" },
    summary_en: { type: "string" },
    paragraphs_th: { type: "array", items: { type: "string" } },
    paragraphs_en: { type: "array", items: { type: "string" } },
    quote: { type: "string" },
    image_index: { type: "integer", description: "0-based index of the most relevant school photo from the provided gallery list, or -1 if none fit" },
    cta_label_th: { type: "string" },
    cta_label_en: { type: "string" },
    cta_href: {
      type: "string",
      enum: [
        "student-portal/index.html",
        "university-admission/index.html",
        "admission/index.html",
        "alumni/index.html",
        "donation/index.html",
        "news/index.html",
        "about/index.html",
        "achievements/index.html",
      ],
    },
  },
  required: [
    "cat_th", "cat_en", "angle_th", "angle_en",
    "title_th", "title_en", "summary_th", "summary_en",
    "paragraphs_th", "paragraphs_en", "quote", "image_index",
    "cta_label_th", "cta_label_en", "cta_href",
  ],
};

interface MediaItem {
  url: string;
  caption: string;
  tag: string;
  href: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY")?.trim();
    const model = Deno.env.get("GEMINI_MODEL")?.trim() || "gemini-4-hydrogen";
    const imageModel = Deno.env.get("GEMINI_IMAGE_MODEL")?.trim() || "gemini-nano-banana-2.1";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

    const payload = await req.json().catch(() => ({}));
    const action = String(payload?.action || "chat");

    if (action === "health") {
      return jsonResponse({ ok: Boolean(geminiApiKey), model, imageModel, configured: Boolean(geminiApiKey) });
    }

    if (!geminiApiKey) {
      return jsonResponse({ error: "GEMINI_API_KEY secret is not configured in Supabase Edge Functions." }, 503);
    }

    const ai = new GoogleGenAI({ apiKey: geminiApiKey });
    const sb = supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey) : null;

    // Fetch live school context + real image library from Supabase
    let schoolName = "โรงเรียนวัดหนองแวงวิทยา (Wat Nongwang Wittaya School)";
    let schoolPhone = "";
    let schoolAddress = "วัดหนองแวง พระอารามหลวง จังหวัดขอนแก่น";
    let uniListText = "";
    let donationText = "";
    const mediaPool: MediaItem[] = [];
    const uniImages: MediaItem[] = [];
    const awardImages: MediaItem[] = [];
    const newsImages: MediaItem[] = [];

    if (sb) {
      const [settingsRes, uniRes, donRes, newsRes, achRes] = await Promise.allSettled([
        sb.from("site_settings").select("data").eq("id", 1).maybeSingle(),
        sb.from("university_admissions")
          .select("university_name,faculty,program_name,admission_round,status,end_date,cover_image_url,logo_url")
          .eq("published", true)
          .order("featured", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(8),
        sb.from("donation_settings")
          .select("bank_name,bank_account_name,bank_account_no,promptpay,banner_url,qr_image_url")
          .eq("id", 1)
          .maybeSingle(),
        sb.from("news")
          .select("title,image_url,category")
          .eq("published", true)
          .order("created_at", { ascending: false })
          .limit(6),
        sb.from("achievements")
          .select("title,year,image_url")
          .eq("published", true)
          .order("created_at", { ascending: false })
          .limit(6),
      ]);

      if (settingsRes.status === "fulfilled" && settingsRes.value.data?.data) {
        const d = settingsRes.value.data.data;
        if (d.info) {
          schoolName = d.info.nameTh || schoolName;
          schoolPhone = d.info.phone || "";
          schoolAddress = d.info.address || schoolAddress;
          if (isHttpUrl(d.info.directorImage)) {
            mediaPool.push({ url: d.info.directorImage, caption: d.info.directorName || "ผู้อำนวยการโรงเรียน", tag: "school", href: "about/index.html" });
          }
        }
        if (Array.isArray(d.heroSlides)) {
          d.heroSlides.forEach((s: { img?: string; url?: string; title?: string }) => {
            const u = s?.img || s?.url;
            if (isHttpUrl(u)) mediaPool.push({ url: u, caption: s?.title || schoolName, tag: "school", href: "index.html" });
          });
        }
        if (Array.isArray(d.promoSlides)) {
          d.promoSlides.forEach((s: { img?: string; url?: string; title?: string }) => {
            const u = s?.img || s?.url;
            if (isHttpUrl(u)) mediaPool.push({ url: u, caption: s?.title || "ภาพประชาสัมพันธ์โรงเรียน", tag: "promo", href: "index.html" });
          });
        }
      }

      if (uniRes.status === "fulfilled" && Array.isArray(uniRes.value.data) && uniRes.value.data.length) {
        uniListText = uniRes.value.data
          .map((u: Record<string, string>) =>
            `- ${u.university_name} (${u.status || "open"}): ${u.program_name || u.faculty || u.admission_round || ""}${u.end_date ? ` [ปิดรับ ${u.end_date}]` : ""}`
          )
          .join("\n");
        uniRes.value.data.forEach((u: Record<string, string>) => {
          const img = isHttpUrl(u.cover_image_url) ? u.cover_image_url : (isHttpUrl(u.logo_url) ? u.logo_url : "");
          if (img) {
            const item: MediaItem = { url: img, caption: `${u.university_name}${u.admission_round ? ` • ${u.admission_round}` : ""}`, tag: "university", href: "university-admission/index.html" };
            uniImages.push(item);
            mediaPool.push(item);
          }
        });
      }

      if (donRes.status === "fulfilled" && donRes.value.data) {
        const d = donRes.value.data;
        if (d.bank_account_no) {
          donationText = `บัญชีรับบริจาค: ${d.bank_name || ""} ชื่อบัญชี ${d.bank_account_name || ""} เลขที่ ${d.bank_account_no}${d.promptpay ? ` (PromptPay: ${d.promptpay})` : ""}`;
        }
        if (isHttpUrl(d.qr_image_url)) {
          mediaPool.push({ url: d.qr_image_url, caption: "QR Code ร่วมทำบุญโรงเรียน", tag: "donation", href: "donation/form/index.html" });
        }
      }

      if (newsRes.status === "fulfilled" && Array.isArray(newsRes.value.data)) {
        newsRes.value.data.forEach((n: Record<string, string>) => {
          if (isHttpUrl(n.image_url)) {
            const item: MediaItem = { url: n.image_url, caption: n.title || "ข่าวสารโรงเรียน", tag: "news", href: "news/index.html" };
            newsImages.push(item);
            mediaPool.push(item);
          }
        });
      }

      if (achRes.status === "fulfilled" && Array.isArray(achRes.value.data)) {
        achRes.value.data.forEach((a: Record<string, string>) => {
          if (isHttpUrl(a.image_url)) {
            const item: MediaItem = { url: a.image_url, caption: `${a.title || "ผลงานนักเรียน"}${a.year ? ` (ปี ${a.year})` : ""}`, tag: "achievement", href: "achievements/index.html" };
            awardImages.push(item);
            mediaPool.push(item);
          }
        });
      }
    }

    // ========================================================================
    // ACTION 1: AUTONOMOUS UNIQUE DAILY NEWS (WITH REAL OR AI COVER IMAGE)
    // ========================================================================
    if (action === "daily_news") {
      const today = getThailandDateKey();
      const forceRefresh = Boolean(payload?.forceRefresh);
      const wanPhraLine = String(payload?.wanPhraLine || "");

      if (sb && !forceRefresh) {
        const { data: cached } = await sb
          .from("samanera_r_daily_news")
          .select("*")
          .eq("news_date", today)
          .maybeSingle();
        if (cached) {
          return jsonResponse({ ok: true, source: "gemini-cached", article: cached });
        }
      }

      let recentTitles = "";
      if (sb) {
        const { data: recents } = await sb
          .from("samanera_r_daily_news")
          .select("news_date,title_th")
          .order("news_date", { ascending: false })
          .limit(14);
        if (Array.isArray(recents) && recents.length) {
          recentTitles = recents.map((r: { news_date: string; title_th: string }) => `- [${r.news_date}] ${r.title_th}`).join("\n");
        }
      }

      const galleryPrompt = mediaPool.length
        ? mediaPool.slice(0, 12).map((m, i) => `[${i}] (${m.tag}) ${m.caption}`).join("\n")
        : "(ไม่มีภาพในคลัง)";

      const newsSystemPrompt = `คุณคือ "สามเณรอาร์ (Samanera R)" ผู้ช่วย AI ประจำเว็บไซต์ ${schoolName}
หน้าที่ของคุณคือเขียน "ข่าวสาร/บทความรายวันประจำหน้าแรก" ที่สดใหม่ สร้างสรรค์ มีประโยชน์ และเลือกหมายเลขภาพประกอบที่เข้ากับบทความมากที่สุดจากคลังภาพ (image_index) ส่งคืนเป็น JSON ตาม schema เท่านั้น`;

      const newsPrompt = `สร้างข่าวสารรายวันประจำวันที่ ${today} แบบไม่ซ้ำกัน
ข้อมูลบริบทโรงเรียน:
- โรงเรียน: ${schoolName} (โรงเรียนพระปริยัติธรรม แผนกสามัญศึกษา เรียนฟรี 100% ม.1–ม.6)
${wanPhraLine ? `- วันพระ: ${wanPhraLine}` : ""}
${uniListText ? `- ประกาศรับสมัครมหาวิทยาลัยที่เปิดอยู่:\n${uniListText}` : ""}
${recentTitles ? `- หัวข้อที่เคยเขียนไปแล้วใน 14 วันล่าสุด (ห้ามซ้ำ):\n${recentTitles}` : ""}
- คลังภาพประกอบที่เลือกใช้ได้ (ใส่เลข index ลงใน image_index):
${galleryPrompt}
${forceRefresh ? `- ผู้ใช้กดสร้างข่าวใหม่เพิ่มเติม ให้เลือกประเด็นใหม่ที่น่าสนใจ (Seed: ${Date.now()})` : ""}`;

      const interaction = await ai.interactions.create({
        model,
        system_instruction: newsSystemPrompt,
        input: newsPrompt,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: DAILY_NEWS_SCHEMA,
        },
      });

      const parsed = JSON.parse(interaction.output_text || "{}");
      const edition = `SR-${today.replace(/-/g, "")}-${Math.floor(100 + Math.random() * 899)}`;

      // Pick matched school photo from gallery
      let chosenImageUrl = "";
      const idx = Number(parsed.image_index);
      if (Number.isInteger(idx) && idx >= 0 && mediaPool[idx]?.url) {
        chosenImageUrl = mediaPool[idx].url;
      } else if (mediaPool.length) {
        chosenImageUrl = mediaPool[Math.floor(Math.random() * mediaPool.length)].url;
      }

      const record = {
        news_date: today,
        edition,
        cat_th: parsed.cat_th || "ข่าวสารรายวัน",
        cat_en: parsed.cat_en || "Daily Brief",
        angle_th: parsed.angle_th || "สรุปเด่นโดยสามเณรอาร์",
        angle_en: parsed.angle_en || "Curated by Samanera R",
        title_th: parsed.title_th || "ข่าวสารประจำวันจากสามเณรอาร์",
        title_en: parsed.title_en || "Daily Brief from Samanera R",
        summary_th: parsed.summary_th || "",
        summary_en: parsed.summary_en || "",
        paragraphs_th: Array.isArray(parsed.paragraphs_th) ? parsed.paragraphs_th : [],
        paragraphs_en: Array.isArray(parsed.paragraphs_en) ? parsed.paragraphs_en : [],
        quote: parsed.quote || "",
        image_url: chosenImageUrl,
        cta_label_th: parsed.cta_label_th || "ดูเพิ่มเติม",
        cta_label_en: parsed.cta_label_en || "Explore",
        cta_href: parsed.cta_href || "news/index.html",
        model_used: model,
      };

      if (sb && !forceRefresh) {
        await sb.from("samanera_r_daily_news").upsert(record, { onConflict: "news_date" }).catch(() => {});
      }

      return jsonResponse({ ok: true, source: "gemini-live", article: record });
    }

    // ========================================================================
    // ACTION 2: UNLIMITED FREE-FORM MULTI-TURN CHAT + VISUAL IMAGE SUPPORT
    // ========================================================================
    const message = String(payload?.message || "").trim();
    if (!message) {
      return jsonResponse({ error: "Message is required." }, 400);
    }

    const lang = payload?.lang === "en" ? "en" : "th";
    const pageKey = String(payload?.page || "home");
    const previousInteractionId = typeof payload?.previousInteractionId === "string" && payload.previousInteractionId.trim()
      ? payload.previousInteractionId.trim()
      : undefined;
    const studentCtx = payload?.studentContext || null;

    // 2A. If user explicitly asks Samanera R to draw/generate a custom illustration
    const wantsGeneratedImage = /(วาดรูป|วาดภาพ|สร้างภาพ|สร้างรูป|เจนรูป|เจนภาพ|generate\s+(?:an?\s+)?image|draw\s+(?:me\s+)?(?:an?\s+)?)/i.test(message);
    if (wantsGeneratedImage) {
      try {
        const imgInteraction = await ai.interactions.create({
          model: imageModel,
          input: `Create a clean, high-quality, wholesome, educational illustration for this request: ${message}`,
          store: false,
          response_format: { type: "image", mime_type: "image/jpeg" },
        });
        const imgObj = imgInteraction.output_image;
        if (imgObj?.data) {
          const dataUrl = `data:${imgObj.mime_type || "image/jpeg"};base64,${imgObj.data}`;
          return jsonResponse({
            ok: true,
            source: "gemini-image",
            model: imageModel,
            interactionId: previousInteractionId || null,
            reply: lang === "en"
              ? `Here is the illustration I created for you! Tap the image to view it full-screen.`
              : `น้องเณรอาร์วาดภาพประกอบให้เรียบร้อยแล้วครับ แตะที่รูปเพื่อขยายดูเต็มจอได้เลยครับ`,
            images: [{ url: dataUrl, caption: message.slice(0, 80) }],
          });
        }
      } catch (imgErr) {
        console.warn("Image generation fallback to text:", imgErr);
      }
    }

    // 2B. Select matching real images from school Supabase library when relevant
    const qLower = message.toLowerCase();
    let attachedImages: MediaItem[] = [];
    if (/มหาลัย|มหาวิทยาลัย|ศึกษาต่อ|tcas|คณะ|university|college/.test(qLower)) {
      attachedImages = uniImages.slice(0, 3);
    } else if (/ผลงาน|รางวัล|เกียรติคุณ|achievement|award/.test(qLower)) {
      attachedImages = awardImages.slice(0, 3);
    } else if (/ข่าว|กิจกรรม|news|event/.test(qLower)) {
      attachedImages = newsImages.slice(0, 3);
    } else if (/ทำบุญ|บริจาค|qr|สแกน|donate/.test(qLower)) {
      attachedImages = mediaPool.filter(m => m.tag === "donation").slice(0, 2);
    } else if (/รูป|ภาพ|บรรยากาศ|โรงเรียน|ผอ|photo|picture|image|campus/.test(qLower)) {
      attachedImages = mediaPool.slice(0, 3);
    }

    const studentBlock = studentCtx?.loggedIn
      ? `\nบริบทนักเรียนที่กำลังล็อกอินอยู่ใน Student Portal ขณะนี้:
- ชื่อ: ${studentCtx.name || "-"} | ระดับชั้น: ${studentCtx.cls || "-"}
- วันนี้ (${studentCtx.day || "วันนี้"}) มี ${studentCtx.count || 0} คาบเรียน
- รายการตารางเรียนวันนี้: ${studentCtx.schedText || "ไม่มีข้อมูล"}
- กำหนดการสอบที่กำลังจะมาถึง: ${studentCtx.examText || "ไม่มีข้อมูล"}`
      : "";

    const chatSystemPrompt = `คุณคือ "สามเณรอาร์ (Samanera R)" ผู้ช่วย AI ประจำเว็บไซต์ ${schoolName} (${schoolAddress}${schoolPhone ? `, โทร. ${schoolPhone}` : ""})

บุคลิกและสไตล์การตอบ:
- สุภาพ อ่อนน้อม ฉลาดรอบรู้ และเป็นกันเอง (ในภาษาไทยแทนตัวเองว่า "กระผม" หรือ "น้องเณรอาร์" ลงท้ายด้วย "ครับ")
- ตอบคำถามได้ **อิสระสูงสุดทุกเรื่อง** ไม่จำกัดเฉพาะเรื่องโรงเรียน เช่น ติวการบ้านทุกวิชา (คณิต วิทย์ อังกฤษ ไทย สังคม คอมพิวเตอร์ เขียนโค้ด), แปลและอธิบายบาลี–ธรรมศึกษา, ช่วยเขียนเรียงความ/บทความ/พอร์ตโฟลิโอ, วางแผนอ่านหนังสือ, แนะแนวมหาวิทยาลัย, ตอบความรู้รอบตัว
- ตอบด้วยภาษาเดียวกับที่ผู้ใช้ถาม (ค่าเริ่มต้น: ${lang === "en" ? "English" : "ภาษาไทย"})
- หากระบบแนบภาพประกอบจากคลังข้อมูลโรงเรียนไปพร้อมคำตอบด้วย ให้กล่าวถึงอย่างเป็นธรรมชาติ
- จัดรูปแบบคำตอบให้อ่านง่าย กระชับ ใช้หัวข้อย่อยชัดเจน

ข้อมูลจริงของโรงเรียนวัดหนองแวงวิทยา:
- โรงเรียนพระปริยัติธรรม แผนกสามัญศึกษา เปิดสอนระดับ ม.1–ม.6 เรียนฟรี 100% พร้อมภัตตาหาร ที่พัก และหลักสูตรควบคู่ธรรม–บาลี
- ผู้ใช้กำลังเปิดหน้าเว็บ: ${pageKey}
${donationText ? `- ${donationText}` : ""}
${uniListText ? `\nประกาศรับสมัครมหาวิทยาลัยที่เปิดอยู่ในระบบขณะนี้:\n${uniListText}` : ""}${studentBlock}`;

    const interaction = await ai.interactions.create({
      model,
      system_instruction: chatSystemPrompt,
      input: message,
      ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {}),
    });

    return jsonResponse({
      ok: true,
      source: "gemini-live",
      model,
      interactionId: interaction.id || null,
      reply: interaction.output_text || "",
      images: attachedImages.map(m => ({ url: m.url, caption: m.caption, href: m.href })),
    });
  } catch (err) {
    console.error("samanera-r-chat error:", err);
    return jsonResponse({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
