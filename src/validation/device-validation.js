const registerDeviceValidation = {
    type: "object",
    properties: {
        corporate_id: { type: "string", maxLength: 50 },
        sn: { type: "string", maxLength: 30 },
        code: { type: "string", maxLength: 50 },
        auth_code: { type: "string", maxLength: 30 }
    },
    required: ["corporate_id", "sn", "code", "auth_code"],
    additionalProperties: false
};

const listDeviceValidation = {
    type: "object",
    properties: {
        q: { type: ["string", "null"], default: null },
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        },
        page: { type: "integer", minimum: 1, default: 1 },
        limit: { type: "integer", minimum: 1, default: 10 }
    },
    required: ["page", "limit"],
    additionalProperties: false
};

export { registerDeviceValidation, listDeviceValidation };
