import express from "express";
import userControllerPublic from "../controller/user-controller.js";
import webhookReceiverControllerPublic from "../controller/webhook-controller.js";

const publicRouter = new express.Router();
publicRouter.post("/api/register-user-platform", userControllerPublic.registerUserPlatform);
publicRouter.post("/api/register-user-client", userControllerPublic.registerUserCorporate);
publicRouter.post("/api/login", userControllerPublic.loginUser);
publicRouter.post("/api/login", userControllerPublic.loginUser);
publicRouter.post("/api/webhooks/receive", webhookReceiverControllerPublic.receiveWebhook);

export {
    publicRouter
};