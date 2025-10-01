const listCorporateValidation = {
    type: "object",
    properties: {
        q: { type: ["string", "null"], default: null },
        page: { type: "integer", minimum: 1, default: 1 },
        limit: { type: "integer", minimum: 1, default: 10 }
    },
    required: ["page", "limit"],
    additionalProperties: false
};

const updateCorporateValidation = {
    type: "object",
    properties: {
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        },
        name: { type: "string", minLength: 3 },
        code: { type: "string", minLength: 3 },
        check_in_start: {
            type: ["string", "null"],
            default: null,
            nullable: true
        },
        check_in_limit: {
            type: ["string", "null"],
            default: null,
            nullable: true
        },
        max_permission_req_per_year: {
            type: "number",
            default: null,
            nullable: true
        },
        check_out_start: {
            type: ["string", "null"],
            default: null,
            nullable: true
        },
        check_out_limit: {
            type: ["string", "null"],
            default: null,
            nullable: true
        },
        presence_method: {
            type: "string",
            enum: ["FINGERSPOT", "TELEGRAM", "BOTH"],
            default: "BOTH"
        },
        latitude: {
            type: "number",
            default: null,
            nullable: true
        },
        longitude: {
            type: "number",
            default: null,
            nullable: true
        },
        radius_tolerance: {
            type: "number",
            default: null,
            nullable: true
        }
    },
    required: ["name", "code"],
    additionalProperties: false
};

const detailCorporateValidation = {
    type: "object",
    properties: {
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        }
    },
    required: ["corporate_id"],
    additionalProperties: false
};

export { listCorporateValidation, updateCorporateValidation, detailCorporateValidation };
