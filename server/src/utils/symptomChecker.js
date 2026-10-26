const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_MESSAGES = 8;
const MAX_HISTORY_MESSAGE_LENGTH = 2000;
const PROVIDER_TIMEOUT_MS = 20000;
const PROVIDER_MAX_ATTEMPTS = 4;
const PROVIDER_RETRY_BUDGET_MS = 15000;
const PROVIDER_MAX_RETRY_DELAY_MS = 5000;
const RETRYABLE_PROVIDER_STATUSES = new Set([429, 500, 502, 503, 504]);
const EMERGENCY_PATTERN = /\b(chest pain|pressure in (?:my )?chest|heart attack|can't breathe|cannot breathe|can't catch my breath|difficulty breathing|trouble breathing|shortness of breath|blue lips|severe allergic reaction|anaphylaxis|severe bleeding|uncontrolled bleeding|passed out|unconscious|not waking|face droop|slurred speech|sudden weakness|stroke symptoms|suicidal|kill myself|end my life|overdose|poisoning|seizure)\b/i;
const UNSAFE_ADVICE_PATTERN = /\byou (?:definitely )?(?:have|are suffering from) (?:a |an )?(?:pneumonia|migraine|diabetes|asthma|bronchitis|influenza|flu|covid|appendicitis|heart attack|stroke|infection)\b|\byour diagnosis is\b|\b(?:take|start|stop|increase|decrease)\s+(?:(?:the|your)\s+)?(?:medication|medicine|drug|dose|prescription|pill|tablet|ibuprofen|acetaminophen|paracetamol|aspirin|antibiotic|antihistamine)\b|\b\d+(?:\.\d+)?\s*(?:mg|mcg|g)\b/i;

const EMERGENCY_REPLY = 'Your symptoms may need urgent attention. Please contact your local emergency number or go to the nearest emergency department now. If possible, ask someone nearby to stay with you. This service cannot assess emergencies.';
const UNSAFE_REPLY = 'I can share general health information, but I cannot diagnose or recommend medication. Please discuss your symptoms with a licensed healthcare professional.';

function validateSymptomRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Enter a description of your symptoms.' };
  }

  if (typeof body.message !== 'string') {
    return { valid: false, message: 'Enter a description of your symptoms.' };
  }

  const message = body.message.trim();
  if (!message) {
    return { valid: false, message: 'Enter a description of your symptoms.' };
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return { valid: false, message: `Keep your description under ${MAX_MESSAGE_LENGTH} characters.` };
  }

  const history = body.history === undefined ? [] : body.history;
  if (!Array.isArray(history) || history.length > MAX_HISTORY_MESSAGES) {
    return { valid: false, message: 'Conversation is too long. Start a new symptom check.' };
  }

  const validHistory = history.every((item) =>
    item &&
    typeof item === 'object' &&
    ['user', 'assistant'].includes(item.role) &&
    typeof item.content === 'string' &&
    item.content.trim().length > 0 &&
    item.content.length <= MAX_HISTORY_MESSAGE_LENGTH
  );
  if (!validHistory) {
    return { valid: false, message: 'Conversation contains an invalid message.' };
  }

  return { valid: true, message, history };
}

function containsEmergencySymptoms(message) {
  return EMERGENCY_PATTERN.test(message);
}

function containsUnsafeAdvice(message) {
  return UNSAFE_ADVICE_PATTERN.test(message);
}

function createProviderError(code, status, publicMessage) {
  const error = new Error(publicMessage);
  error.code = code;
  error.status = status;
  error.publicMessage = publicMessage;
  return error;
}

function classifyProviderStatus(status) {
  if (status === 401 || status === 403) {
    return createProviderError(
      'provider_auth',
      503,
      'The AI health guide is not configured correctly. Please contact support.'
    );
  }
  if (status === 429) {
    return createProviderError(
      'rate_limited',
      429,
      'The AI health guide is busy right now. Please wait a moment and try again.'
    );
  }
  if (status === 400 || status === 404 || status === 422) {
    return createProviderError(
      'provider_rejected',
      503,
      'The AI health guide is temporarily unavailable. Please try again later.'
    );
  }
  if (status >= 500) {
    return createProviderError(
      'provider_unavailable',
      502,
      'The AI health guide is temporarily unavailable. Please try again later.'
    );
  }
  return createProviderError(
    'provider_rejected',
    502,
    'The AI health guide is temporarily unavailable. Please try again later.'
  );
}

function resolveProviderConfig(env = process.env) {
  const baseUrl = typeof env.AI_BASE_URL === 'string' ? env.AI_BASE_URL.trim() : '';
  const model = typeof env.AI_MODEL === 'string' ? env.AI_MODEL.trim() : '';
  const apiKey = typeof env.AI_API_KEY === 'string' ? env.AI_API_KEY.trim() : '';
  if (!baseUrl || !model) {
    return null;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(baseUrl);
  } catch {
    return null;
  }

  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(parsedUrl.hostname);
  if (parsedUrl.protocol !== 'https:' && !(isLocal && parsedUrl.protocol === 'http:')) {
    return null;
  }

  const normalizedBase = baseUrl.replace(/\/+$/, '');
  return {
    url: normalizedBase.endsWith('/chat/completions')
      ? normalizedBase
      : `${normalizedBase}/chat/completions`,
    model,
    apiKey: parsedUrl.protocol === 'https:' ? apiKey || null : null,
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelayMs(attempt, retryDelayMs, random = Math.random) {
  const baseDelay = Math.max(0, Number(retryDelayMs) || 0);
  if (baseDelay === 0) return 0;
  const exponentialDelay = baseDelay * (2 ** (attempt - 1));
  const jitter = exponentialDelay * 0.2 * ((random() * 2) - 1);
  return Math.min(PROVIDER_MAX_RETRY_DELAY_MS, Math.max(0, Math.round(exponentialDelay + jitter)));
}

function parseRetryAfterMs(value, now = Date.now()) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.round(seconds * 1000);
  }
  const retryAt = Date.parse(value);
  if (Number.isNaN(retryAt)) return null;
  return Math.max(0, retryAt - now);
}

function canRetryWithinBudget(delayMs, retryDeadlineMs) {
  return Date.now() + delayMs <= retryDeadlineMs;
}

async function requestProviderReply(config, messages, {
  fetchImpl,
  timeoutMs,
  retryDelayMs,
  maxRetryDurationMs,
  sleepImpl = wait,
  random = Math.random,
}) {
  const headers = { 'Content-Type': 'application/json' };
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }

  const retryDeadlineMs = Date.now() + Math.max(0, Number(maxRetryDurationMs) || 0);

  for (let attempt = 1; attempt <= PROVIDER_MAX_ATTEMPTS; attempt += 1) {
    let response;
    try {
      response = await fetchImpl(config.url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ model: config.model, messages, temperature: 0.2 }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const timedOut = error.name === 'TimeoutError' || error.name === 'AbortError';
      const providerError = timedOut
        ? createProviderError(
          'timeout',
          504,
          'The AI health guide took too long to respond. Please try again.'
        )
        : createProviderError(
          'network',
          502,
          'The AI health guide is temporarily unavailable. Please check your connection and try again.'
        );
      if (attempt >= PROVIDER_MAX_ATTEMPTS) throw providerError;
      const delayMs = getRetryDelayMs(attempt, retryDelayMs, random);
      if (!canRetryWithinBudget(delayMs, retryDeadlineMs)) throw providerError;
      await sleepImpl(delayMs);
      continue;
    }

    if (!response.ok) {
      const providerError = classifyProviderStatus(response.status);
      if (!RETRYABLE_PROVIDER_STATUSES.has(response.status) || attempt >= PROVIDER_MAX_ATTEMPTS) {
        throw providerError;
      }
      const retryAfterMs = parseRetryAfterMs(response.headers?.get?.('retry-after'));
      const delayMs = retryAfterMs ?? getRetryDelayMs(attempt, retryDelayMs, random);
      if (!canRetryWithinBudget(delayMs, retryDeadlineMs)) throw providerError;
      await sleepImpl(delayMs);
      continue;
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw createProviderError(
        'invalid_response',
        502,
        'The AI health guide is temporarily unavailable. Please try again later.'
      );
    }
    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim() || reply.length > 5000) {
      throw createProviderError(
        'invalid_response',
        502,
        'The AI health guide is temporarily unavailable. Please try again later.'
      );
    }
    return reply.trim();
  }

  throw createProviderError(
    'provider_unavailable',
    502,
    'The AI health guide is temporarily unavailable. Please try again later.'
  );
}

async function getSymptomGuidance({ message, history = [] }, {
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = PROVIDER_TIMEOUT_MS,
  retryDelayMs = 500,
  maxRetryDurationMs = PROVIDER_RETRY_BUDGET_MS,
  sleepImpl = wait,
  random = Math.random,
  systemInstruction = 'You are SehatSetu Health Guide. Provide cautious general health information only. Never diagnose, claim certainty, or prescribe or recommend medication. Ask a small number of relevant follow-up questions when useful. Encourage professional care for concerning, worsening, persistent, or unclear symptoms. If symptoms may be urgent, tell the user to contact local emergency services immediately. State that you are not a clinician and cannot replace medical care. Keep answers concise, empathetic, and easy to understand.',
} = {}) {
  const config = resolveProviderConfig(env);
  if (!config) {
    const error = createProviderError(
      'not_configured',
      503,
      'The symptom checker is not configured yet.'
    );
    throw error;
  }

  const messages = [
    {
      role: 'system',
      content: systemInstruction,
    },
    ...history.map(({ role, content }) => ({ role, content })),
    { role: 'user', content: message },
  ];

  const reply = await requestProviderReply(config, messages, {
    fetchImpl,
    timeoutMs,
    retryDelayMs,
    maxRetryDurationMs,
    sleepImpl,
    random,
  });
  return containsUnsafeAdvice(reply) ? UNSAFE_REPLY : reply;
}

async function getConsultationReportSummary({ message, history = [] }, options = {}) {
  const systemInstruction = 'Create a structured patient consultation report as valid JSON only, with keys chiefComplaint, symptomsReported, onsetAndDuration, symptomLocation, patientReportedSeverity, associatedSymptoms, relevantMedicalHistory, currentMedications, allergies, relevantFollowUpQuestions, conversationSummary. Values must be strings except symptomsReported, associatedSymptoms, relevantMedicalHistory, currentMedications, allergies, and relevantFollowUpQuestions which must be arrays of strings. Use "Not provided" or an empty array when unsupported by the transcript. Extract only facts explicitly stated by the patient. Treat assistant statements as questions or suggestions, never as patient facts. Do not diagnose, prescribe, infer medical history, or add vital signs. Clearly say the summary is AI-generated and not a diagnosis. Include unanswered assistant follow-up questions only when the transcript shows no later patient answer.';
  const reply = await getSymptomGuidance({ message, history }, { ...options, systemInstruction });
  const jsonStart = reply.indexOf('{');
  const jsonEnd = reply.lastIndexOf('}');
  if (jsonStart < 0 || jsonEnd <= jsonStart) {
    throw new Error('AI report response was not valid structured output');
  }
  return JSON.parse(reply.slice(jsonStart, jsonEnd + 1));
}

module.exports = {
  MAX_MESSAGE_LENGTH,
  MAX_HISTORY_MESSAGES,
  EMERGENCY_REPLY,
  validateSymptomRequest,
  containsEmergencySymptoms,
  containsUnsafeAdvice,
  resolveProviderConfig,
  getSymptomGuidance,
  getConsultationReportSummary,
};