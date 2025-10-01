const registerBankValidation = {
    type: "object",
    properties: {
        code: { type: "string", maxLength: 50 },
        name: { type: "string", maxLength: 50 }
    },
    required: ["code", "name"],
    additionalProperties: false
}

const updateBankValidation = {
    type: "object",
    properties: {
        bank_id: { type: "string", maxLength: 50 },
        code: { type: "string", maxLength: 50 },
        name: { type: "string", maxLength: 50 }
    },
    required: ["bank_id", "code", "name"],
    additionalProperties: false
}

const listBankValidation = {
    type: "object",
    properties: {
        q: { type: ["string", "null"], default: null },
        page: { type: "integer", minimum: 1, default: 1 },
        limit: { type: "integer", minimum: 1, default: 10 }
    },
    required: ["page", "limit"],
    additionalProperties: false
};

export {
    registerBankValidation,
    updateBankValidation,
    listBankValidation
}