const registerUserCorporateValidation = {
    type: "object",
    properties: {
        email: { type: "string", maxLength: 50 },
        password: { type: "string", maxLength: 20, minLength: 10 },
        full_name: { type: "string", maxLength: 100 },
        nick_name: { type: "string", maxLength: 20 },
        id_card_number: { type: "string", maxLength: 50 },
        id_type: {
            type: "string",
            enum: ["ID_CARD", "DRIVE_LICENSE"],
            default: "ID_CARD"
        },
        hire_date: { type: ["string", "null"], default: null, nullable: true },
        corporate_name: { type: "string", maxLength: 50 },
        corporate_code: { type: "string", maxLength: 5 }
    },
    required: ["email", "password", "full_name", "nick_name", "id_card_number", "id_type"],
    additionalProperties: false
};

const registerUserValidation = {
    type: "object",
    properties: {
        email: { type: "string", maxLength: 50 },
        password: { type: "string", maxLength: 20, minLength: 10 },
        type: {
            type: "string",
            enum: ["CLIENT", "PLATFORM"],
            default: "CLIENT"
        },
        corporate_id: {
            type: "string",
            maxLength: 50,
            default: null,
            nullable: true
        },
        full_name: { type: "string", maxLength: 100 },
        nick_name: { type: "string", maxLength: 20 },
        id_card_number: { type: "string", maxLength: 50 },
        id_type: {
            type: "string",
            enum: ["ID_CARD", "DRIVE_LICENSE"],
            default: "ID_CARD"
        },
        status: {
            type: "string",
            enum: ["PROBATION", "INTERNSHIP", "CONTRACT", "PERMANENT"],
            default: "CONTRACT"
        },
        department_id: { type: "string", maxLength: 50 },
        role_id: { type: "string", maxLength: 50 },
        hire_date: { type: "string", default: null, nullable: true }
    },
    required: ["email", "password", "type"],
    additionalProperties: false
};

const registerUserPlatformValidation = {
    type: "object",
    properties: {
        email: { type: "string", format: "email", maxLength: 30, minLength: 1 },
        password: { type: "string", maxLength: 20, minLength: 10 }
    },
    required: ["email", "password"],
    additionalProperties: false
};

const loginUserValidation = {
    type: "object",
    properties: {
        email: { type: "string", format: "email", maxLength: 30, minLength: 1 },
        password: { type: "string", maxLength: 20, minLength: 10 }
    },
    required: ["email", "password"],
    additionalProperties: false
};

const listUserValidation = {
    type: "object",
    properties: {
        q: { type: "string", default: null, nullable: true },
        page: { type: "number", default: 1 },
        limit: { type: "number", default: 10, maximum: 100 },
        type: {
            type: "string",
            enum: ["CLIENT", "PLATFORM", null],
            default: null,
            nullable: true
        },
        status: {
            type: "string",
            enum: ["ACTIVE", "INACTIVE", null],
            default: null,
            nullable: true
        },
        order_by: {
            type: "string",
            enum: ["employee_name", "email", "status"],
            default: "status"
        },
        order_type: { type: "string", enum: ["asc", "desc"], default: "asc" },
        corporate_id: {
            type: ["string", "null"],
            maxLength: 50,
            default: null,
            nullable: true
        },
        department_id: {
            type: ["string", "null"],
            maxLength: 50,
            default: null,
            nullable: true
        },
        employee_status: {
            type: "string",
            enum: ["PROBATION", "INTERNSHIP", "CONTRACT", "PERMANENT", "RESIGN", "FIRED", null],
            default: null,
            nullable: true
        }
    },
    required: ["page", "limit"],
    additionalProperties: false
};

const detailUserValidation = {
    type: "object",
    properties: {
        user_id: { type: "string", maxLength: 50 }
    },
    required: ["user_id"],
    additionalProperties: false
};

const registerUserClientToDeviceValidation = {
    type: "object",
    properties: {
        user_id: { type: "string", maxLength: 50, minLength: 1 }
    },
    required: ["user_id"],
    additionalProperties: false
};

const getUserDataFromDeviceValidation = {
    type: "object",
    properties: {
        corporate_id: {
            type: ["string", "null"],
            maxLength: 50,
            default: null,
            nullable: true
        }
    },
    additionalProperties: false
};

const updateUserDataValidation = {
    type: "object",
    properties: {
        user_id: { type: "string", maxLength: 50, minLength: 1 },
        email: { type: "string", maxLength: 50 },
        password: {
            type: "string",
            maxLength: 20,
            nullable: true,
            default: null
        },
        status: {
            type: "string",
            enum: ["ACTIVE", "INACTIVE"],
            default: "ACTIVE"
        }
    },
    required: ["user_id", "email", "status"],
    additionalProperties: false
};

const updateEmployeeDataValidation = {
    type: "object",
    properties: {
        user_id: { type: "string", maxLength: 50, minLength: 1 },
        full_name: { type: "string", maxLength: 100 },
        nick_name: { type: "string", maxLength: 20 },
        status: {
            type: "string",
            enum: ["PROBATION", "INTERNSHIP", "CONTRACT", "PERMANENT"],
            default: "CONTRACT"
        },
        department_id: { type: "string", maxLength: 50 },
        role_id: { type: "string", maxLength: 50 },
        hire_date: { type: "string", default: null, nullable: true }
    },
    required: ["user_id", "full_name", "nick_name", "status", "department_id", "role_id"],
    additionalProperties: false
};

export { registerUserCorporateValidation, registerUserValidation, registerUserPlatformValidation, loginUserValidation, listUserValidation, detailUserValidation, registerUserClientToDeviceValidation, getUserDataFromDeviceValidation, updateUserDataValidation, updateEmployeeDataValidation };
