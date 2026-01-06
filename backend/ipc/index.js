const templateHandlers = require("./templateHandlers");
const documentHandlers = require("./documentHandlers");
const storageHandlers = require("./storageHandlers");
const configHandlers = require("./configHandlers");
const ocrHandlers = require("./ocrHandlers");

function registerAll(helpers) {
  // Initialize all handlers with shared helpers
  templateHandlers.init(helpers);
  documentHandlers.init(helpers);
  storageHandlers.init(helpers);
  configHandlers.init(helpers);
  ocrHandlers.init(helpers);

  // Register all IPC handlers
  templateHandlers.register();
  documentHandlers.register();
  storageHandlers.register();
  configHandlers.register();
  ocrHandlers.register();
}

async function cleanup() {
  await ocrHandlers.cleanup();
}

module.exports = { registerAll, cleanup };
