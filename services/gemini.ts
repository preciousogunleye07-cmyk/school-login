import { GoogleGenAI } from "@google/genai";
import { Submission } from "../types";

let aiClient: GoogleGenAI | null = null;

const getClient = () => {
  if (!aiClient) {
    if (!process.env.API_KEY) {
      // Avoid logging full process object or complex errors here
      console.error("API_KEY is missing from environment variables.");
      return null;
    }
    aiClient = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }
  return aiClient;
};

export const getMotivationalTip = async (): Promise<string> => {
  const client = getClient();
  if (!client) return "Stay focused and confident. You've got this.";

  try {
    const response = await client.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: "Generate a short, powerful, 1-sentence motivational tip for a professional employee about to take a staff assessment. Be encouraging but professional.",
    });
    return response.text || "Believe in your preparation.";
  } catch (error) {
    // Sanitize error log
    console.error("Gemini Error:", error instanceof Error ? error.message : String(error));
    return "Focus on the task at hand.";
  }
};

export const analyzeLogData = async (submissions: Submission[]): Promise<string> => {
  const client = getClient();
  if (!client) return "System online. Traffic normal.";

  // Take the last 10 logs to avoid token limits and keep it relevant
  const recentLogs = submissions.slice(0, 10).map(s => ({
    time: s.displayTime,
    status: s.status,
    hasCode: s.cCode !== 'Generating...' && s.cCode !== '---'
  }));

  const prompt = `
    Analyze this log data of users logging into an assessment portal: 
    ${JSON.stringify(recentLogs)}
    
    Provide a professional 2-sentence summary of the current traffic volume, success rate (status 'Access Granted'), and any potential issues. 
    Sound like a system administrator log entry.
  `;

  try {
    const response = await client.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text || "Analysis unavailable.";
  } catch (error) {
    // Sanitize error log
    console.error("Gemini Error:", error instanceof Error ? error.message : String(error));
    return "Unable to analyze system logs at this time.";
  }
};