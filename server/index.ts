import express from 'express';
import cors from 'cors';
import { GoogleGenAI, Type } from "@google/genai";
import { getPlatformResolution } from '../services/resolutionService.js';
import nodemailer from 'nodemailer';
import { encryptField } from '../utils/encryption.js';

const app = express();
app.use(cors());
app.use(express.json());

// RiskLevel Enum equivalent
const RiskLevel = {
    LOW: 'Low',
    MEDIUM: 'Medium',
    HIGH: 'High',
    CRITICAL: 'Critical'
};

// Mock Database
const dbLogs: any[] = [];

let cachedClient: GoogleGenAI | null = null;
let cachedTransporter: nodemailer.Transporter | null = null;

const getAiClient = () => {
    if (cachedClient) return cachedClient;

    const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("API_KEY is missing from environment variables");
    }
    cachedClient = new GoogleGenAI({ apiKey });
    return cachedClient;
};



app.post('/api/analyze-footprint', async (req, res) => {
  try {
    const { name, location, email } = req.body;
    if (!name || !location) {
      res.status(400).json({ error: 'Name and location are required' });
      return;
    }

    const ai = getAiClient();
    const prompt = `
      Act as a senior cybersecurity analyst. A user named "${name}" located in "${location}" wants to audit their public digital footprint.

      1. Estimate a hypothetical privacy risk score (0-100) for an average person in this demographic.
      2. Generate a list of "Google Dorks" (advanced search queries) that this user should run to see what is publicly available about them. Include email variations if provided.
      3. List top 5 data broker websites that operate in this region (e.g., Whitepages, Spokeo, ZoomInfo if US-based) that likely have their data.

      Return the response in strictly valid JSON format matching the schema.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            riskScore: { type: Type.NUMBER, description: "A number between 0 and 100 indicating exposure risk." },
            summary: { type: Type.STRING, description: "A brief 2-sentence summary of why they might be at risk." },
            dorks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  query: { type: Type.STRING, description: "The actual Google search query string." },
                  description: { type: Type.STRING },
                  risk: { type: Type.STRING, enum: [RiskLevel.LOW, RiskLevel.MEDIUM, RiskLevel.HIGH, RiskLevel.CRITICAL] }
                }
              }
            },
            recommendedBrokers: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  url: { type: Type.STRING },
                  difficulty: { type: Type.STRING, enum: ['Easy', 'Medium', 'Hard'] },
                  timeToComplete: { type: Type.STRING },
                  category: { type: Type.STRING, enum: ['People Search', 'Marketing', 'Financial', 'Social'] }
                }
              }
            }
          }
        }
      }
    });

    const data = JSON.parse(response.text || '{}');
    res.json(data);
  } catch (error) {
    console.error('Analyze Footprint API Error:', error);
    res.status(500).json({ error: error.message || 'Failed to analyze footprint' });
  }
});

app.post('/api/resolve', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
       res.status(400).json({ error: 'URL is required' });
       return;
    }
    const data = await getPlatformResolution(url);
    res.json(data);
  } catch (error: any) {
    console.error('Resolution API Error:', error);
    res.status(500).json({ error: error.message || 'Failed to resolve' });
  }
});

app.post('/api/generate-removal-request', async (req, res) => {
  try {
    const { name, email, address, brokerName } = req.body;

    if (!name || !email || !brokerName) {
      res.status(400).json({ error: 'Name, email, and brokerName are required.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({ error: 'GEMINI_API_KEY environment variable is not set.' });
      return;
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `You are a legal assistant specializing in data privacy laws like GDPR and CCPA.
Generate a professional, legally-toned data deletion request email to be sent to a data broker.
Use the following information:
Broker Name: ${brokerName}
User Name: ${name}
User Email: ${email}
User Address: ${address || 'Not provided'}

The output should just be the text of the email itself. Do not include any conversational filler.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const generatedText = response.text || '';

    // Create or use cached nodemailer transport
    if (!cachedTransporter) {
      if (process.env.SMTP_HOST) {
        cachedTransporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT || '587'),
          auth: {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS
          }
        });
      } else {
        cachedTransporter = nodemailer.createTransport({
          jsonTransport: true
        });
      }
    }

    const placeholderEmail = `privacy@${brokerName.toLowerCase().replace(/\s+/g, '')}.com`;

    // Send the email
    await cachedTransporter.sendMail({
      from: 'noreply@ghostprotocol.local',
      replyTo: email,
      to: placeholderEmail,
      subject: `Data Deletion Request - ${name}`,
      text: generatedText
    });

    // Mock database logging using encrypted fields
    const logEntry = {
      id: Date.now().toString(),
      brokerName,
      status: encryptField('Sent'),
      emailContent: encryptField(generatedText),
      timestamp: new Date().toISOString()
    };

    // Push to a global array acting as our mock database
    dbLogs.push(logEntry);
    console.log('Logged to mock database:', logEntry);

    res.json({ text: generatedText });
  } catch (error: any) {
    console.error('Generate Removal Request API Error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate removal request' });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
