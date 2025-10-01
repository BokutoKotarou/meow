const createRoleValidation = {
    type: "object",
    properties: {
        name: { type: "string", maxLength: 20 },
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        }
    },
    required: ["name"],
    additionalProperties: false
};

const listRoleValidation = {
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

const detailRoleValidation = {
    type: "object",
    properties: {
        role_id: { type: "string", maxLength: 50, minLength: 1 }
    },
    required: ["role_id"],
    additionalProperties: false
};

const updateRoleValidation = {
    type: "object",
    properties: {
        role_id: { type: "string", maxLength: 50, minLength: 1 },
        name: { type: "string", maxLength: 20 }
    },
    required: ["role_id", "name"],
    additionalProperties: false
};

export { createRoleValidation, listRoleValidation, updateRoleValidation, detailRoleValidation };
