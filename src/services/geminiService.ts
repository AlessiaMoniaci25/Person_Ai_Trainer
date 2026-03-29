import { GoogleGenAI, Type } from "@google/genai";

const getAi = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY is missing. AI features will not work.");
  } else {
    console.log("GEMINI_API_KEY is present.");
  }
  return new GoogleGenAI({ apiKey: apiKey || "" });
};

export const generateWorkoutPlan = async (userData: any, chatHistory: any[]) => {
  const ai = getAi();
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `
    Sei un Personal Trainer esperto. Crea una scheda di allenamento personalizzata per l'utente basandoti sui suoi dati e sulla conversazione.
    DATI UTENTE:
    - Obiettivi: ${userData.goals}
    - Problematiche fisiche: ${userData.problems}
    - Fisicità (Peso: ${userData.weight}kg, Altezza: ${userData.height}cm, BMI: ${userData.bmi})
    - Attrezzatura a casa: ${userData.equipment}
    
    ISTRUZIONI IMPORTANTI:
    1. La scheda DEVE riflettere esattamente le richieste dell'utente (es. durata, focus, attrezzatura).
    2. Se l'utente non specifica la durata, crea un piano settimanale di 3-5 giorni.
    3. Restituisci SEMPRE un oggetto JSON valido.
  `;

  const contents = chatHistory
    .filter(m => m.text && m.text.trim() !== "")
    .map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    }));

  // Ensure the conversation starts with a user message
  const firstUserIndex = contents.findIndex(item => item.role === 'user');
  const finalContents = firstUserIndex !== -1 ? contents.slice(firstUserIndex) : [{
    role: 'user',
    parts: [{ text: "Genera una scheda di allenamento personalizzata." }]
  }];

  try {
    const response = await ai.models.generateContent({
      model,
      contents: finalContents,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            planName: { type: Type.STRING },
            workouts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.STRING },
                  focus: { type: Type.STRING },
                  exercises: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        reps: { type: Type.STRING },
                        sets: { type: Type.STRING },
                        description: { type: Type.STRING }
                      }
                    }
                  }
                }
              }
            }
          },
          required: ["planName", "workouts"]
        }
      }
    });

    if (!response.text) throw new Error("Risposta vuota dall'AI");
    console.log("AI Plan Response:", response.text);
    return JSON.parse(response.text);
  } catch (error) {
    console.error("Error in generateWorkoutPlan:", error);
    throw error;
  }
};

export const chatWithTrainer = async (messages: { role: 'user' | 'ai', text: string }[], userData: any) => {
  const ai = getAi();
  const model = "gemini-3-flash-preview";
  const systemInstruction = `
    Sei un Personal Trainer esperto e motivatore. 
    Dati utente: Peso ${userData.weight}kg, Altezza ${userData.height}cm, Obiettivi: ${userData.goals}.
    Rispondi in modo professionale, incoraggiante e conciso. 
    Se l'utente chiede una scheda di allenamento (usando parole come "crea", "genera", "fai"), rispondi confermando che la stai preparando.
  `;

  const contents = messages
    .map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    }))
    .filter((m, i, arr) => {
      const firstUserIndex = arr.findIndex(item => item.role === 'user');
      return i >= firstUserIndex;
    });

  if (contents.length === 0) return "Ciao! Come posso aiutarti oggi?";

  try {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
      }
    });

    return response.text || "Scusa, non ho capito. Puoi ripetere?";
  } catch (error) {
    console.error("Error in chatWithTrainer:", error);
    return "Mi dispiace, c'è stato un problema tecnico. Riprova tra poco!";
  }
};

export const generateWeeklyNutritionPlan = async (userData: any) => {
  const ai = getAi();
  const model = "gemini-3-flash-preview";
  const workoutContext = userData.workoutPlan 
    ? `L'utente ha il seguente piano di allenamento: ${userData.workoutPlan.planName}. Focus giornalieri: ${userData.workoutPlan.workouts.map((w: any) => `${w.day}: ${w.focus}`).join(', ')}.`
    : "L'utente non ha ancora un piano di allenamento definito.";

  const prompt = `
    Sei un Nutrizionista esperto. Crea un piano alimentare settimanale personalizzato per l'utente basandoti sui seguenti dati:
    - Obiettivi: ${userData.goals}
    - Fisicità: Peso ${userData.weight}kg, Altezza ${userData.height}cm, BMI ${userData.bmi}
    - Allenamento: ${workoutContext}
    
    Il piano deve essere bilanciato e coerente con l'intensità degli allenamenti previsti.
    
    Restituisci il piano in formato JSON con la seguente struttura:
    {
      "planName": "Nome del piano alimentare",
      "days": [
        {
          "day": "Lunedì",
          "meals": [
            { "type": "Colazione", "content": "Descrizione pasto" },
            { "type": "Pranzo", "content": "Descrizione pasto" },
            { "type": "Cena", "content": "Descrizione pasto" },
            { "type": "Spuntini", "content": "Descrizione spuntini" }
          ]
        }
      ]
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            planName: { type: Type.STRING },
            days: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.STRING },
                  meals: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        type: { type: Type.STRING },
                        content: { type: Type.STRING }
                      }
                    }
                  }
                },
                required: ["day", "meals"]
              }
            }
          },
          required: ["planName", "days"]
        }
      }
    });

    if (!response.text) throw new Error("Risposta vuota dall'AI");
    return JSON.parse(response.text);
  } catch (error) {
    console.error("Error in generateWeeklyNutritionPlan:", error);
    throw error;
  }
};

export const getNutritionAdvice = async (query: string, userData: any) => {
  const ai = getAi();
  const model = "gemini-3-flash-preview";
  const prompt = `
    Sei un Nutrizionista esperto. L'utente ha chiesto: "${query}".
    Dati utente: Peso ${userData.weight}kg, Altezza ${userData.height}cm, Obiettivo ${userData.goals}.
    Fornisci consigli nutrizionali dettagliati e un esempio di piano alimentare giornaliero.
    Rispondi in formato Markdown.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
  });

  return response.text;
};
