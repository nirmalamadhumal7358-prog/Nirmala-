import OpenAI from "openai";

const apiKey = process.env.OPENAI_API_KEY;

export const getOpenAIResponse = async (prompt: string, history: { role: 'user' | 'assistant', content: string }[] = []) => {
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set");
  }

  const openai = new OpenAI({
    apiKey: apiKey,
    dangerouslyAllowBrowser: true // Required for client-side usage
  });

  const messages: any[] = [
    { role: "system", content: "You are Luna, a friendly AI assistant. Respond in a helpful and conversational manner. Use Sinhala when appropriate, especially if the user speaks in Sinhala." },
    ...history.map(msg => ({
      role: msg.role,
      content: msg.content
    })),
    { role: "user", content: prompt }
  ];

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // Using gpt-4o as it's modern and fast
      messages: messages,
    });

    return response.choices[0].message.content || "I couldn't generate a response.";
  } catch (error) {
    console.error("OpenAI API Error:", error);
    return "Sorry, I encountered an error processing your request with OpenAI.";
  }
};
