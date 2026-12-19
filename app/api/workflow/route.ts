import { NextResponse } from "next/server";

type WorkflowInput = {
  title: string;
  description?: string;
  category: "Kitap" | "Ders" | "İş" | "Kişisel";
};

async function askOllama(prompt: string): Promise<string> {
  const ollamaUrl = process.env.OLLAMA_URL ?? "http://localhost:11434";
  const model = process.env.OLLAMA_MODEL ?? "llama3.2:latest";

  const response = await fetch(`${ollamaUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      keep_alive: "10m",
      options: { temperature: 0.3 },
      messages: [
        {
          role: "system",
          content:
            "Yalnızca doğal Türkçe yaz, İngilizce kelime karıştırma. Kısa ve net ol.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error("Ollama yanıt vermedi.");
  }

  const data = await response.json();
  return data?.message?.content?.trim() ?? "";
}

export async function POST(request: Request) {
  try {
    const body: Partial<WorkflowInput> = await request.json();
    const title = body.title?.trim();
    const description = body.description?.trim() ?? "";
    const category = body.category;

    if (!title || !category) {
      return NextResponse.json(
        { error: "title ve category alanları zorunludur." },
        { status: 400 },
      );
    }

    const steps: string[] = [`Girdi alındı: "${title}" (${category})`];
    let aiUsed = false;
    let suggestion = "";

    if (category === "Kitap") {
      steps.push("Koşul sağlandı: Kitap -> AI okuma önerisi üretiliyor");
      aiUsed = true;
      suggestion = await askOllama(
        `"${title}" kitabı/kaydı (${description}) için 1 cümlelik Türkçe okuma ipucu veya motivasyon notu yaz.`,
      );
      steps.push("Çıktı üretildi");
    } else if (category === "Ders") {
      steps.push("Koşul sağlandı: Ders -> AI çalışma adımları üretiliyor");
      aiUsed = true;
      suggestion = await askOllama(
        `"${title}" ders konusu (${description}) için en fazla 2 maddelik kısa Türkçe çalışma adımı yaz.`,
      );
      steps.push("Çıktı üretildi");
    } else {
      steps.push("Koşul: AI adımı atlandı (standart kayıt)");
      suggestion = `"${title}" kaydı ${category} kategorisi için hazır.`;
      steps.push("Çıktı üretildi");
    }

    return NextResponse.json({
      category,
      aiUsed,
      suggestion,
      steps,
    });
  } catch (error) {
    console.error("Workflow hatası:", error);
    return NextResponse.json(
      { error: "Workflow çalıştırılırken hata oluştu." },
      { status: 500 },
    );
  }
}
