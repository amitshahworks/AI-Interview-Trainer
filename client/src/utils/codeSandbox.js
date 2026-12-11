export const MAX_SOURCE_LENGTH = 12000;
export const MAX_PRACTICE_TESTS = 30;
export const MAX_OUTPUT_LENGTH = 2000;
export const DEFAULT_EXECUTION_TIMEOUT_MS = 1200;
export const MAX_EXECUTION_TIMEOUT_MS = 1500;

const WORKER_SOURCE = String.raw`
const sendResult = self.postMessage.bind(self);
let consoleOutput = "";
let consoleOverflow = false;
let apiIsolationFailed = false;
const preview = (value, depth = 0) => {
  if (typeof value === "string") return value.slice(0, 120);
  if (value === null || typeof value !== "object") return value;
  if (depth >= 3) return Array.isArray(value) ? "[…]" : "{…}";
  if (Array.isArray(value)) {
    const items = value.slice(0, 12).map((item) => preview(item, depth + 1));
    if (value.length > 12) items.push("…");
    return items;
  }
  const keys = Object.keys(value).slice(0, 12);
  const result = Object.fromEntries(keys.map((key) => [key, preview(value[key], depth + 1)]));
  if (Object.keys(value).length > keys.length) result["…"] = "additional properties omitted";
  return result;
};
const appendConsole = (...values) => {
  if (consoleOverflow) return;
  const text = values.map((value) => {
    if (typeof value === "string") return value;
    try {
      return JSON.stringify(preview(value));
    } catch {
      return Object.prototype.toString.call(value);
    }
  }).join(" ");
  const remaining = 2000 - consoleOutput.length;
  if (remaining <= 0) {
    consoleOverflow = true;
    return;
  }
  consoleOutput += (consoleOutput ? "\n" : "") + text.slice(0, remaining);
  if (text.length > remaining || consoleOutput.length >= 2000) consoleOverflow = true;
};

Object.defineProperty(self, "postMessage", {
  value: () => {},
  writable: false,
  configurable: false,
});
Object.defineProperty(self, "console", {
  value: Object.freeze({
    log: appendConsole,
    info: appendConsole,
    warn: appendConsole,
    error: appendConsole,
  }),
  writable: false,
  configurable: false,
});

for (const api of [
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
  "Worker",
  "SharedWorker",
  "importScripts",
  "setTimeout",
  "setInterval",
]) {
  try {
    Object.defineProperty(self, api, {
      value: undefined,
      writable: false,
      configurable: false,
    });
  } catch {
    apiIsolationFailed = true;
  }
}

if (apiIsolationFailed) {
  sendResult({ status: "sandbox-unavailable", message: "Could not disable a privileged browser API." });
  close();
} else {
const clone = (value) => JSON.parse(JSON.stringify(value));
const printable = (value) => {
  try {
    const text = JSON.stringify(preview(value));
    return text === undefined ? String(value) : text.slice(0, 400);
  } catch {
    return String(value).slice(0, 400);
  }
};
const equal = (left, right, budget = 5000) => {
  if (budget <= 0) return false;
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length || left.length > budget) {
      return false;
    }
    return left.every((value, index) => equal(value, right[index], budget - index - 1));
  }
  if (left && right && typeof left === "object" && typeof right === "object") {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    if (leftKeys.length !== rightKeys.length || leftKeys.length > budget) return false;
    leftKeys.sort();
    rightKeys.sort();
    return leftKeys.every(
      (key, index) => key === rightKeys[index] && equal(left[key], right[key], budget - index - 1)
    );
  }
  return false;
};

onmessage = async ({ data }) => {
  try {
    const createSolution = new Function(
      '"use strict";\n' +
        data.source +
        "\nreturn typeof " +
        data.functionName +
        ' === "function" ? ' +
        data.functionName +
        " : null;"
    );
    const solution = createSolution();
    if (typeof solution !== "function") {
      sendResult({ status: "invalid-solution", message: "Implement the requested function signature." });
      return;
    }

    const results = [];
    for (let index = 0; index < data.practiceTests.length; index += 1) {
      const testCase = data.practiceTests[index];
      const startedAt = performance.now();
      try {
        const actual = await solution(...clone(testCase.input));
        const passed = equal(actual, testCase.expected);
        results.push({
          index,
          passed,
          expected: printable(testCase.expected),
          actual: printable(actual),
          durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
        });
      } catch (error) {
        results.push({
          index,
          passed: false,
          expected: printable(testCase.expected),
          actual: error instanceof Error ? error.message.slice(0, 400) : "Runtime error",
          durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
        });
      }
    }
    const response = {
      status: "completed",
      results,
      consoleOutput: consoleOutput.slice(0, 2000),
      consoleOverflow,
    };
    if (JSON.stringify(response).length > 8000) {
      response.consoleOutput = response.consoleOutput.slice(0, 500);
      response.results = results.map((item) => ({
        ...item,
        expected: item.expected.slice(0, 80),
        actual: item.actual.slice(0, 80),
      }));
    }
    sendResult(response);
  } catch (error) {
    sendResult({
      status: "runner-error",
      message: error instanceof Error ? error.message.slice(0, 400) : "Could not run solution.",
    });
  }
};
}
`;

const SANDBOX_DOCUMENT = `<!doctype html>
<meta charset="utf-8">
<meta
  http-equiv="Content-Security-Policy"
  content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none';"
>
<script>
(() => {
  let worker;
  let workerUrl;
  const reply = (channel, payload) => parent.postMessage({ channel, ...payload }, "*");
  addEventListener("message", function start(event) {
    if (event.source !== parent || event.data?.type !== "run") return;
    removeEventListener("message", start);
    const { channel, payload } = event.data;
    try {
      workerUrl = URL.createObjectURL(new Blob([${JSON.stringify(WORKER_SOURCE)}], { type: "text/javascript" }));
      worker = new Worker(workerUrl);
      worker.onmessage = (result) => reply(channel, result.data);
      worker.onerror = (error) => reply(channel, { status: "runner-error", message: String(error.message || "Worker failed").slice(0, 400) });
      worker.postMessage(payload);
    } catch (error) {
      reply(channel, { status: "sandbox-unavailable", message: String(error.message || "Sandbox could not start").slice(0, 400) });
    }
  });
  addEventListener("pagehide", () => {
    if (worker) worker.terminate();
    if (workerUrl) URL.revokeObjectURL(workerUrl);
  });
})();
</script>`;

export function isBrowserExecutionSupported(target) {
  const browser = target || (typeof window !== "undefined" ? window : null);
  return Boolean(
    browser &&
      browser.document &&
      typeof browser.Blob === "function" &&
      typeof browser.Worker === "function" &&
      typeof browser.URL?.createObjectURL === "function" &&
      "sandbox" in browser.document.createElement("iframe") &&
      typeof browser.addEventListener === "function"
  );
}

export function validatePracticeSubmission({ source, functionName, practiceTests }) {
  if (typeof source !== "string" || !source.trim()) {
    throw new TypeError("Enter a JavaScript solution before running it.");
  }
  if (source.length > MAX_SOURCE_LENGTH) {
    throw new RangeError(`Source code must be ${MAX_SOURCE_LENGTH} characters or fewer.`);
  }
  if (typeof functionName !== "string" || !/^[A-Za-z_$][\w$]*$/.test(functionName)) {
    throw new TypeError("The coding problem has an invalid function signature.");
  }
  if (!Array.isArray(practiceTests) || practiceTests.length === 0 || practiceTests.length > MAX_PRACTICE_TESTS) {
    throw new RangeError(`Practice runs must include 1–${MAX_PRACTICE_TESTS} visible test cases.`);
  }
  if (practiceTests.some((testCase) => !testCase || !Array.isArray(testCase.input))) {
    throw new TypeError("Practice test cases must provide an input array.");
  }
}

export function runPracticeCode({
  source,
  functionName,
  practiceTests,
  timeoutMs = DEFAULT_EXECUTION_TIMEOUT_MS,
}) {
  validatePracticeSubmission({ source, functionName, practiceTests });
  if (!isBrowserExecutionSupported()) {
    return Promise.resolve({
      status: "unsupported",
      message: "Isolated JavaScript execution is unavailable in this browser. Use code-review-only mode.",
    });
  }

  const boundedTimeout = Math.min(
    MAX_EXECUTION_TIMEOUT_MS,
    Math.max(100, Number(timeoutMs) || DEFAULT_EXECUTION_TIMEOUT_MS)
  );

  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.title = "Isolated JavaScript practice runner";
    frame.style.position = "fixed";
    frame.style.width = "1px";
    frame.style.height = "1px";
    frame.style.opacity = "0";
    frame.style.pointerEvents = "none";
    let settled = false;

    const cleanup = () => {
      window.clearTimeout(timeout);
      window.removeEventListener("message", handleMessage);
      frame.remove();
    };
    const finish = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };
    const channel =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const handleMessage = (event) => {
      if (event.source !== frame.contentWindow || event.data?.channel !== channel) return;
      finish(event.data);
    };
    const timeout = window.setTimeout(
      () =>
        finish({
          status: "timeout",
          message: `Execution exceeded the ${boundedTimeout} ms practice limit and was terminated.`,
        }),
      boundedTimeout
    );

    frame.addEventListener(
      "load",
      () => {
        frame.contentWindow.postMessage(
          {
            type: "run",
            channel,
            payload: { source, functionName, practiceTests },
          },
          "*"
        );
      },
      { once: true }
    );
    window.addEventListener("message", handleMessage);
    frame.srcdoc = SANDBOX_DOCUMENT;
    document.body.appendChild(frame);
  });
}
