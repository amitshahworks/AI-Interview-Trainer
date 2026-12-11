const path = require("node:path");
const { Worker } = require("node:worker_threads");
const { parseResumeText } = require("./contextExtractor");

const DEFAULT_MAX_RESUME_SIZE_BYTES = 2 * 1024 * 1024;
const DEFAULT_MAX_EXTRACTED_TEXT_LENGTH = 20000;
const MAX_RESUME_SIZE_BYTES = readLimit(
  process.env.MAX_RESUME_SIZE_BYTES,
  DEFAULT_MAX_RESUME_SIZE_BYTES,
  1024,
  5 * 1024 * 1024
);
const MAX_EXTRACTED_TEXT_LENGTH = readLimit(
  process.env.MAX_EXTRACTED_TEXT_LENGTH,
  DEFAULT_MAX_EXTRACTED_TEXT_LENGTH,
  1000,
  50000
);
const DOCUMENT_PARSE_TIMEOUT_MS = 10000;

function readLimit(value, fallback, min, max) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

class ContextInputError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const classifyDocument = (file) => {
  const extension = path.extname(file.originalname || "").toLowerCase();
  const buffer = file.buffer;
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ContextInputError(400, "A non-empty resume file is required.");
  }
  if (buffer.length > MAX_RESUME_SIZE_BYTES) {
    throw new ContextInputError(413, `Resume files must be ${MAX_RESUME_SIZE_BYTES} bytes or smaller.`);
  }

  if (
    extension === ".pdf" &&
    file.mimetype === "application/pdf" &&
    buffer.subarray(0, 5).toString("ascii") === "%PDF-"
  ) {
    return "pdf";
  }
  if (
    extension === ".docx" &&
    [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/zip",
    ].includes(file.mimetype) &&
    buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])) &&
    buffer.includes(Buffer.from("[Content_Types].xml")) &&
    buffer.includes(Buffer.from("word/document.xml"))
  ) {
    return "docx";
  }
  if (
    extension === ".txt" &&
    ["text/plain", "application/octet-stream"].includes(file.mimetype) &&
    !buffer.includes(0)
  ) {
    return "txt";
  }
  throw new ContextInputError(415, "Choose a valid PDF, DOCX, or UTF-8 TXT resume file.");
};

const parseWithWorker = (buffer, type) =>
  new Promise((resolve, reject) => {
    let settled = false;
    const worker = new Worker(path.join(__dirname, "../workers/documentParserWorker.js"), {
      workerData: {
        type,
        buffer: Uint8Array.from(buffer),
        maxTextLength: MAX_EXTRACTED_TEXT_LENGTH,
      },
      resourceLimits: {
        maxOldGenerationSizeMb: 128,
        maxYoungGenerationSizeMb: 32,
        stackSizeMb: 4,
      },
    });

    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value);
      worker.terminate().catch(() => {});
    };

    const timer = setTimeout(
      () => finish(new ContextInputError(422, "Resume could not be processed within the time limit.")),
      DOCUMENT_PARSE_TIMEOUT_MS
    );

    worker.once("message", (message) => {
      if (message?.errorCode === "text_limit") {
        finish(
          new ContextInputError(
            413,
            `Extracted resume text exceeds the ${MAX_EXTRACTED_TEXT_LENGTH} character limit.`
          )
        );
        return;
      }
      if (typeof message?.text !== "string") {
        finish(new ContextInputError(422, "Could not extract text from the resume."));
        return;
      }
      finish(null, message.text);
    });
    worker.once("error", () =>
      finish(new ContextInputError(422, "Could not extract text from the resume."))
    );
    worker.once("exit", (code) => {
      if (!settled && code !== 0) {
        finish(new ContextInputError(422, "Could not extract text from the resume."));
      }
    });
  });

const extractResume = async (file) => {
  if (!file) throw new ContextInputError(400, "A non-empty resume file is required.");
  const type = classifyDocument(file);
  let text;
  if (type === "txt") {
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(file.buffer);
    } catch {
      throw new ContextInputError(415, "TXT resumes must use valid UTF-8 text.");
    }
  } else {
    text = await parseWithWorker(file.buffer, type);
  }

  const extractedText = Array.from(text)
    .filter((character) => character.codePointAt(0) !== 0)
    .join("")
    .trim();
  if (!extractedText) {
    throw new ContextInputError(422, "No readable text was found in the resume.");
  }
  if (extractedText.length > MAX_EXTRACTED_TEXT_LENGTH) {
    throw new ContextInputError(
      413,
      `Extracted resume text exceeds the ${MAX_EXTRACTED_TEXT_LENGTH} character limit.`
    );
  }
  return parseResumeText(extractedText);
};

module.exports = {
  MAX_RESUME_SIZE_BYTES,
  MAX_EXTRACTED_TEXT_LENGTH,
  ContextInputError,
  classifyDocument,
  extractResume,
};
