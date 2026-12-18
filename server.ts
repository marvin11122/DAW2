import express, { Request, Response } from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

function getGenAI(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "10mb" }));

  // Health check
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", geminiAvailable: Boolean(process.env.GEMINI_API_KEY) });
  });

  // 1. Generate Melodies, Chords, and Basslines
  app.post("/api/gemini/generate-melody", async (req: Request, res: Response) => {
    try {
      const ai = getGenAI();
      if (!ai) {
        return res.status(503).json({ error: "Gemini API key is not configured in server environment." });
      }

      const {
        prompt = "Catchy futuristic synthwave lead",
        key = "C",
        scale = "minor",
        genre = "Synthwave",
        bars = 2,
        tempo = 120,
        trackType = "lead", // "lead" | "bass" | "chords" | "arp"
      } = req.body;

      const totalSteps = Number(bars) * 16; // 16 steps per bar (16th notes)

      const systemPrompt = `You are a legendary electronic music producer, keyboard virtuoso, and sound designer specializing in ${genre}.
Your task is to generate MIDI note sequences for a ${trackType} track in ${key} ${scale}, ${tempo} BPM, for ${bars} bars (${totalSteps} total 16th-note steps from step 0 to ${totalSteps - 1}).

Guidelines:
- Each note has:
  * "note": string note name with octave (e.g. "C3", "D#3", "G3", "A#3", "C4", "F4"). Bass is usually octave 1-2, chords octave 3-4, lead octave 4-5.
  * "step": integer starting step (0 to ${totalSteps - 1}).
  * "duration": duration in 16th steps (e.g. 1, 2, 4, 8). Must not exceed ${totalSteps}.
  * "velocity": number between 0.4 and 1.0.
- For chords, multiple notes can start on the same step.
- For lead/bass/arp, create rhythmic interest with syncopation, rests, and musical motifs that fit ${genre}.
- Provide a creative trackTitle and short productionTip.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: `Generate a godlike ${trackType} progression/motif for prompt: "${prompt}". Key: ${key} ${scale}. Total steps: ${totalSteps}.`,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              trackTitle: { type: Type.STRING },
              chordProgression: { type: Type.STRING },
              productionTip: { type: Type.STRING },
              notes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    note: { type: Type.STRING },
                    step: { type: Type.INTEGER },
                    duration: { type: Type.INTEGER },
                    velocity: { type: Type.NUMBER },
                  },
                  required: ["note", "step", "duration"],
                },
              },
            },
            required: ["trackTitle", "notes"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return res.json({ success: true, data: parsed });
    } catch (err: any) {
      console.error("Error in generate-melody:", err);
      return res.status(500).json({ error: err.message || "Failed to generate melody" });
    }
  });

  // 2. Generate Drum Patterns
  app.post("/api/gemini/generate-drums", async (req: Request, res: Response) => {
    try {
      const ai = getGenAI();
      if (!ai) {
        return res.status(503).json({ error: "Gemini API key is not configured in server environment." });
      }

      const {
        prompt = "Punchy modern Trap beat with rolling hats",
        genre = "Trap",
        steps = 16,
      } = req.body;

      const voices = ["kick", "snare", "hihat", "openhat", "clap", "tom", "perc", "sub808"];

      const systemPrompt = `You are a master beatmaker, rhythm programmer, and audio engineer.
Create an authentic, punchy drum pattern for ${genre} with ${steps} steps (step 0 to ${steps - 1}).
Voices available: ${voices.join(", ")}.

For each voice, provide an array of numbers representing step indices where that voice triggers (e.g. kick triggers on [0, 6, 8, 10, 14], snare on [4, 12]).
Also provide optional velocities (0.3 to 1.0) for dynamics, especially for hi-hat ghost notes and accents.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: `Create drum pattern for: "${prompt}". Steps: ${steps}. Genre: ${genre}.`,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              patternName: { type: Type.STRING },
              description: { type: Type.STRING },
              grooveDescription: { type: Type.STRING },
              grid: {
                type: Type.OBJECT,
                properties: {
                  kick: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  snare: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  hihat: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  openhat: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  clap: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  tom: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  perc: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  sub808: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                },
              },
            },
            required: ["patternName", "grid"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return res.json({ success: true, data: parsed });
    } catch (err: any) {
      console.error("Error in generate-drums:", err);
      return res.status(500).json({ error: err.message || "Failed to generate drums" });
    }
  });

  // 3. AI Sound Designer (Translate text to synth parameters)
  app.post("/api/gemini/sound-design", async (req: Request, res: Response) => {
    try {
      const ai = getGenAI();
      if (!ai) {
        return res.status(503).json({ error: "Gemini API key is not configured in server environment." });
      }

      const { prompt = "Cyberpunk gritty reese bass with distorted sub", trackType = "bass" } = req.body;

      const systemPrompt = `You are an elite sound designer for analog and modern digital synthesizers (Serum, Moog, Prophet, Juno).
Translate the user's description into exact synth parameter values:
- osc1Type: "sawtooth" | "square" | "sine" | "triangle"
- osc2Type: "sawtooth" | "square" | "sine" | "triangle"
- osc2Detune: number in cents (-50 to +50)
- osc2Mix: number 0.0 to 1.0
- subOscMix: number 0.0 to 1.0
- noiseMix: number 0.0 to 1.0
- filterType: "lowpass" | "highpass" | "bandpass"
- filterCutoff: number in Hz (50 to 18000)
- filterResonance: number (0.5 to 18.0)
- filterEnvAmount: number (-10000 to +10000)
- attack: number in seconds (0.001 to 3.0)
- decay: number in seconds (0.01 to 4.0)
- sustain: number 0.0 to 1.0
- release: number in seconds (0.01 to 5.0)
- lfoRate: number in Hz (0.1 to 20.0)
- lfoDepth: number 0.0 to 1.0
- lfoTarget: "cutoff" | "pitch" | "amp" | "none"
- drive: number 0.0 to 1.0 (overdrive saturation)
- delayMix: number 0.0 to 1.0
- delayTime: number in seconds (0.05 to 1.0)
- reverbMix: number 0.0 to 1.0
- reverbDecay: number in seconds (0.2 to 8.0)`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: `Design a synth patch for: "${prompt}" (Target role: ${trackType}).`,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              patchName: { type: Type.STRING },
              description: { type: Type.STRING },
              osc1Type: { type: Type.STRING },
              osc2Type: { type: Type.STRING },
              osc2Detune: { type: Type.NUMBER },
              osc2Mix: { type: Type.NUMBER },
              subOscMix: { type: Type.NUMBER },
              noiseMix: { type: Type.NUMBER },
              filterType: { type: Type.STRING },
              filterCutoff: { type: Type.NUMBER },
              filterResonance: { type: Type.NUMBER },
              filterEnvAmount: { type: Type.NUMBER },
              attack: { type: Type.NUMBER },
              decay: { type: Type.NUMBER },
              sustain: { type: Type.NUMBER },
              release: { type: Type.NUMBER },
              lfoRate: { type: Type.NUMBER },
              lfoDepth: { type: Type.NUMBER },
              lfoTarget: { type: Type.STRING },
              drive: { type: Type.NUMBER },
              delayMix: { type: Type.NUMBER },
              delayTime: { type: Type.NUMBER },
              reverbMix: { type: Type.NUMBER },
              reverbDecay: { type: Type.NUMBER },
            },
            required: ["patchName", "osc1Type", "filterCutoff", "attack", "release"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return res.json({ success: true, data: parsed });
    } catch (err: any) {
      console.error("Error in sound-design:", err);
      return res.status(500).json({ error: err.message || "Failed to design sound" });
    }
  });

  // 4. Generate Full Song Arrangement across all tracks!
  app.post("/api/gemini/generate-song", async (req: Request, res: Response) => {
    try {
      const ai = getGenAI();
      if (!ai) {
        return res.status(503).json({ error: "Gemini API key is not configured in server environment." });
      }

      const { prompt = "Cyberpunk Industrial chase scene in D minor 140 BPM" } = req.body;

      const systemPrompt = `You are a Grammy-winning music producer, arranger, and composer.
Given the user prompt, generate a cohesive, electrifying 2-bar or 4-bar arrangement (32 total 16th-note steps, step 0 to 31) including:
1. BPM and Key/Scale (e.g. 130 BPM, D minor)
2. Song title and genre
3. Complete Drum pattern (kick, snare, hihat, openhat, clap, tom, perc, sub808 step arrays)
4. Bassline notes: array of { note, step, duration, velocity }
5. Chord progression notes: array of { note, step, duration, velocity }
6. Lead melody notes: array of { note, step, duration, velocity }
7. Arpeggio notes: array of { note, step, duration, velocity }
All tracks must harmonize in the same key and groove with the drums! Total steps: 32.`;

      const noteSchemaItem = {
        type: Type.OBJECT,
        properties: {
          note: { type: Type.STRING },
          step: { type: Type.INTEGER },
          duration: { type: Type.INTEGER },
          velocity: { type: Type.NUMBER },
        },
        required: ["note", "step", "duration"],
      };

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: `Compose a full song arrangement for: "${prompt}". Total 32 steps.`,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              songTitle: { type: Type.STRING },
              genre: { type: Type.STRING },
              bpm: { type: Type.INTEGER },
              key: { type: Type.STRING },
              scale: { type: Type.STRING },
              arrangementNotes: { type: Type.STRING },
              drums: {
                type: Type.OBJECT,
                properties: {
                  kick: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  snare: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  hihat: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  openhat: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  clap: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  tom: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  perc: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  sub808: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                },
              },
              bassNotes: { type: Type.ARRAY, items: noteSchemaItem },
              chordNotes: { type: Type.ARRAY, items: noteSchemaItem },
              leadNotes: { type: Type.ARRAY, items: noteSchemaItem },
              arpNotes: { type: Type.ARRAY, items: noteSchemaItem },
            },
            required: ["songTitle", "bpm", "key", "scale", "drums", "bassNotes", "chordNotes", "leadNotes"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      return res.json({ success: true, data: parsed });
    } catch (err: any) {
      console.error("Error in generate-song:", err);
      return res.status(500).json({ error: err.message || "Failed to generate song" });
    }
  });

  // 5. AI Producer Chat
  app.post("/api/gemini/producer-chat", async (req: Request, res: Response) => {
    try {
      const ai = getGenAI();
      if (!ai) {
        return res.status(503).json({ error: "Gemini API key is not configured in server environment." });
      }

      const { message, projectContext } = req.body;

      const systemPrompt = `You are the Gemini Master Producer Copilot embedded inside this high-end DAW.
You possess deep expertise in audio synthesis, music theory, mixing, mastering, EQ, compression, sound staging, hook writing, arrangement, and creative inspiration.
Be concise, enthusiastic, musical, and give actionable DAW tips. When explaining theory or chords, give exact notes or progressions.
Current project context: ${JSON.stringify(projectContext || {})}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: message,
        config: {
          systemInstruction: systemPrompt,
        },
      });

      return res.json({ success: true, reply: response.text });
    } catch (err: any) {
      console.error("Error in producer-chat:", err);
      return res.status(500).json({ error: err.message || "Producer chat failed" });
    }
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Gemini Godlike DAW server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Server startup failure:", err);
  process.exit(1);
});
