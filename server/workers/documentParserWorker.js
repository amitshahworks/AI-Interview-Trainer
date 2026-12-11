const { parentPort, workerData } = require("node:worker_threads");

const parse = async () => {
  const buffer = Buffer.from(workerData.buffer);
  if (workerData.type === "docx") {
    const mammoth = require("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }
  if (workerData.type === "pdf") {
    const { PDFParse } = require("pdf-parse");
    const parser = new PDFParse({
      data: new Uint8Array(buffer),
      isEvalSupported: false,
      useWasm: false,
      stopAtErrors: true,
    });
    try {
      const result = await parser.getText({ first: 30 });
      return result.text;
    } finally {
      await parser.destroy();
    }
  }
  throw new Error("Unsupported document type");
};

parse()
  .then((text) => {
    if (text.length > workerData.maxTextLength) {
      parentPort.postMessage({ errorCode: "text_limit" });
      return;
    }
    parentPort.postMessage({ text });
  })
  .catch(() => parentPort.postMessage({ error: "Could not extract text from the document." }));
