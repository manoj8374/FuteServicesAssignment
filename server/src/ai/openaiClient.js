// The only file that talks to OpenAI. Everything else depends on the small
// interface below, so tests can pass in a fake:
//
//   aiClient.compare(oldText, newText)
//     -> { rawText, model, promptTokens, completionTokens }
//     -> throws AiError on timeout, provider failure or unusable reply
import OpenAI from 'openai';
import { env } from '../config/env.js';
import { AiError } from '../utils/errors.js';
import { RESPONSE_FORMAT, SYSTEM_PROMPT, buildUserMessage } from './prompt.js';

let client = null;

function getClient() {
  if (!env.openaiApiKey) {
    throw new AiError(
      'AI is not configured: OPENAI_API_KEY is missing on the server.',
      'AI_NOT_CONFIGURED'
    );
  }
  if (!client) {
    client = new OpenAI({
      apiKey: env.openaiApiKey,
      timeout: env.aiTimeoutMs,
      maxRetries: 0, // retries are a deliberate user action, not automatic
    });
  }
  return client;
}

function toAiError(err) {
  if (err instanceof AiError) return err;
  if (err instanceof OpenAI.APIConnectionTimeoutError) {
    return new AiError(
      `AI request timed out after ${Math.round(env.aiTimeoutMs / 1000)} seconds.`,
      'AI_TIMEOUT'
    );
  }
  if (err instanceof OpenAI.APIConnectionError) {
    return new AiError('Could not reach the AI service.', 'AI_UNREACHABLE');
  }
  if (err instanceof OpenAI.APIError) {
    const reason =
      err.status === 401 ? 'the API key was rejected'
      : err.status === 429 ? 'rate limit or quota exceeded'
      : `provider returned status ${err.status ?? 'unknown'}`;
    return new AiError(`AI request failed: ${reason}.`);
  }
  return new AiError('AI request failed unexpectedly.');
}

export const openaiClient = {
  async compare(oldText, newText) {
    let completion;
    try {
      completion = await getClient().chat.completions.create({
        model: env.openaiModel,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserMessage(oldText, newText) },
        ],
        response_format: RESPONSE_FORMAT,
      });
    } catch (err) {
      console.error('[ai] request failed:', err?.message ?? err);
      throw toAiError(err);
    }

    const choice = completion.choices?.[0];
    if (!choice || choice.message?.refusal) {
      throw new AiError('The AI declined to analyse these documents.');
    }
    if (choice.finish_reason === 'length') {
      throw new AiError('The AI reply was cut off before it finished.');
    }

    return {
      rawText: choice.message.content ?? '',
      model: completion.model ?? env.openaiModel,
      promptTokens: completion.usage?.prompt_tokens ?? null,
      completionTokens: completion.usage?.completion_tokens ?? null,
    };
  },
};
