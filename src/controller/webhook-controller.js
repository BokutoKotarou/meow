import webhookReceiverService from "../service/webhook-service.js";

const receiveWebhook = async (req, res, next) => {
    try {
        const result = await webhookReceiverService.receiveWebhook(req.body);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

const createWebhookSetting = async (req, res, next) => {
    try {
        const result = await webhookReceiverService.createWebhookSetting(req.authUser, req.body);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

const listWebhookSetting = async (req, res, next) => {
    try {
        const result = await webhookReceiverService.listWebhookSetting(req.authUser, req.query);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

export default {
    receiveWebhook, createWebhookSetting, listWebhookSetting
};