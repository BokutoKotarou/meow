const createDepartmentValidation = {
    type: "object",
    properties: {
        name: { type: "string", maxLength: 50 },
        code: { type: "string", maxLength: 20, minLength: 3 },
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        }
    },
    required: ["name", "code"],
    additionalProperties: false
};

const listDepartmentValidation = {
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

const updateDepartmentValidation = {
    type: "object",
    properties: {
        department_id: { type: "string", maxLength: 50, minLength: 1 },
        name: { type: "string", maxLength: 50 },
        code: { type: "string", maxLength: 20, minLength: 3 }
    },
    required: ["department_id"],
    additionalProperties: false
};

const detailDepartmentValidation = {
    type: "object",
    properties: {
        department_id: { type: "string", maxLength: 50, minLength: 1 }
    },
    required: ["department_id"],
    additionalProperties: false
};

export { createDepartmentValidation, listDepartmentValidation, updateDepartmentValidation, detailDepartmentValidation };
