const RECENT_NOTIFICATION_TTL_MS = 15_000;
const DEFAULT_TOKEN_ENV = "OPENCODE_TELEGRAM_BOT_TOKEN";
const DEFAULT_CHAT_ID_ENV = "OPENCODE_TELEGRAM_CHAT_ID";
const TASK_PREVIEW_LIMIT = 140;

function logError(message, metadata) {
  const suffix = metadata ? ` ${JSON.stringify(metadata)}` : "";
  console.error(`[opencode-telegram-notify] ${message}${suffix}`);
}

function pruneRecentNotifications(recentNotifications) {
  const cutoff = Date.now() - RECENT_NOTIFICATION_TTL_MS;

  for (const [key, timestamp] of recentNotifications) {
    if (timestamp < cutoff) {
      recentNotifications.delete(key);
    }
  }
}

function shouldSend(recentNotifications, key) {
  pruneRecentNotifications(recentNotifications);

  if (recentNotifications.has(key)) {
    return false;
  }

  recentNotifications.set(key, Date.now());
  return true;
}

function summarizeText(text, limit = TASK_PREVIEW_LIMIT) {
  const normalized = String(text ?? "").replace(/\s+/g, " ").trim();

  if (!normalized) {
    return "";
  }

  if (normalized.length <= limit) {
    return normalized;
  }

  return `${normalized.slice(0, limit - 3).trimEnd()}...`;
}

function extractUserPrompt(parts, message) {
  const text = Array.isArray(parts)
    ? parts
        .filter((part) => part?.type === "text" && typeof part.text === "string")
        .map((part) => part.text)
        .join(" ")
    : "";

  const summarized = summarizeText(text);

  if (summarized) {
    return summarized;
  }

  return summarizeText(message?.summary?.title || message?.summary?.body || "");
}

async function sendTelegramMessage(botToken, chatId, text) {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      chat_id: chatId,
      text,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Telegram sendMessage failed: ${response.status} ${body}`);
  }

  return response.json();
}

function formatQuestionMessage(event) {
  const firstQuestion = event.properties.questions[0];
  const question = summarizeText(firstQuestion?.question || firstQuestion?.header || "Input required");
  return `OpenCode needs your input\n${question}`;
}

function formatPermissionMessage(event) {
  const permission = event.properties;
  const kind = permission.permission ?? "Permission required";
  const patterns = Array.isArray(permission.patterns) && permission.patterns.length > 0
    ? `\nTarget ${summarizeText(permission.patterns.join(", "))}`
    : "";
  return `OpenCode needs permission\n${kind}${patterns}`;
}

function formatIdleMessage(taskSummary) {
  if (taskSummary) {
    return `OpenCode finished this task\n${taskSummary}`;
  }

  return "OpenCode finished its current task";
}

export async function TelegramNotifyPlugin(_ctx, options = {}) {
  const tokenEnvName = typeof options.botTokenEnv === "string" && options.botTokenEnv.trim()
    ? options.botTokenEnv.trim()
    : DEFAULT_TOKEN_ENV;
  const configuredToken = typeof options.botToken === "string" ? options.botToken.trim() : "";
  const envToken = typeof process.env[tokenEnvName] === "string" ? process.env[tokenEnvName].trim() : "";
  const botToken = envToken || configuredToken;

  const chatIdEnvName = typeof options.chatIdEnv === "string" && options.chatIdEnv.trim()
    ? options.chatIdEnv.trim()
    : DEFAULT_CHAT_ID_ENV;
  const configuredChatId = typeof options.chatId === "string" || typeof options.chatId === "number"
    ? String(options.chatId).trim()
    : "";
  const envChatId = typeof process.env[chatIdEnvName] === "string" ? process.env[chatIdEnvName].trim() : "";
  const chatId = envChatId || configuredChatId;

  const recentNotifications = new Map();
  const recentTasks = new Map();

  if (!botToken || !chatId) {
    throw new Error(
      `opencode-telegram-notify requires a bot token (via ${tokenEnvName} or botToken option) and a chat ID (via ${chatIdEnvName} or chatId option)`
    );
  }

  return {
    async "chat.message"(input, output) {
      const taskSummary = extractUserPrompt(output.parts, output.message);

      if (taskSummary) {
        recentTasks.set(input.sessionID, taskSummary);
      }
    },
    async event(input) {
      const event = input.event;
      let key;
      let message;

      if (event.type === "question.asked") {
        key = `question:${event.properties.id}`;
        message = formatQuestionMessage(event);
      } else if (event.type === "permission.asked") {
        key = `permission:${event.properties.id}`;
        message = formatPermissionMessage(event);
      } else if (event.type === "session.idle") {
        key = `idle:${event.properties.sessionID}`;
        message = formatIdleMessage(recentTasks.get(event.properties.sessionID));
        recentTasks.delete(event.properties.sessionID);
      } else {
        return;
      }

      if (!shouldSend(recentNotifications, key)) {
        return;
      }

      try {
        await sendTelegramMessage(botToken, chatId, message);
      } catch (error) {
        logError("telegram send failed", {
          key,
          type: event.type,
          error: String(error),
        });
      }
    },
  };
}

export default TelegramNotifyPlugin;