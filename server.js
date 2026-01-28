// server.js  (simple tool-calling backend)

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

const app = express();
const port = process.env.PORT || 3000;

// CORS + JSON
app.use(cors());
app.use(express.json());

// OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Simple home page – Render shows this
app.get('/', (req, res) => {
  res.send('Abu Dhabi GEE chatbot server is running.');
});

// --------- CHAT ENDPOINT ---------
app.post('/chat', async (req, res) => {
  try {
    const userMessage = (req.body && req.body.message) || '';

    console.log('User message:', userMessage);

    // Ask OpenAI, giving it two tools it can call
    const completion = await openai.chat.completions.create({
      model: 'gpt-4.1-mini',       // or 'gpt-4.1' if you like
      messages: [
        {
          role: 'system',
          content:
            'You are a chatbot for a Dynamic World map of Abu Dhabi. ' +
            'You MUST usually respond by calling one of these tools: ' +
            '`set_years` or `export_timelapse`. ' +
            'Use set_years when the user wants to compare two years. ' +
            'Use export_timelapse when they want a video or timelapse. ' +
            'Only send a normal text answer if no tool makes sense.',
        },
        { role: 'user', content: userMessage },
      ],
      tools: [
        {
          type: 'function',
          function: {
            name: 'set_years',
            description:
              'Choose Year A and Year B for the Abu Dhabi Dynamic World map.',
            parameters: {
              type: 'object',
              properties: {
                yearA: {
                  type: 'integer',
                  description: 'First year (between 2020 and 2024).',
                },
                yearB: {
                  type: 'integer',
                  description: 'Second year (between 2020 and 2024).',
                },
              },
              required: ['yearA', 'yearB'],
            },
          },
        },
        {
          type: 'function',
          function: {
            name: 'export_timelapse',
            description:
              'Export a Dynamic World timelapse video for a range of years.',
            parameters: {
              type: 'object',
              properties: {
                startYear: {
                  type: 'integer',
                  description: 'Start year (between 2020 and 2024).',
                },
                endYear: {
                  type: 'integer',
                  description: 'End year (between 2020 and 2024).',
                },
              },
              required: ['startYear', 'endYear'],
            },
          },
        },
      ],
      tool_choice: 'auto',
      temperature: 0,
    });

    const choice = completion.choices[0];
    const msg = choice.message;

    console.log('Raw assistant message:', JSON.stringify(msg, null, 2));

    // If the model decided to call a tool
    if (msg.tool_calls && msg.tool_calls.length > 0) {
      const toolCall = msg.tool_calls[0]; // we only use the first one
      const toolName = toolCall.function.name;
      let args = {};

      try {
        args = JSON.parse(toolCall.function.arguments || '{}');
      } catch (e) {
        console.error('Error parsing tool arguments:', e);
      }

      // Return a clean JSON tool call to the frontend
      return res.json({
        type: 'tool_call',
        name: toolName,
        arguments: args,
      });
    }

    // Otherwise, just return plain text
    return res.json({
      type: 'text',
      content: msg.content || 'I am not sure what to do.',
    });
  } catch (err) {
    console.error('Error in /chat:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// Start server
app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
