import { NextResponse } from "next/server";

type TaskItem = {
  id: string;
  title: string;
  description: string;
  category: "Kitap" | "Ders" | "İş" | "Kişisel";
};

type ToolCall = {
  function?: {
    name?: string;
    arguments?: Record<string, unknown> | string;
  };
};

const tasksStore: TaskItem[] = [
  {
    id: "1",
    title: "BTK Eğitim",
    description: "Öğrenme ve deneyimleme",
    category: "Ders",
  },
];

const TOOLS = [
  {
    type: "function",
    function: {
      name: "list_tasks",
      description: "Kullanıcının mevcut tüm görev ve kitap kayıtlarını getirir.",
      parameters: {
        type: "object",
        properties: {
          category: {
            type: "string",
            enum: ["Kitap", "Ders", "İş", "Kişisel"],
            description: "İsteğe bağlı kategori filtresi.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_task",
      description: "Görevler listesine yeni bir görev veya kitap kaydı ekler.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Kaydın başlığı" },
          description: { type: "string", description: "Kısa açıklama" },
          category: {
            type: "string",
            enum: ["Kitap", "Ders", "İş", "Kişisel"],
            description: "Kaydın kategorisi",
          },
        },
        required: ["title", "category"],
      },
    },
  },
];

function parseArguments(
  argumentsValue: string | Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (typeof argumentsValue === "string") {
    try {
      return JSON.parse(argumentsValue) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  return argumentsValue ?? {};
}

function executeTool(name: string, args: Record<string, unknown>) {
  if (name === "list_tasks") {
    const category = args.category as TaskItem["category"] | undefined;
    const items = category
      ? tasksStore.filter((task) => task.category === category)
      : tasksStore;
    return { count: items.length, items };
  }

  if (name === "add_task") {
    const category = args.category as TaskItem["category"] | undefined;
    const newItem: TaskItem = {
      id: String(Date.now()),
      title: String(args.title ?? "Başlıksız"),
      description: String(args.description ?? ""),
      category: category ?? "Kişisel",
    };
    tasksStore.push(newItem);
    return { status: "added", item: newItem };
  }

  return { error: "Bilinmeyen araç" };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = body?.message;
    if (!message || typeof message !== "string") {
      return NextResponse.json({ error: "message zorunlu." }, { status: 400 });
    }

    const ollamaUrl = process.env.OLLAMA_URL ?? "http://localhost:11434";
    const model = process.env.OLLAMA_MODEL ?? "llama3.2:latest";

    const messages: Record<string, unknown>[] = [
      {
        role: "system",
        content:
          "Sen bir görev yönetimi AI agent'ısın. Yalnızca doğal Türkçe yanıt ver. Kayıt sorulursa list_tasks, yeni kayıt eklenmesi istenirse add_task aracını kullan. Bilgi uydurma.",
      },
      { role: "user", content: message },
    ];

    const firstRes = await fetch(`${ollamaUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        tools: TOOLS,
        stream: false,
        keep_alive: "10m",
        options: { temperature: 0.2 },
      }),
    });

    if (!firstRes.ok) {
      return NextResponse.json(
        { error: "Ollama yanıt vermedi." },
        { status: 502 },
      );
    }

    const firstData = await firstRes.json();
    const assistantMsg = firstData.message;
    const toolCalls: ToolCall[] = assistantMsg?.tool_calls ?? [];

    if (toolCalls.length === 0) {
      return NextResponse.json({
        reply: assistantMsg?.content ?? "",
        toolsUsed: [],
        tasks: tasksStore,
      });
    }

    messages.push(assistantMsg);
    const toolsUsed: string[] = [];

    for (const call of toolCalls) {
      const toolName = call.function?.name;
      if (!toolName) continue;

      const toolArgs = parseArguments(call.function?.arguments);
      const result = executeTool(toolName, toolArgs);
      toolsUsed.push(toolName);

      messages.push({
        role: "tool",
        tool_name: toolName,
        content: JSON.stringify(result),
      });
    }

    const finalRes = await fetch(`${ollamaUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        keep_alive: "10m",
        options: { temperature: 0.2 },
      }),
    });

    const finalData = await finalRes.json();

    return NextResponse.json({
      reply: finalData?.message?.content ?? "",
      toolsUsed,
      tasks: tasksStore,
    });
  } catch (error) {
    console.error("Agent hatası:", error);
    return NextResponse.json(
      { error: "Agent hatası oluştu." },
      { status: 500 },
    );
  }
}
