import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

export class GeminiService {
  /**
   * Extracts text from an image using Gemini.
   * Following the guideline to initialize GoogleGenAI with {apiKey: process.env.API_KEY}
   * and create the instance right before making the API call.
   */
  async extractTextFromImage(base64Image: string): Promise<string> {
    // Correct initialization as per Google GenAI coding guidelines
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: base64Image.split(',')[1],
            },
          },
          {
            text: 'You are a high-speed text recognition assistant. Please extract the main question or sentence visible in this image. Only return the text of the question, nothing else. If multiple are present, return the clearest one.'
          }
        ]
      },
    });

    // Access the .text property directly as it is a getter, not a method
    return response.text?.trim() || "";
  }
}