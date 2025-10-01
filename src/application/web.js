import express from "express";
import { swaggerUiMiddleware } from "./swagger.js";
import { publicRouter } from "../route/public-api.js";
import { errorMiddleware } from "../middleware/error-middleware.js";
import {
  userRouter,
  departmentRouter,
  roleRouter,
  deviceRouter,
  webhookRouter,
  attendanceRouter,
  corporateRouter,
  permissionLogRouter,
  permissionRouter,
  payrollRouter,
  bankRouter
} from "../route/api.js";
import cors from "cors";
import path from "path";

export const web = express();

web.use((req, res, next) => {
  const moderun = process.env.DEV || "PROD"; // Default ke DEV jika variabel lingkungan tidak ada

  if (moderun === "PROD") {
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader(
      "Content-Security-Policy",
      "connect-src 'self' wss://api-hris.bisbas.id; frame-ancestors 'self' https://api-hris.bisbas.id"
    );
  } else {
    res.setHeader("X-Frame-Options", "ALLOWALL");
    res.setHeader(
      "Content-Security-Policy",
      "connect-src * ws://localhost:3001; frame-ancestors *"
    );
  }

  next();
});

web.use(cors());
web.use("/api-docs", ...swaggerUiMiddleware);
web.use(express.json({ limit: "10mb" }));
web.use(express.urlencoded({ limit: "10mb", extended: true }));
web.use(
  "/webhook-log-file",
  express.static(path.join(process.cwd(), "assets/webhook-log-file"))
);
web.use(publicRouter);
web.use(
  userRouter,
  departmentRouter,
  roleRouter,
  deviceRouter,
  webhookRouter,
  attendanceRouter,
  corporateRouter,
  permissionLogRouter,
  permissionRouter,
  payrollRouter,
  bankRouter
);
web.use(errorMiddleware);
