import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import healthRouter from "./routes/heath.route.js";
import authRouter from "./routes/auth.route.js";
import applicationRouter from "./routes/application.route.js";
import paymentRouter from "./routes/payment.route.js";
import webhookRouter from "./routes/webhook.route.js";
import { loggerMiddleware } from "./middleware/Logger.middleware.js";
import { NotFoundMiddleware } from "./middleware/NotFound.middleware.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use(loggerMiddleware);

app.use("/", healthRouter);
app.use("/auth", authRouter);
app.use("/applications", applicationRouter);
app.use("/payments", paymentRouter);
app.use("/webhooks", webhookRouter);

app.use(NotFoundMiddleware);

export default app;
