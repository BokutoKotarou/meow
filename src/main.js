import { web } from "./application/web.js";
import { logger } from "./application/logging.js";
import { createServer } from "http";

const server = createServer(web);

server.listen(3001, () => {
    logger.info("App started on");
});
