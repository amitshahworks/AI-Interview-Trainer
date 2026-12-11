const OpenAI = require("openai");
const { GoogleGenAI } = require("@google/genai");

const MAX_INPUT_CHARS = 14000;
const MAX_OUTPUT_CHARS = 10000;
const DEFAULT_TIMEOUT_MS = 12000;
const DEFAULT_MAX_RETRIES = 1;
const DEFAULT_USER_REQUESTS_PER_HOUR = 60;
const DEFAULT_GLOBAL_REQUESTS_PER_HOUR = 300;
const DEFAULT_MAX_CONCURRENT_REQUESTS = 3;

let injectedProviders;
let activeRequests = 0;
const requestWindows = new Map();

class ProviderLimitError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const boundedInteger = (value, fallback, min, max) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
};

const getConfig = () => ({
  provider: ["gemini", "openai", "simulation"].includes(process.env.AI_PROVIDER)
    ? process.env.AI_PROVIDER
    : "simulation",
  geminiModel: /^[a-zA-Z0-9._-]{1,100}$/.test(process.env.GEMINI_MODEL || "")
    ? process.env.GEMINI_MODEL
    : "gemini-4-hydrogen",
  openaiModel: /^[a-zA-Z0-9._-]{1,100}$/.test(process.env.OPENAI_MODEL || "")
    ? process.env.OPENAI_MODEL
    : "gpt-4o-mini",
  timeoutMs: boundedInteger(process.env.AI_REQUEST_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, 1000, 30000),
  maxRetries: boundedInteger(process.env.AI_MAX_RETRIES, DEFAULT_MAX_RETRIES, 0, 3),
  userRequestsPerHour: boundedInteger(
    process.env.AI_USER_REQUESTS_PER_HOUR,
    DEFAULT_USER_REQUESTS_PER_HOUR,
    1,
    500
  ),
  globalRequestsPerHour: boundedInteger(
    process.env.AI_GLOBAL_REQUESTS_PER_HOUR,
    DEFAULT_GLOBAL_REQUESTS_PER_HOUR,
    1,
    10000
  ),
  maxConcurrentRequests: boundedInteger(
    process.env.AI_MAX_CONCURRENT_REQUESTS,
    DEFAULT_MAX_CONCURRENT_REQUESTS,
    1,
    20
  ),
  maxInputChars: boundedInteger(
    process.env.AI_MAX_INPUT_CHARS,
    MAX_INPUT_CHARS,
    1000,
    30000
  ),
  maxOutputChars: boundedInteger(
    process.env.AI_MAX_OUTPUT_CHARS,
    MAX_OUTPUT_CHARS,
    1000,
    20000
  ),
  maxOutputTokens: boundedInteger(process.env.AI_MAX_OUTPUT_TOKENS, 1200, 100, 2048),
});

const getProviderSequence = () => {
  const config = getConfig();
  const selected = config.provider;
  if (selected === "simulation") {
    return injectedProviders?.openai ? ["openai"] : [];
  }

  const isAvailable = (provider) => {
    if (injectedProviders && Object.hasOwn(injectedProviders, provider)) {
      return Boolean(injectedProviders[provider]);
    }
    return provider === "gemini"
      ? Boolean(process.env.GEMINI_API_KEY)
      : Boolean(process.env.OPENAI_API_KEY);
  };

  const providers = [];
  if (selected === "gemini" && isAvailable("gemini")) providers.push("gemini");
  if (selected === "openai" && isAvailable("openai")) providers.push("openai");
  if (selected === "gemini" && isAvailable("openai")) providers.push("openai");
  return providers;
};

const getClient = (provider) => {
  if (injectedProviders && Object.hasOwn(injectedProviders, provider)) {
    return injectedProviders[provider];
  }

  if (provider === "gemini") {
    return process.env.GEMINI_API_KEY
      ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
      : null;
  }
  if (provider === "openai") {
    return process.env.OPENAI_API_KEY
      ? new OpenAI({
          apiKey: process.env.OPENAI_API_KEY,
          timeout: getConfig().timeoutMs,
          maxRetries: 0,
        })
      : null;
  }
  return null;
};

const getErrorStatus = (error) =>
  Number(error?.status || error?.statusCode || error?.error?.code) || 0;

const isRetryable = (error) => {
  const status = getErrorStatus(error);
  return (
    status === 408 ||
    status === 429 ||
    status >= 500 ||
    ["ECONNRESET", "ETIMEDOUT", "ECONNREFUSED", "UND_ERR_CONNECT_TIMEOUT"].includes(
      error?.code
    )
  );
};

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const callProvider = async (provider, request) => {
  const config = getConfig();
  const client = getClient(provider);
  if (!client) throw new ProviderLimitError("provider_not_configured");

  for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
    try {
      if (provider === "gemini") {
        const response = await client.interactions.create(
          {
            model: config.geminiModel,
            input: JSON.stringify(request.input),
            developer_instructions: request.systemPrompt,
            store: false,
            automatic_continuation: false,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: request.schema,
            },
            generation_config: {
              temperature: request.temperature,
              max_output_tokens: Math.min(request.maxOutputTokens, config.maxOutputTokens),
            },
          },
          {
            timeout_ms: config.timeoutMs,
            retries: { strategy: "none" },
          }
        );
        return response?.output_text;
      }

      const completion = await client.chat.completions.create(
        {
          model: config.openaiModel,
          messages: [
            { role: "system", content: request.systemPrompt },
            { role: "user", content: JSON.stringify(request.input) },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: request.schemaName,
              strict: true,
              schema: request.openaiSchema || request.schema,
            },
          },
          temperature: request.temperature,
          max_tokens: Math.min(request.maxOutputTokens, config.maxOutputTokens),
        },
        { timeout: config.timeoutMs, maxRetries: 0 }
      );
      return completion?.choices?.[0]?.message?.content;
    } catch (error) {
      if (attempt >= config.maxRetries || !isRetryable(error)) throw error;
      await wait(Math.min(800, 200 * 2 ** attempt));
    }
  }

  return null;
};

const pruneRequestWindows = (now) => {
  for (const [key, window] of requestWindows) {
    if (window.expiresAt <= now) requestWindows.delete(key);
  }
};

const consumeRequestQuota = (userId, now) => {
  const config = getConfig();
  const windowKey = Math.floor(now / (60 * 60 * 1000));
  const globalKey = `global:${windowKey}`;
  const userKey = `user:${String(userId || "anonymous")}:${windowKey}`;
  const globalWindow = requestWindows.get(globalKey);
  const userWindow = requestWindows.get(userKey);

  if ((globalWindow?.count || 0) >= config.globalRequestsPerHour) {
    throw new ProviderLimitError("global_rate_limit");
  }
  if ((userWindow?.count || 0) >= config.userRequestsPerHour) {
    throw new ProviderLimitError("user_rate_limit");
  }

  const expiresAt = (windowKey + 1) * 60 * 60 * 1000;
  requestWindows.set(globalKey, { count: (globalWindow?.count || 0) + 1, expiresAt });
  requestWindows.set(userKey, { count: (userWindow?.count || 0) + 1, expiresAt });
};

const parseProviderJSON = (output, maxOutputChars) => {
  if (typeof output !== "string" || output.length > maxOutputChars) return null;
  try {
    const parsed = JSON.parse(output);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const runAIRequest = async (request, validate, { userId, fallback } = {}) => {
  const providerSequence = getProviderSequence();
  if (!providerSequence.length) {
    return { data: fallback(), provider: "simulation", evaluationMode: "heuristic" };
  }

  const config = getConfig();
  const inputSize = JSON.stringify(request.input).length + request.systemPrompt.length;
  if (inputSize > config.maxInputChars) {
    return {
      data: fallback(),
      provider: "simulation",
      evaluationMode: "heuristic",
      fallbackReason: "input_limit",
    };
  }

  const now = Date.now();
  pruneRequestWindows(now);

  try {
    if (activeRequests >= config.maxConcurrentRequests) {
      throw new ProviderLimitError("concurrency_limit");
    }
    consumeRequestQuota(userId, now);
  } catch (error) {
    return {
      data: fallback(),
      provider: "simulation",
      evaluationMode: "heuristic",
      fallbackReason: error.code || "request_limit",
    };
  }

  activeRequests += 1;
  try {
    let fallbackReason = "provider_unavailable";
    for (const provider of providerSequence) {
      try {
        const output = await callProvider(provider, request);
        const validated = validate(parseProviderJSON(output, config.maxOutputChars));
        if (validated) {
          return {
            data: validated,
            provider,
            evaluationMode: "ai",
          };
        }
        fallbackReason = "malformed_response";
      } catch (error) {
        fallbackReason = error instanceof ProviderLimitError ? error.code : "provider_error";
        if (process.env.NODE_ENV !== "test") {
          console.warn(`[AI] ${provider} request failed (${fallbackReason}).`);
        }
      }
    }

    return {
      data: fallback(),
      provider: "simulation",
      evaluationMode: "heuristic",
      fallbackReason,
    };
  } finally {
    activeRequests -= 1;
  }
};

const setProvidersForTests = (providers) => {
  injectedProviders = providers;
  requestWindows.clear();
  activeRequests = 0;
};

module.exports = {
  MAX_INPUT_CHARS,
  MAX_OUTPUT_CHARS,
  getConfig,
  getProviderSequence,
  runAIRequest,
  setProvidersForTests,
};
