// ada 2 sumber untuk menentukan jatah cuti karyawan dalam setahun,
// 1. dari data corporates setting seperti late check in
// 2. dari akumulasi jumlah max_request_per_year pada table leave_types per corporate yang deduct_from_annual_leave adalah yes

const registerPermissionTypeValidation = {
    type: "object",
    properties: {
        corporate_id: { type: "string", maxLength: 50 },
        name: { type: "string", maxLength: 30 },
        require_approval: {
            type: "string",
            enum: ["YES", "NO"],
            default: "YES"
        },
        duration_type: {
            type: "string",
            enum: ["HOUR", "DAY"],
            default: "DAY"
        },
        max_duration: { type: "integer", minimum: 1, default: 1 },
        require_proof: { type: "string", enum: ["YES", "NO"], default: "NO" },
        deduct_from_annual_leave: {
            type: "string",
            enum: ["YES", "NO"],
            default: "NO"
        },
        min_submission_days: { type: "integer", minimum: 0, default: 0 },
        same_day_submission: {
            type: "string",
            enum: ["YES", "NO"],
            default: "NO"
        },
        approval_level: {
            type: "string",
            enum: ["HR", "TEAM", "BOTH"],
            default: "HR"
        },
        leave_deduction_status : {
            type: "string",
            enum: ["YES", "NO"],
            default: "NO"
        },
        leave_deduction_type_ids : {
            type: "array",
            items: {
                type: "string"
            },
        }
    },
    required: ["require_approval", "name", "duration_type", "max_duration", "require_proof", "deduct_from_annual_leave", "min_submission_days", "same_day_submission", "approval_level", "leave_deduction_status"],
    additionalProperties: false
};

const listPermissionTypeValidation = {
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

const updatePermissionTypeValidation = {
    type: "object",
    properties: {
        leave_type_id: { type: "string", maxLength: 50 },
        name: { type: "string", maxLength: 50 },
        require_approval: {
            type: "string",
            enum: ["YES", "NO"],
            default: "YES"
        },
        duration_type: {
            type: "string",
            enum: ["HOUR", "DAY"],
            default: "DAY"
        },
        max_duration: { type: "integer", minimum: 1, default: 1 },
        require_proof: { type: "string", enum: ["YES", "NO"], default: "NO" },
        deduct_from_annual_leave: {
            type: "string",
            enum: ["YES", "NO"],
            default: "NO"
        },
        min_submission_days: { type: "integer", minimum: 0, default: 0 },
        same_day_submission: {
            type: "string",
            enum: ["YES", "NO"],
            default: "NO"
        },
        approval_level: {
            type: "string",
            enum: ["HR", "TEAM", "BOTH"],
            default: "HR"
        },
        leave_deduction_status : {
            type: "string",
            enum: ["YES", "NO"],
            default: "NO"
        },
        leave_deduction_type_ids : {
            type: "array",
            items: {
                type: "string"
            },
        }
    },
    required: ["leave_type_id", "require_approval", "name", "duration_type", "max_duration", "require_proof", "deduct_from_annual_leave", "min_submission_days", "same_day_submission", "approval_level", "leave_deduction_status"],
    additionalProperties: false
};

const registerPermissionDeductionTypeValidation = {
    type: "object",
    properties: {
        reff_name: { type: "string", maxLength: 50 },
        name: { type: "string", maxLength: 50 }
    },
    required: ["name", "reff_name"],
    additionalProperties: false
};

const updatePermissionDeductionTypeValidation = {
    type: "object",
    properties: {
        leave_deduction_type_id: { type: "string", maxLength: 50 },
        reff_name: { type: "string", maxLength: 50 },
        name: { type: "string", maxLength: 50 }
    },
    required: ["leave_deduction_type_id", "name", "reff_name"],
    additionalProperties: false
}

const listPermissionDeductionTypeValidation = {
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

const detailPermissionTypeValidation = {
    type: "object",
    properties: {
        leave_type_id: { type: "string", maxLength: 50, minLength: 1 },
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        }
    },
    required: ["leave_type_id"],
    additionalProperties: false
};

const createPermissionRequestValidation = {
    type: "object",
    properties: {
        leave_type_id: { type: "string", maxLength: 50, minLength: 1 },
        start_date: { type: "string", format: "date-time" },
        end_date: { type: "string", format: "date-time" },
        reason: { type: "string", maxLength: 100, minLength: 10 }
    },
    required: ["leave_type_id", "start_date", "end_date", "reason"],
    additionalProperties: false
};

const listPermissionRequestValidation = {
    type: "object",
    properties: {
        q: { type: "string", maxLength: 50, default: null, nullable: true },
        page: { type: "number", minimum: 1, default: 1 },
        limit: { type: "number", minimum: 10, maximum: 100 },
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        }
    },
    required: ["page", "limit"],
    additionalProperties: false
};

const detailPermissionRequestValidation = {
    type: "object",
    properties: {
        leave_request_id: { type: "string", maxLength: 50, minLength: 1 }
    },
    required: ["leave_request_id"],
    additionalProperties: false
};

const actionpermissionRequestValidation = {
    type: "object",
    properties: {
        leave_request_id: { type: "string", maxLength: 50, minLength: 1 },
        action: {
            type: "string",
            enum: ["CANCEL", "APPROVE", "REJECT"],
            default: "APPROVE"
        }
    },
    required: ["leave_request_id", "action"],
    additionalProperties: false
};

export { registerPermissionTypeValidation, listPermissionTypeValidation, updatePermissionTypeValidation, detailPermissionTypeValidation, 
    registerPermissionDeductionTypeValidation, updatePermissionDeductionTypeValidation, listPermissionDeductionTypeValidation,
    createPermissionRequestValidation, listPermissionRequestValidation, detailPermissionRequestValidation, actionpermissionRequestValidation };
