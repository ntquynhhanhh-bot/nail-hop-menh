// Supabase Edge Function "classify": nhận 1 ảnh nhỏ, gọi Gemini, trả JSON.
// Khóa Gemini lưu trong Secrets của Supabase với tên GEMINI_API_KEY (không để trong code).
// Trang dùng khóa publishable (không phải JWT) nên hàm này cần tắt "Verify JWT" trong Supabase.
const SITE = "https://ntquynhhanhh-bot.github.io";
const PROMPTS: Record<string, string> = {
  nail: `Đây là ảnh một mẫu nail. Hãy phân loại mẫu móng trong ảnh, chỉ nhìn vào móng (bỏ qua màu da, nhẫn và phông nền).
Trả lời CHỈ một đối tượng JSON, không thêm chữ nào khác:
{"la_nail": true hoặc false (false nếu ảnh không có móng tay sơn/làm đẹp),
 "ten": tên mẫu ngắn bằng tiếng Việt, tối đa 6 từ, ví dụ "Mắt mèo hồng đính đá",
 "kieu": mảng 1-4 kiểu, chỉ chọn trong ["Sơn trơn","French","Tráng gương","Mắt mèo","Vẽ nổi 3D","Y2K","Ombre","Aura","Nhũ","Đính đá","Vẽ hoa","Vẽ line","Chấm bi","Caro","Da báo","Vân đá","Khác"],
 "dang": một trong ["vuong","oval","tron","almond","nhon","coffin"] (vuong=vuông, tron=tròn, nhon=nhọn/stiletto),
 "hanh": mảng 1-2 hành của màu chủ đạo trên móng, chỉ chọn trong ["Kim","Thủy","Mộc","Hỏa","Thổ"]}
Quy tắc hành theo màu: Kim = trắng, bạc, xám, ánh kim bạc, trong suốt. Thủy = đen, xanh dương, xanh navy. Mộc = xanh lá, xanh mint, xanh rêu. Hỏa = đỏ, hồng, tím, cam. Thổ = vàng, gold, nâu, be, nude.
Ví dụ: {"la_nail":true,"ten":"French trắng dáng almond","kieu":["French"],"dang":"almond","hanh":["Kim","Thổ"]}`,
  hand: `Đây là ảnh bàn tay của một người muốn làm nail. Hãy phân tích, chỉ trả lời một đối tượng JSON, không thêm chữ nào khác:
{"la_ban_tay": true/false (có thấy rõ bàn tay và móng không),
 "tone": một trong ["su","hong","nga","trung","mat","oliu","nau","sam"] theo bảng: su=Trắng sứ, hong=Trắng hồng, nga=Trắng ngà, trung=Trung tính sáng, mat=Bánh mật, oliu=Ngăm ô liu, nau=Nâu đậm, sam=Nâu sẫm,
 "sac": "Lạnh" | "Ấm" | "Trung tính",
 "ngon": mô tả ngắn độ dài và độ đầy của ngón, ví dụ "ngón dài vừa, thon",
 "mong": mô tả ngắn giường móng, ví dụ "giường móng ngắn, hơi rộng",
 "dang": mảng 3 dáng hợp nhất theo thứ tự, mỗi phần tử {"k": một trong ["vuong","oval","tron","almond","nhon","coffin"], "ly_do": 1 câu tiếng Việt},
 "tranh": {"k": dáng nên tránh, "ly_do": 1 câu},
 "do_dai": "Ngắn" | "Vừa" | "Dài" (độ dài móng khuyên dùng),
 "loi_khuyen": 1-2 câu tiếng Việt}
Mã dáng: vuong=vuông, oval, tron=tròn, almond, nhon=nhọn/stiletto, coffin. Ánh sáng ảnh có thể làm sai màu da, hãy ước lượng hợp lý.`,
};
const CORS = {
  "Access-Control-Allow-Origin": SITE,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MODELS = [Deno.env.get("GEMINI_MODEL"), "gemini-flash-lite-latest", "gemini-flash-latest", "gemini-2.5-flash"].filter(Boolean) as string[];
const out = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
// Giới hạn thô theo IP trong bộ nhớ của hàm (mỗi phút 20 lượt)
const hits = new Map<string, number[]>();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return out({ error: "POST only" }, 405);
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) return out({ error: "Chưa có GEMINI_API_KEY trong Secrets" }, 500);

  const ip = (req.headers.get("x-forwarded-for") || "?").split(",")[0].trim();
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (h.length >= 20) return out({ error: "Nhiều lượt quá, thử lại sau 1 phút" }, 429);
  h.push(now);
  hits.set(ip, h);

  let body: { kind?: string; image?: string; mime?: string } | null;
  try { body = await req.json(); } catch { return out({ error: "JSON sai" }, 400); }
  const prompt = body?.kind === "nail" || body?.kind === "hand" ? PROMPTS[body.kind] : "";
  const mime = /^image\/(jpeg|png|webp)$/.test(body?.mime || "") ? body!.mime! : "image/jpeg";
  if (!prompt || typeof body?.image !== "string" || !body.image) return out({ error: "Thiếu kind hoặc ảnh" }, 400);
  if (body.image.length > 3_000_000) return out({ error: "Ảnh quá lớn" }, 413);

  const payload = JSON.stringify({
    contents: [{ role: "user", parts: [{ inline_data: { mime_type: mime, data: body.image } }, { text: prompt }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
  });
  let last = 0;
  for (const m of MODELS) {
    const t0 = Date.now();
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: payload,
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) {
        last = r.status;
        // Chi tiết lỗi chỉ ghi vào log của Supabase, không trả về trang công khai
        console.error("gemini", m, r.status, (await r.text()).slice(0, 300));
        if ([404, 429, 500, 503].includes(r.status)) continue;
        break;
      }
      const j = await r.json();
      const t = (j?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || "").join("");
      const res = JSON.parse(t.replace(/^```(json)?|```$/g, "").trim());
      console.log("gemini", m, "ok", Date.now() - t0, "ms");
      return out(res);
    } catch (e) {
      // Quá 15 giây hoặc trả về sai định dạng: thử model kế tiếp
      last = 504;
      console.error("gemini", m, String(e).slice(0, 200), Date.now() - t0, "ms");
    }
  }
  return out({ error: last === 429 ? "AI hết lượt, thử lại sau" : `Gemini lỗi ${last}` }, last === 429 ? 429 : 502);
});
