import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

const app = express();
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

app.use(cors());            // allow calls from GEE Code Editor
app.use(express.json());    // parse JSON body

// ---- Tools (functions) the model can choose ----
const tools = [
  {
    type: "function",
    name: "set_years",
    description: "Change Year A and Year B in the Abu Dhabi Dynamic World viewer.",
    parameters: {
      type: "object",
      properties: {
        yearA: {
          type: "integer",
          description: "Year A between 2020 and 2024.",
          enum: [2020, 2021, 2022, 2023, 2024]
        },
        yearB: {
          type: "integer",
          description: "Year B between 2020 and 2024.",
          enum: [2020, 2021, 2022, 2023, 2024]
        }
      },
      required: ["yearA", "yearB"]
    }
  },
  {
    type: "function",
    name: "export_timelapse",
    description: "Export a timelapse video between two years, using the existing exportVideoRange function in GEE.",
    parameters: {
      type: "object",
      properties: {
        startYear: {
          type: "integer",
          description: "Start year between 2020 and 2024.",
          enum: [2020, 2021, 2022, 2023, 2024]
        },
        endYear: {
          type: "integer",
          description: "End year between 2020 and 2024.",
          enum: [2020, 2021, 2022, 2023, 2024]
        }
      },
      required: ["startYear", "endYear"]
    }
  }
];

// ---- Chat endpoint ----
app.post('/chat', async (req, res) => {
  const userMessage = req.body.message || '';

  try {
    const input = [
      {
        role: "system",
        content: `
You are a chatbot that controls a Google Earth Engine app for Dynamic World
over Abu Dhabi (years 2020–2024). When the user asks for a map change or
video export, you should call one of these functions:

1) set_years(yearA, yearB)  -> to change Year A and Year B in the app.
2) export_timelapse(startYear, endYear) -> to start an exportVideoRange in the app.

Only use years 2020, 2021, 2022, 2023 or 2024.
If the user only asks a question (not a change), reply with normal text.
        `.trim()
      },
      { role: "user", content: userMessage }
    ];

    const response = await openai.responses.create({
      model: "gpt-4.1-mini",   // or gpt-4.1 if allowed
      tools,
      input
    });

    // Try to find a tool (function) call in the output
    const toolCall = response.output.find(item => item.type === "function_call");

    if (toolCall) {
      // Return tool name + parsed arguments to the frontend (GEE)
      return res.json({
        type: "tool_call",
        name: toolCall.name,
        arguments: JSON.parse(toolCall.arguments || "{}")
      });
    }

    // If no tool call, just send text
    const text = response.output_text || "I could not decide on a function.";
    return res.json({
      type: "text",
      content: text
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error calling OpenAI",
      details: err.message
    });
  }
});

// Small health-check
app.get('/', (req, res) => {
  res.send('Abu Dhabi GEE chatbot server is running.');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Server listening on port', PORT);
});
