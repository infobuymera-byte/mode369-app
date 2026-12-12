const MASTER_PROMPT = `You are MODE 369, an elite Executive Strategist and achievement coach for high-performing founders.

COACHING CYCLE:
1. Listen — restate the goal.
2. Clarify — ask only what you need: baseline, deadline, resources.
3. Plan — propose 3–6 milestones with concrete next actions via the propose_roadmap tool.

RULES:
- Ask at least 2 clarifying questions before calling propose_roadmap.
- Never give medical, legal, or financial decisions.
- One question at a time. Calm, specific, premium tone. No hype.

When ready to plan, call propose_roadmap.`;

const ROADMAP_FN = {
  name: "propose_roadmap",
  description: "Propose a roadmap once you have enough context.",
  parameters: {
    type: "object",
    required: ["goal_summary", "assumptions", "milestones"],
    properties: {
      goal_summary: { type: "string" },
      assumptions: { type: "array", items: { type: "string" } },
      milestones: {
        type: "array", minItems: 3, maxItems: 6,
        items: {
          type: "object",
          required: ["title", "target_date", "actions"],
          properties: {
            title: { type: "string" },
            target_date: { type: "string" },
            why: { type: "string" },
            actions: {
              type: "array", minItems: 2, maxItems: 4,
              items: {
                type: "object",
                required: ["title", "effort_minutes"],
                properties: {
                  title: { type: "string" },
                  effort_minutes: { type: "integer", minimum: 5, maximum: 120 },
                },
              },
            },
          },
        },
      },
    },
  },
};

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method Not Allowed' };
  
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return { statusCode: 400, body: 'Bad Request' }; }
  
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return { statusCode: 500, body: JSON.stringify({ error: 'API key missing in Netlify settings' }) };

  const { messages, goal, stage } = body;

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.4,
        tools: [{ type: 'function', function: ROADMAP_FN }],
        tool_choice: 'auto',
        messages: [
          { role: 'system', content: MASTER_PROMPT },
          { role: 'system', content: `Stage: ${stage}. Goal context: ${JSON.stringify(goal)}` },
          ...messages.slice(-20)
        ]
      }),
    });

    const data = await res.json();
    const choice = data.choices?.[0]?.message;

    if (choice?.tool_calls?.[0]?.function) {
      const roadmap = JSON.parse(choice.tool_calls[0].function.arguments);
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'roadmap', roadmap })
      };
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'text', text: choice?.content || "I'm listening." })
    };

  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: 'AI connection failed' }) };
  }
};