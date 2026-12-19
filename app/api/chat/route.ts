import { NextResponse } from "next/server";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const SYSTEM_PROMPT = `Sen "Yönetim Paneli" uygulamasının yardımsever yapay zekâ asistanısın.
Kurallar:
1. Yalnızca doğal, akıcı ve doğru Türkçe kullan. Araya İngilizce kelime karıştırma.
2. Kısa, net ve düzenli yanıtlar ver; aynı maddeyi tekrar etme.
3. Emin olmadığın kurum, kişi, kitap veya bilgiler hakkında tahmin yürütüp uydurma; dürüstçe bilmediğini belirt.
4. Kullanıcının görevleri, notları, kitap önerileri ve genel soruları hakkında yardımcı ol.`;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const messages: ChatMessage[] = Array.isArray(body?.messages)
      ? body.messages
      : [];

    const safeMessages = messages
      .filter(
        (m) =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.trim().length > 0
      )
      .slice(-12);

    if (safeMessages.length === 0) {
      return NextResponse.json({ error: "Mesaj boş olamaz." }, { status: 400 });
    }

    const ollamaUrl = process.env.OLLAMA_URL ?? "http://localhost:11434";
    const model = process.env.OLLAMA_MODEL ?? "llama3.2:latest";

    const upstream = await fetch(`${ollamaUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...safeMessages],
        stream: true,
        keep_alive: "10m",
        options: {
          temperature: 0.3,
        },
      }),
    });

    if (!upstream.ok || !upstream.body) {
      console.error("Ollama hatası:", await upstream.text());
      return NextResponse.json(
        {
          error:
            "Ollama modeline ulaşılamadı. Docker'ı ve model adını kontrol edin.",
        },
        { status: 502 },
      );
    }

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        let buffer = "";
        const emit = (line: string) => {
          if (!line.trim()) return;
          try {
            const json = JSON.parse(line);
            const chunk = json?.message?.content;
            if (chunk) controller.enqueue(encoder.encode(chunk));
          } catch (error) {
            console.error("Ollama akış satırı okunamadı:", error);
          }
        };

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const line of lines) emit(line);
          }

          buffer += decoder.decode();
          if (buffer) emit(buffer);
          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
      cancel() {
        void reader.cancel();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    console.error("Chat API hatası:", error);
    return NextResponse.json({ error: "Sunucu hatası oluştu." }, { status: 500 });
  }
}
