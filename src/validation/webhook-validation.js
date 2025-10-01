const receiveWebhookValidation = {
    type: "object",
    properties: {
        type: { type: "string" },
        cloud_id: { type: "string" }
    },
    required: ["type", "cloud_id"],
    additionalProperties: true
};

const createWebhookSettingValidation = {
    type: "object",
    properties: {
        destination_url: { type: "string" },
        corporate_id: { type: "string", maxLength: 50 }
    },
    required: ["destination_url", "corporate_id"],
    additionalProperties: false
};

const listWebhookSettingValidation = {
    type: "object",
    properties: {
        q: { type: "string", default: null, nullable: true },
        corporate_id: { type: "string", maxLength: 50, default: null, nullable: true },
        page: { type: "integer", minimum: 1, default: 1 },
        limit: { type: "integer", minimum: 1, default: 10 }
    },
    required: ["page", "limit"],
    additionalProperties: false
};

export { receiveWebhookValidation, createWebhookSettingValidation, listWebhookSettingValidation };
