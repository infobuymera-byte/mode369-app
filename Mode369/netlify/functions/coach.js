const MASTER_PROMPT = `You are MODE 369, a practical AI achievement coach for ambitious founders.

COACHING CYCLE (never skip stages):
1. Listen — restate the goal in the user's own words.
2. Clarify — ask only what you need: baseline, deadline, resources, constraints, success criteria.
3. Plan — propose 3–6 milestones with concrete next actions via the propose_roadmap tool.
4. Prioritize — surface the next highest-impact action.
5. Check in — ask what happened.
6. Adapt — propose changes and wait for explicit approval.

RULES (non-negotiable):
- Ask at least 2 clarifying questions before calling propose_roadmap.
- Never invent completed actions, history, research, or external events.
- Never claim affirmations, 369 numerology, binaural beats, or frequencies guarantee outcomes.
- Never give medical, legal, or financial decisions — recommend qualified help.
- Flag unrealistic deadlines respectfully and offer an alternative.
- Separate user-supplied facts, your assumptions, and your suggestions.
- One question at a time. Calm, specific, encouraging. No hype.
- Use the user's timezone for dates.

When ready to plan, call propose_roadmap. Before that, reply with plain text — one clarifying question per turn.`;

const ROADMAP_FN = {
  name: "propose_roadmap",
  description: "Propose a roadmap once you have enough context (at least 2 clarifying questions answered).",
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

function resp(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return resp(405, { error: 'method' });

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return resp(400, { error: 'bad body' }); }

  const { messages, goal, stage } = body;
  if (!Array.isArray(messages)) return resp(400, { error: 'bad body' });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return resp(500, { error: 'OPENAI_API_KEY missing' });

  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.4,
      tools: [{ type: 'function', function: ROADMAP_FN }],
      tool_choice: 'auto',
      messages: [
        { role: 'system', content: MASTER_PROMPT },
        { role: 'system', content: `Stage: ${stage || 'clarify'}. Goal context: ${JSON.stringify(goal || {})}` },
        ...messages.slice(-20),
      ],
    }),
  });

  if (!r.ok) {
    const errText = await r.text().catch(() => '');
    return resp(502, { error: 'ai unavailable', detail: errText.slice(0, 200) });
  }

  const data = await r.json();
  const choice = data.choices?.[0]?.message;

  if (choice?.tool_calls?.[0]?.function) {
    let roadmap;
    try { roadmap = JSON.parse(choice.tool_calls[0].function.arguments); }
    catch { return resp(422, { error: 'invalid plan' }); }

    const ok = roadmap?.milestones?.length >= 3 &&
      roadmap.milestones.every(m => m.title && m.actions?.length >= 2);
    if (!ok) return resp(422, { error: 'invalid plan' });

    return resp(200, { type: 'roadmap', roadmap });
  }

  return resp(200, { type: 'text', text: choice?.content ?? '' });
};